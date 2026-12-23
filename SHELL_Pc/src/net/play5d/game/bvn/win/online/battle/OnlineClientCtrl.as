/*
 * Copyright (C) 2021-2026, 5DPLAY Game Studio
 * All rights reserved.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

package net.play5d.game.bvn.win.online.battle {
import flash.events.Event;
import flash.events.TimerEvent;
import flash.net.URLRequestMethod;
import flash.utils.Timer;
import flash.utils.clearTimeout;
import flash.utils.getTimer;
import flash.utils.setTimeout;

import net.play5d.game.bvn.MainGame;
import net.play5d.game.bvn.ctrler.game_ctrls.GameCtrl;
import net.play5d.game.bvn.ctrler.lan.LockFrameLogic;
import net.play5d.game.bvn.data.GameData;
import net.play5d.game.bvn.data.GameMode;
import net.play5d.game.bvn.events.GameEvent;
import net.play5d.game.bvn.fighter.FighterMain;
import net.play5d.game.bvn.interfaces.GameInterface;
import net.play5d.game.bvn.stage.LoadingStage;
import net.play5d.game.bvn.stage.SelectFighterStage;
import net.play5d.game.bvn.utils.GameLogger;
import net.play5d.game.bvn.win.input.InputManager;
import net.play5d.game.bvn.win.online.OnlineConfig;
import net.play5d.game.bvn.win.online.data.GuestSessionVO;
import net.play5d.game.bvn.win.online.data.NetworkHealthVO;
import net.play5d.game.bvn.win.online.net.GuestSessionStore;
import net.play5d.game.bvn.win.online.net.OnlineHttpClient;
import net.play5d.game.bvn.win.online.net.Rfc6455WebSocket;
import net.play5d.kyo.utils.KyoSeedRandom;

/**
 * Primary AS3 Online Adapter controller for Bleach vs Naruto Online 1v1.
 *
 * <p>Manages guest identity, REST room operations, RFC 6455 WebSocket lifecycle,
 * heartbeat/RTT telemetry, exponential-backoff reconnect with <code>session:resume</code>,
 * and lockstep match integration without altering offline gameplay.</p>
 */
public class OnlineClientCtrl {

    /** @private */
    private static var _i:OnlineClientCtrl;

    /**
     * Singleton instance.
     *
     * @return Shared <code>OnlineClientCtrl</code>.
     */
    public static function get I():OnlineClientCtrl {
        _i ||= new OnlineClientCtrl();

        return _i;
    }

    /**
     * Whether an online battle session is currently controlling game inputs and lockstep.
     * @default false
     */
    public var active:Boolean = false;

    /**
     * Local player's assigned slot in the active room/match (1 or 2).
     * @default 1
     */
    public var localSlot:int = 1;

    /**
     * Active guest session, if authenticated.
     * @default null
     */
    public var guestSession:GuestSessionVO;

    /**
     * Most recent public room snapshot from REST or WebSocket.
     * @default null
     */
    public var currentRoom:Object;

    /**
     * Active match UUID, if in a match.
     * @default null
     */
    public var currentMatchId:String;

    /**
     * Most recent server-authoritative battle state snapshot.
     * @default null
     */
    public var battleState:Object;

    /**
     * Live network health and local FPS telemetry for Stage 6 HUD.
     */
    public var networkHealth:NetworkHealthVO = new NetworkHealthVO();

    // --- UI listener hooks (Stage 6) ---
    public var onRoomUpdated:Function;
    public var onBattleStateChanged:Function;
    public var onBattleResult:Function;
    public var onNetworkHealthUpdated:Function;
    public var onConnectionWarning:Function;
    public var onRealtimeError:Function;

    /** @private */
    private var _ws:Rfc6455WebSocket;
    /** @private */
    private var _lockFrame:OnlineLockFrameLogic;
    /** @private */
    private var _heartbeatTimer:Timer;
    /** @private */
    private var _reconnectTimerId:uint   = 0;
    /** @private */
    private var _reconnectAttempt:int    = 0;
    /** @private */
    private var _manualDisconnect:Boolean = false;
    /** @private */
    private var _wsSeq:int               = 0;
    /** @private */
    private var _lastPingSentAt:int      = 0;
    /** @private */
    private var _fpsFrames:int           = 0;
    /** @private */
    private var _fpsWindowStart:int      = 0;

