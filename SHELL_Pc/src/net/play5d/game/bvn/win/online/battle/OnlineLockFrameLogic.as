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
import net.play5d.game.bvn.MainGame;
import net.play5d.game.bvn.ctrler.game_ctrls.GameCtrl;
import net.play5d.game.bvn.data.vos.GameRunDataVO;
import net.play5d.game.bvn.fighter.FighterMain;
import net.play5d.game.bvn.interfaces.lan.ILanSocketInput;
import net.play5d.game.bvn.stage.GameStage;

/**
 * Symmetric client-side lockstep synchronizer for centralized Online 1v1 matches.
 *
 * <p>Reuses <code>GameSocketInput</code> 10-bit input masks and <code>GameRender.isRender</code>
 * gating. Neither player acts as host: both submit local input masks per tick to the
 * cloud server and advance only when the paired authoritative <code>battle:tick</code> arrives.</p>
 */
public class OnlineLockFrameLogic {

    /** @private */
    private static const CHECKPOINT_INTERVAL_TICKS:int = 60;

    /**
     * Whether lockstep frame gating is currently active.
     * @default false
     */
    public var enabled:Boolean = false;

    /**
     * Callback invoked when local input is ready to transmit.
     * Signature: <code>function(tick:int, inputMask:int):void</code>.
     */
    public var onSendInput:Function;

    /**
     * Callback invoked periodically to report a combat state digest for anti-cheat consensus.
     * Signature: <code>function(checkpoint:Object):void</code>.
     */
    public var onSendCheckpoint:Function;

    /**
     * Callback invoked once per round when local simulation detects round completion.
     * Signature: <code>function(claim:Object):void</code>.
     */
    public var onSendRoundClaim:Function;

    /** @private */
    private var _localSlot:int        = 1;
    /** @private */
    private var _lockKeyframe:int     = 2;
    /** @private */
    private var _inputP1:ILanSocketInput;
    /** @private */
    private var _inputP2:ILanSocketInput;
    /** @private */
    private var _localFrame:int       = 0;
    /** @private */
    private var _lastAckTick:int      = -1;
    /** @private */
    private var _lastSentTick:int     = -1;
    /** @private */
    private var _lastCheckpointTick:int = -1;
    /** @private */
    private var _roundClaimSent:Boolean = false;
    /** @private */
    private var _tickQueue:Object     = {};

    /**
     * Initializes input channels and slot assignment.
     *
     * @param localSlot Assigned player slot (<code>1</code> or <code>2</code>).
     * @param lockKeyframe Number of 30FPS frames per lockstep tick.
     * @param inputP1 P1 socket input channel.
     * @param inputP2 P2 socket input channel.
     */
    public function init(
        localSlot   :int,
        lockKeyframe:int,
        inputP1     :ILanSocketInput,
        inputP2     :ILanSocketInput
    ):void {
        _localSlot    = localSlot == 2 ? 2 : 1;
        _lockKeyframe = lockKeyframe > 0 ? lockKeyframe : 2;
        _inputP1      = inputP1;
        _inputP2      = inputP2;
        resetRound();
    }

    /**
     * Resets frame/tick counters at the start of each round.
     */
    public function resetRound():void {
        _localFrame         = 0;
        _lastAckTick        = -1;
        _lastSentTick       = -1;
        _lastCheckpointTick = -1;
        _roundClaimSent     = false;
        _tickQueue          = {};
    }

    /**
     * Releases references when exiting an online match.
     */
    public function dispose():void {
        enabled          = false;
        _tickQueue       = {};
        _inputP1         = null;
        _inputP2         = null;
        onSendInput      = null;
        onSendCheckpoint = null;
        onSendRoundClaim = null;
    }

    /**
     * Highest authoritative tick received from the server for the current round.
     *
     * @return Last acknowledged tick index, or <code>-1</code> before tick 0.
     */
    public function get lastAckTick():int {
        return _lastAckTick;
    }

    /**
     * Enqueues an authoritative paired tick broadcast by the server.
     *
     * @param tick Lockstep tick index.
     * @param p1Input 10-bit input mask for Player 1.
     * @param p2Input 10-bit input mask for Player 2.
     */
    public function receiveTick(tick:int, p1Input:int, p2Input:int):void {
        _tickQueue[tick] = [p1Input, p2Input];
        if (tick > _lastAckTick) {
            _lastAckTick = tick;
        }
    }

    /**
     * Replays missed tick bundles delivered inside <code>session:restored</code>.
     *
     * @param bundles Array of <code>{ tick, p1Input, p2Input }</code>.
     */
    public function replayMissedTicks(bundles:Array):void {
        if (!bundles) {
            return;
        }

        for (var i:int = 0; i < bundles.length; i++) {
            var b:Object = bundles[i];
            if (b != null) {
                receiveTick(int(b.tick), int(b.p1Input), int(b.p2Input));
            }
        }
    }