    /**
     * Loads config and cached guest session if available.
     */
    public function initialize():void {
        OnlineConfig.loadIfPresent();
        if (!guestSession) {
            guestSession = GuestSessionStore.load();
        }
    }

    /**
     * Creates a new guest identity and caches the bearer credential locally.
     *
     * @param displayName Player nickname (1..24 chars).
     * @param onSuccess Callback <code>function(session:GuestSessionVO):void</code>.
     * @param onError Callback <code>function(err:Object):void</code>.
     */
    public function createGuest(
        displayName:String,
        onSuccess  :Function = null,
        onError    :Function = null
    ):void {
        OnlineHttpClient.request(
            URLRequestMethod.POST,
            '/guests',
            { displayName: displayName },
            null,
            function (res:Object):void {
                var vo:GuestSessionVO = new GuestSessionVO();
                vo.guestId            = res.guestId as String;
                vo.displayName        = res.displayName as String;
                vo.token              = res.token as String;
                guestSession          = vo;
                GuestSessionStore.save(vo);

                if (onSuccess != null) {
                    onSuccess(vo);
                }
            },
            onError
        );
    }

    /**
     * Verifies the cached guest session via <code>GET /guests/me</code>.
     *
     * @param onValid Callback <code>function(session:GuestSessionVO):void</code>.
     * @param onInvalid Callback <code>function(err:Object):void</code>.
     */
    public function verifySavedGuest(onValid:Function, onInvalid:Function):void {
        initialize();
        if (!guestSession || !guestSession.isValid()) {
            if (onInvalid != null) {
                onInvalid({ code: 'INVALID_SESSION', message: 'No saved guest session' });
            }
            return;
        }

        OnlineHttpClient.request(
            URLRequestMethod.GET,
            '/guests/me',
            null,
            guestSession.token,
            function (res:Object):void {
                if (res && res.displayName) {
                    guestSession.displayName = res.displayName as String;
                }
                if (onValid != null) {
                    onValid(guestSession);
                }
            },
            function (err:Object):void {
                if (err && err.code == 'INVALID_SESSION') {
                    guestSession = null;
                    GuestSessionStore.clear();
                }
                if (onInvalid != null) {
                    onInvalid(err);
                }
            }
        );
    }

    /**
     * Lists currently joinable rooms.
     */
    public function listRooms(onSuccess:Function, onError:Function = null):void {
        if (!requireGuestToken(onError)) {
            return;
        }
        OnlineHttpClient.request(
            URLRequestMethod.GET,
            '/rooms',
            null,
            guestSession.token,
            onSuccess,
            onError
        );
    }

    /**
     * Creates a public or private room and subscribes over WebSocket.
     */
    public function createRoom(
        visibility:String,
        password  :String   = null,
        onSuccess :Function = null,
        onError   :Function = null
    ):void {
        if (!requireGuestToken(onError)) {
            return;
        }

        var body:Object = {
            visibility: visibility,
            maxPlayers: 2
        };
        if (visibility == 'PRIVATE' && password) {
            body.password = password;
        }

        OnlineHttpClient.request(
            URLRequestMethod.POST,
            '/rooms',
            body,
            guestSession.token,
            function (room:Object):void {
                applyRoomSnapshot(room);
                connectSocketAndSubscribe(room.roomId as String);
                if (onSuccess != null) {
                    onSuccess(room);
                }
            },
            onError
        );
    }

    /**
     * Joins an existing room by code and optional password.
     */
    public function joinRoom(
        roomCode :String,
        password :String   = null,
        onSuccess:Function = null,
        onError  :Function = null
    ):void {
        if (!requireGuestToken(onError)) {
            return;
        }

        var body:Object = password ? { password: password } : {};
        OnlineHttpClient.request(
            URLRequestMethod.POST,
            '/rooms/' + encodeURIComponent(roomCode) + '/join',
            body,
            guestSession.token,
            function (room:Object):void {
                applyRoomSnapshot(room);
                connectSocketAndSubscribe(room.roomId as String);
                if (onSuccess != null) {
                    onSuccess(room);
                }
            },
            onError
        );
    }

    /**
     * Toggles the local player's ready state.
     */
    public function setReady(
        ready    :Boolean,
        onSuccess:Function = null,
        onError  :Function = null
    ):void {
        if (!currentRoom || !requireGuestToken(onError)) {
            return;
        }

        if (_ws && _ws.connected) {
            sendWsEnvelope('player:ready', { ready: ready }, currentRoom.roomId as String, null);
            if (onSuccess != null) {
                onSuccess(currentRoom);
            }
            return;
        }

        OnlineHttpClient.request(
            URLRequestMethod.POST,
            '/rooms/' + currentRoom.roomId + '/ready',
            { ready: ready },
            guestSession.token,
            function (room:Object):void {
                applyRoomSnapshot(room);
                if (onSuccess != null) {
                    onSuccess(room);
                }
            },
            onError
        );
    }

    /**
     * Starts the match (host-only, requires both players ready).
     */
    public function startMatch(onSuccess:Function = null, onError:Function = null):void {
        if (!currentRoom || !requireGuestToken(onError)) {
            return;
        }
        OnlineHttpClient.request(
            URLRequestMethod.POST,
            '/rooms/' + currentRoom.roomId + '/start',
            {},
            guestSession.token,
            onSuccess,
            onError
        );
    }

    /**
     * Leaves the active room and tears down any battle lockstep state.
     */
    public function leaveRoom(onComplete:Function = null):void {
        disarmBattle();

        var roomId:String = currentRoom ? (currentRoom.roomId as String) : null;
        currentRoom       = null;
        currentMatchId    = null;
        battleState       = null;

        if (roomId && guestSession && guestSession.isValid()) {
            OnlineHttpClient.request(
                URLRequestMethod.POST,
                '/rooms/' + roomId + '/leave',
                {},
                guestSession.token,
                function (_res:Object):void {
                    disconnectSocket();
                    if (onComplete != null) {
                        onComplete();
                    }
                },
                function (_err:Object):void {
                    disconnectSocket();
                    if (onComplete != null) {
                        onComplete();
                    }
                }
            );
            return;
        }

        disconnectSocket();
        if (onComplete != null) {
            onComplete();
        }
    }

    /**
     * Deletes the active room (host-only).
     */
    public function deleteRoom(onSuccess:Function = null, onError:Function = null):void {
        if (!currentRoom || !requireGuestToken(onError)) {
            return;
        }
        var roomId:String = currentRoom.roomId as String;
        OnlineHttpClient.request(
            URLRequestMethod.DELETE,
            '/rooms/' + roomId,
            null,
            guestSession.token,
            function (res:Object):void {
                disarmBattle();
                currentRoom    = null;
                currentMatchId = null;
                battleState    = null;
                disconnectSocket();
                if (onSuccess != null) {
                    onSuccess(res);
                }
            },
            onError
        );
    }

    /**
     * Fetches the authenticated guest's recent match history.
     */
    public function getMatchHistory(onSuccess:Function, onError:Function = null):void {
        if (!requireGuestToken(onError)) {
            return;
        }
        OnlineHttpClient.request(
            URLRequestMethod.GET,
            '/guests/me/matches?limit=20',
            null,
            guestSession.token,
            onSuccess,
            onError
        );
    }

    /**
     * Submits character/assist/map selection during <code>CHARACTER_SELECT</code>.
     */
    public function sendCharacterSelection(
        fighterId:String,
        assistId :String  = null,
        mapId    :String  = null,
        locked   :Boolean = true
    ):void {
        if (!currentMatchId) {
            return;
        }
        var payload:Object = {
            fighterId: fighterId,
            locked   : locked
        };
        if (assistId) {
            payload.assistId = assistId;
        }
        if (mapId) {
            payload.mapId = mapId;
        }
        sendWsEnvelope('battle:select', payload, currentRoom ? (currentRoom.roomId as String) : null, currentMatchId);
    }