    /**
     * Frame gate invoked by <code>LockFrameLogic</code> on every stage <code>ENTER_FRAME</code>.
     *
     * @return <code>true</code> to advance <code>GameRender</code>, <code>false</code> to stall while waiting for server ticks.
     */
    public function render():Boolean {
        var localInput:ILanSocketInput = _localSlot == 1 ? _inputP1 : _inputP2;

        if (!enabled || !(MainGame.stageCtrl.currentStage is GameStage)) {
            if (localInput) {
                localInput.freeRender();
            }

            return true;
        }

        if (localInput) {
            localInput.renderInput();
        }

        var requiredTick:int = int(_localFrame / _lockKeyframe);

        // Transmit input for current tick (and 1-tick pipeline ahead) once each
        sendInputIfNeeded(requiredTick, localInput);
        if (_localFrame % _lockKeyframe == 0) {
            sendInputIfNeeded(requiredTick + 1, localInput);
        }

        var bundle:Array = _tickQueue[requiredTick] as Array;
        if (!bundle) {
            return false;
        }

        if (_inputP1) {
            _inputP1.setSocketData(int(bundle[0]));
        }
        if (_inputP2) {
            _inputP2.setSocketData(int(bundle[1]));
        }

        _localFrame++;

        if (_localFrame % _lockKeyframe == 0) {
            delete _tickQueue[requiredTick];
            maybeEmitCheckpoint(requiredTick);
            maybeEmitRoundClaim();
        }

        return true;
    }

    /** @private */
    private function sendInputIfNeeded(tick:int, localInput:ILanSocketInput):void {
        if (tick <= _lastSentTick) {
            return;
        }

        var mask:int = localInput ? (localInput.getSocketData() & 0x3FF) : 0;
        if (localInput) {
            localInput.resetInput();
        }

        _lastSentTick = tick;
        if (onSendInput != null) {
            onSendInput(tick, mask);
        }
    }

    /** @private */
    private function maybeEmitCheckpoint(tick:int):void {
        if (onSendCheckpoint == null || !GameCtrl.I.actionEnable) {
            return;
        }
        if (tick <= 0 || tick % CHECKPOINT_INTERVAL_TICKS != 0 || tick == _lastCheckpointTick) {
            return;
        }

        var runData:GameRunDataVO = GameCtrl.I.gameRunData;
        var p1:FighterMain        = runData.p1FighterGroup ? runData.p1FighterGroup.currentFighter : null;
        var p2:FighterMain        = runData.p2FighterGroup ? runData.p2FighterGroup.currentFighter : null;
        if (!p1 || !p2) {
            return;
        }

        _lastCheckpointTick = tick;
        onSendCheckpoint({
            tick    : tick,
            round   : runData.round,
            gameTime: runData.gameTime,
            p1Hp    : int(p1.hp),
            p1Qi    : int(p1.qi),
            p1X     : int(p1.x),
            p1Y     : int(p1.y),
            p2Hp    : int(p2.hp),
            p2Qi    : int(p2.qi),
            p2X     : int(p2.x),
            p2Y     : int(p2.y),
            p1Wins  : runData.p1Wins,
            p2Wins  : runData.p2Wins
        });
    }

    /** @private */
    private function maybeEmitRoundClaim():void {
        if (_roundClaimSent || onSendRoundClaim == null || !GameCtrl.I.actionEnable) {
            return;
        }

        var runData:GameRunDataVO = GameCtrl.I.gameRunData;
        var p1:FighterMain        = runData.p1FighterGroup ? runData.p1FighterGroup.currentFighter : null;
        var p2:FighterMain        = runData.p2FighterGroup ? runData.p2FighterGroup.currentFighter : null;
        if (!p1 || !p2) {
            return;
        }

        var timeOver:Boolean = runData.gameTime == 0;
        var p1Dead:Boolean   = p1.hp <= 0;
        var p2Dead:Boolean   = p2.hp <= 0;
        if (!timeOver && !p1Dead && !p2Dead) {
            return;
        }

        var isDraw:Boolean = false;
        var winnerSlot:int = 0;
        if (p1.hp == p2.hp) {
            isDraw     = true;
            winnerSlot = 0;
        }
        else if (p1.hp > p2.hp) {
            winnerSlot = 1;
        }
        else {
            winnerSlot = 2;
        }

        _roundClaimSent = true;
        enabled         = false;

        onSendRoundClaim({
            round     : runData.round,
            winnerSlot: winnerSlot,
            isTimeOver: timeOver,
            isDraw    : isDraw,
            p1Hp      : int(p1.hp),
            p2Hp      : int(p2.hp),
            p1Wins    : runData.p1Wins,
            p2Wins    : runData.p2Wins
        });
    }
}
}