    /**
     * Signals to the server that local fighter/map assets finished loading.
     */
    public function sendBattleLoaded():void {
        if (!currentMatchId) {
            return;
        }
        sendWsEnvelope('battle:loaded', {}, currentRoom ? (currentRoom.roomId as String) : null, currentMatchId);
    }

    /**
     * Closes the WebSocket cleanly without triggering auto-reconnect.
     */
    public function disconnectSocket():void {
        _manualDisconnect = true;
        cancelReconnectTimer();
        stopHeartbeat();
        stopFpsSampler();

        if (_ws) {
            _ws.close(1000, 'client_disconnect', false);
            _ws = null;
        }

        networkHealth.connected      = false;
        networkHealth.reconnecting   = false;
        networkHealth.warningMessage = null;
        notifyHealthUpdated();
    }

    /** @private */
    private function connectSocketAndSubscribe(roomId:String):void {
        if (!guestSession || !guestSession.isValid()) {
            return;
        }

        OnlineConfig.loadIfPresent();
        _manualDisconnect = false;
        cancelReconnectTimer();

        if (_ws && _ws.connected) {
            sendWsEnvelope('room:subscribe', { roomId: roomId }, roomId, null);
            return;
        }

        _ws           = new Rfc6455WebSocket();
        _ws.onOpen    = handleWsOpen;
        _ws.onMessage = handleWsMessage;
        _ws.onClose   = handleWsClose;
        _ws.onError   = handleWsError;
        _ws.connect(OnlineConfig.wsUrl, guestSession.token);
    }

    /** @private */
    private function handleWsOpen():void {
        _reconnectAttempt            = 0;
        networkHealth.connected      = true;
        networkHealth.reconnecting   = false;
        networkHealth.warningMessage = null;
        startHeartbeat();
        startFpsSampler();
        notifyHealthUpdated();
    }

    /** @private */
    private function handleWsClose(code:int, reason:String):void {
        stopHeartbeat();
        networkHealth.connected = false;

        if (_manualDisconnect || code == 4001 || code == 4002) {
            networkHealth.reconnecting = false;
            notifyHealthUpdated();
            if (code == 4002 && onRealtimeError != null) {
                onRealtimeError({
                    code   : 'SESSION_SUPERSEDED',
                    message: 'Your session was opened in another window'
                });
            }
            return;
        }

        // Automatic reconnect with exponential backoff
        scheduleReconnect();
    }

    /** @private */
    private function handleWsError(msg:String):void {
        GameLogger.warn('net', 'Online WS error: ' + msg);
    }

    /** @private */
    private function scheduleReconnect():void {
        if (_manualDisconnect || !guestSession || !guestSession.isValid()) {
            return;
        }

        networkHealth.reconnecting   = true;
        networkHealth.warningMessage = 'Reconnecting to server...';
        notifyHealthUpdated();

        var delay:int = OnlineConfig.reconnectBaseDelayMs * Math.pow(2, _reconnectAttempt);
        if (delay > OnlineConfig.reconnectMaxDelayMs) {
            delay = OnlineConfig.reconnectMaxDelayMs;
        }
        _reconnectAttempt++;

        cancelReconnectTimer();
        _reconnectTimerId = setTimeout(function ():void {
            _reconnectTimerId = 0;
            if (_manualDisconnect || !guestSession || !guestSession.isValid()) {
                return;
            }
            _ws           = new Rfc6455WebSocket();
            _ws.onOpen    = handleWsOpen;
            _ws.onMessage = handleWsMessage;
            _ws.onClose   = handleWsClose;
            _ws.onError   = handleWsError;
            _ws.connect(OnlineConfig.wsUrl, guestSession.token);
        }, delay);
    }

    /** @private */
    private function cancelReconnectTimer():void {
        if (_reconnectTimerId != 0) {
            clearTimeout(_reconnectTimerId);
            _reconnectTimerId = 0;
        }
    }

    /** @private */
    private function handleWsMessage(rawText:String):void {
        var env:Object;
        try {
            env = JSON.parse(rawText);
        }
        catch (e:Error) {
            return;
        }

        if (!env || !env.type) {
            return;
        }

        var payload:Object = env.payload || {};

        switch (env.type) {
        case 'session:connected':
            if (payload.canResume) {
                var lastTick:int = _lockFrame ? _lockFrame.lastAckTick : -1;
                sendWsEnvelope('session:resume', { lastAckTick: lastTick }, null, currentMatchId);
            }
            else if (currentRoom && currentRoom.roomId) {
                sendWsEnvelope('room:subscribe', { roomId: currentRoom.roomId }, currentRoom.roomId as String, null);
            }
            break;

        case 'session:restored':
            if (payload.room) {
                applyRoomSnapshot(payload.room);
            }
            if (payload.battle && payload.battle.missedTicks && _lockFrame) {
                _lockFrame.replayMissedTicks(payload.battle.missedTicks as Array);
            }
            networkHealth.warningMessage = null;
            notifyHealthUpdated();
            break;

        case 'room:updated':
        case 'player:joined':
        case 'player:left':
            if (payload.room) {
                applyRoomSnapshot(payload.room);
            }
            break;

        case 'battle:starting':
            currentMatchId = payload.matchId as String;
            if (payload.room) {
                applyRoomSnapshot(payload.room);
            }
            break;

        case 'battle:select_update':
        case 'battle:state':
            handleBattleState(payload.state);
            break;

        case 'battle:tick':
            if (_lockFrame) {
                _lockFrame.receiveTick(int(payload.tick), int(payload.p1Input), int(payload.p2Input));
            }
            break;

        case 'battle:round_result':
            handleServerRoundResult(payload);
            break;

        case 'battle:result':
            handleServerBattleResult(payload);
            break;

        case 'network:pong':
            handlePong(payload);
            break;

        case 'connection:warning':
            networkHealth.warningMessage = payload.reason as String;
            notifyHealthUpdated();
            if (onConnectionWarning != null) {
                onConnectionWarning(payload);
            }
            break;

        case 'connection:restored':
            networkHealth.warningMessage = null;
            notifyHealthUpdated();
            break;

        case 'error':
            if (onRealtimeError != null) {
                onRealtimeError(payload);
            }
            break;
        }
    }

    /** @private */
    private function handleBattleState(state:Object):void {
        if (!state) {
            return;
        }

        battleState    = state;
        currentMatchId = state.matchId as String;

        if (state.seed) {
            KyoSeedRandom.I.setSeed(uint(state.seed));
        }

        if (state.phase == 'LOADING') {
            startLoadingFromServerState(state);
        }
        else if (state.phase == 'FIGHTING') {
            armBattleLockstep(int(state.lockKeyframe || 2));
            try {
                GameCtrl.I.doStartGame();
            }
            catch (e:Error) {
                GameLogger.warn('net', 'doStartGame deferred: ' + e.message);
            }
        }

        if (onBattleStateChanged != null) {
            onBattleStateChanged(state);
        }
    }

    /** @private */
    private function startLoadingFromServerState(state:Object):void {
        var players:Array = state.players as Array;
        if (!players || players.length < 2) {
            return;
        }

        GameMode.currentMode         = GameMode.SINGLE_VS_PEOPLE;
        GameData.I.p1Select.fighter1 = players[0].fighterId as String;
        GameData.I.p1Select.fuzhu    = players[0].assistId as String;
        GameData.I.p2Select.fighter1 = players[1].fighterId as String;
        GameData.I.p2Select.fuzhu    = players[1].assistId as String;
        GameData.I.selectMap         = state.mapId as String;

        SelectFighterStage.AUTO_FINISH = false;
        LoadingStage.AUTO_START_GAME   = false;
        GameCtrl.I.autoStartAble       = false;
        GameCtrl.I.autoEndRoundAble    = false;

        GameEvent.addEventListener(GameEvent.LOAD_GAME_COMPLETE, onLocalLoadComplete);
        MainGame.I.loadGame();
    }

    /** @private */
    private function onLocalLoadComplete(e:GameEvent):void {
        GameEvent.removeEventListener(GameEvent.LOAD_GAME_COMPLETE, onLocalLoadComplete);
        sendBattleLoaded();
    }

    /** @private */
    private function armBattleLockstep(lockKeyframe:int):void {
        if (active && _lockFrame) {
            _lockFrame.enabled = true;
            return;
        }

        active                         = true;
        GameCtrl.I.autoStartAble       = false;
        GameCtrl.I.autoEndRoundAble    = false;
        SelectFighterStage.AUTO_FINISH = false;
        LoadingStage.AUTO_START_GAME   = false;

        GameInterface.instance.updateInputConfig();

        _lockFrame                  = new OnlineLockFrameLogic();
        _lockFrame.init(
            localSlot,
            lockKeyframe,
            InputManager.I.socket_input_p1,
            InputManager.I.socket_input_p2
        );
        _lockFrame.onSendInput      = onLockFrameSendInput;
        _lockFrame.onSendCheckpoint = onLockFrameSendCheckpoint;
        _lockFrame.onSendRoundClaim = onLockFrameSendRoundClaim;
        _lockFrame.enabled          = true;

        GameEvent.addEventListener(GameEvent.ROUND_START, onRoundStart);
        LockFrameLogic.I.initClient(_lockFrame.render);
    }

    /** @private */
    private function disarmBattle():void {
        GameEvent.removeEventListener(GameEvent.LOAD_GAME_COMPLETE, onLocalLoadComplete);
        GameEvent.removeEventListener(GameEvent.ROUND_START, onRoundStart);

        if (_lockFrame) {
            _lockFrame.dispose();
            _lockFrame = null;
        }

        if (active) {
            active                         = false;
            GameCtrl.I.autoStartAble       = true;
            GameCtrl.I.autoEndRoundAble    = true;
            SelectFighterStage.AUTO_FINISH = true;
            LoadingStage.AUTO_START_GAME   = true;
            LockFrameLogic.I.dispose();
            GameInterface.instance.updateInputConfig();
        }
    }

    /** @private */
    private function onRoundStart(e:GameEvent):void {
        if (_lockFrame) {
            _lockFrame.resetRound();
            _lockFrame.enabled = true;
        }
    }

    /** @private */
    private function onLockFrameSendInput(tick:int, inputMask:int):void {
        if (!currentMatchId) {
            return;
        }
        sendWsEnvelope(
            'battle:input',
            { tick: tick, inputMask: inputMask },
            currentRoom ? (currentRoom.roomId as String) : null,
            currentMatchId
        );
    }

    /** @private */
    private function onLockFrameSendCheckpoint(cp:Object):void {
        if (!currentMatchId) {
            return;
        }
        sendWsEnvelope(
            'battle:checkpoint',
            cp,
            currentRoom ? (currentRoom.roomId as String) : null,
            currentMatchId
        );
    }

    /** @private */
    private function onLockFrameSendRoundClaim(claim:Object):void {
        if (!currentMatchId) {
            return;
        }
        sendWsEnvelope(
            'battle:round_claim',
            claim,
            currentRoom ? (currentRoom.roomId as String) : null,
            currentMatchId
        );
    }

    /** @private */
    private function handleServerRoundResult(payload:Object):void {
        if (_lockFrame) {
            _lockFrame.enabled = false;
            _lockFrame.resetRound();
        }

        try {
            var p1:FighterMain = GameCtrl.I.gameRunData.p1FighterGroup.currentFighter;
            var p2:FighterMain = GameCtrl.I.gameRunData.p2FighterGroup.currentFighter;

            if (payload.isDraw) {
                GameCtrl.I.drawGame();
            }
            else if (int(payload.winnerSlot) == 1) {
                GameCtrl.I.doGameEnd(p1, p2);
            }
            else if (int(payload.winnerSlot) == 2) {
                GameCtrl.I.doGameEnd(p2, p1);
            }
        }
        catch (e:Error) {
            GameLogger.error('net', 'Failed applying server round result: ' + e.message);
        }
    }

    /** @private */
    private function handleServerBattleResult(payload:Object):void {
        disarmBattle();
        currentMatchId = null;

        if (!GameCtrl.I.fightFinished) {
            try {
                GameCtrl.I.fightFinish();
            }
            catch (e:Error) {
                // Ignore if already outside GameStage
            }
        }

        if (onBattleResult != null) {
            onBattleResult(payload);
        }
    }

    /** @private */
    private function startHeartbeat():void {
        stopHeartbeat();
        _heartbeatTimer = new Timer(OnlineConfig.heartbeatIntervalMs);
        _heartbeatTimer.addEventListener(TimerEvent.TIMER, onHeartbeatTick);
        _heartbeatTimer.start();
    }

    /** @private */
    private function stopHeartbeat():void {
        if (_heartbeatTimer) {
            _heartbeatTimer.stop();
            _heartbeatTimer.removeEventListener(TimerEvent.TIMER, onHeartbeatTick);
            _heartbeatTimer = null;
        }
    }

    /** @private */
    private function onHeartbeatTick(e:TimerEvent):void {
        if (!_ws || !_ws.connected) {
            return;
        }
        _lastPingSentAt = getTimer();
        sendWsEnvelope(
            'network:heartbeat',
            {
                clientSentAt: _lastPingSentAt,
                lastRttMs   : networkHealth.rttMs,
                clientFps   : networkHealth.clientFps
            },
            currentRoom ? (currentRoom.roomId as String) : null,
            currentMatchId
        );
    }

    /** @private */
    private function handlePong(payload:Object):void {
        if (payload.clientSentAt) {
            var rtt:int         = getTimer() - int(payload.clientSentAt);
            networkHealth.rttMs = rtt >= 0 ? rtt : 0;
        }
        if (payload.metrics) {
            networkHealth.avgRttMs       = int(payload.metrics.avgRttMs);
            networkHealth.jitterMs       = int(payload.metrics.jitterMs);
            networkHealth.packetLossRate = Number(payload.metrics.packetLossRate);
        }
        notifyHealthUpdated();
    }

    /** @private */
    private function startFpsSampler():void {
        if (!MainGame.I || !MainGame.I.stage) {
            return;
        }
        _fpsFrames      = 0;
        _fpsWindowStart = getTimer();
        MainGame.I.stage.addEventListener(Event.ENTER_FRAME, onFpsFrame);
    }

    /** @private */
    private function stopFpsSampler():void {
        if (MainGame.I && MainGame.I.stage) {
            MainGame.I.stage.removeEventListener(Event.ENTER_FRAME, onFpsFrame);
        }
    }

    /** @private */
    private function onFpsFrame(e:Event):void {
        _fpsFrames++;
        var now:int     = getTimer();
        var elapsed:int = now - _fpsWindowStart;
        if (elapsed >= 1000) {
            networkHealth.clientFps = Math.round(_fpsFrames * 1000 / elapsed);
            _fpsFrames              = 0;
            _fpsWindowStart         = now;
        }
    }

    /** @private */
    private function applyRoomSnapshot(room:Object):void {
        currentRoom = room;
        if (room && room.players && guestSession) {
            var players:Array = room.players as Array;
            for (var i:int = 0; i < players.length; i++) {
                if (players[i] && players[i].guestId == guestSession.guestId) {
                    localSlot = int(players[i].slot);
                    break;
                }
            }
        }
        if (onRoomUpdated != null) {
            onRoomUpdated(room);
        }
    }

    /** @private */
    private function sendWsEnvelope(
        type   :String,
        payload:Object,
        roomId :String = null,
        matchId:String = null
    ):void {
        if (!_ws || !_ws.connected) {
            return;
        }

        _wsSeq++;
        var env:Object = {
            protocolVersion: OnlineConfig.PROTOCOL_VERSION,
            eventId        : _wsSeq + '-' + getTimer() + '-' + int(Math.random() * 100000),
            type           : type,
            sequence       : _wsSeq,
            timestamp      : new Date().time,
            payload        : payload || {}
        };
        if (roomId) {
            env.roomId = roomId;
        }
        if (matchId) {
            env.matchId = matchId;
        }

        _ws.sendText(JSON.stringify(env));
    }

    /** @private */
    private function requireGuestToken(onError:Function):Boolean {
        if (guestSession && guestSession.isValid()) {
            return true;
        }
        if (onError != null) {
            onError({ code: 'INVALID_SESSION', message: 'Guest identity required' });
        }

        return false;
    }

    /** @private */
    private function notifyHealthUpdated():void {
        if (onNetworkHealthUpdated != null) {
            onNetworkHealthUpdated(networkHealth);
        }
    }
}
}
