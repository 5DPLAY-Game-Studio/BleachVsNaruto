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

package net.play5d.game.bvn.win.online.ui {
import flash.desktop.Clipboard;
import flash.desktop.ClipboardFormats;
import flash.display.DisplayObject;
import flash.display.Sprite;
import flash.text.TextField;
import flash.text.TextFormatAlign;

import net.play5d.game.bvn.MainGame;
import net.play5d.game.bvn.win.online.battle.OnlineClientCtrl;
import net.play5d.game.bvn.win.online.data.NetworkHealthVO;
import net.play5d.kyo.stage.IStage;

/**
 * Online 1v1 Waiting Lobby & Pre-Battle Character Lock Stage.
 *
 * <p>Displays room code (click to copy), Player 1 &amp; Player 2 slots with
 * live ready status, Ready toggle, Host Start button, Leave/Delete actions,
 * and transitions smoothly into Character Select and 1v1 Battle.</p>
 */
public class OnlineLobbyState implements IStage {

    /** @private */
    private static const QUICK_FIGHTERS:Array = ['ichigo', 'naruto', 'sasuke', 'rukia', 'renji', 'kakashi', 'random'];

    /** @private */
    private var _ui:Sprite;
    /** @private */
    private var _codeText:TextField;
    /** @private */
    private var _visText:TextField;
    /** @private */
    private var _slot1Text:TextField;
    /** @private */
    private var _slot2Text:TextField;
    /** @private */
    private var _statusText:TextField;
    /** @private */
    private var _startBtn:Sprite;
    /** @private */
    private var _deleteBtn:Sprite;
    /** @private */
    private var _selectPanel:Sprite;
    /** @private */
    private var _selectedFighterIdx:int = 0;
    /** @private */
    private var _fighterLabel:TextField;
    /** @private */
    private var _localReady:Boolean = false;

    public function get display():DisplayObject {
        return _ui;
    }

    public function build():void {
        _ui = new Sprite();
        OnlineUiPrimitives.drawBackdrop(_ui, 1);

        var header:TextField = OnlineUiPrimitives.createLabel('ONLINE 1v1 LOBBY', 22, OnlineUiPrimitives.COLOR_ACCENT, true, 760, TextFormatAlign.CENTER);
        header.x             = 20;
        header.y             = 24;
        _ui.addChild(header);

        var roomBar:Sprite = OnlineUiPrimitives.createPanel(680, 56);
        roomBar.x          = 60;
        roomBar.y          = 68;
        _ui.addChild(roomBar);

        _codeText   = OnlineUiPrimitives.createLabel('ROOM CODE: ------', 18, OnlineUiPrimitives.COLOR_BLUE, true, 320);
        _codeText.x = 18;
        _codeText.y = 14;
        roomBar.addChild(_codeText);

        _visText   = OnlineUiPrimitives.createLabel('PUBLIC', 13, OnlineUiPrimitives.COLOR_MUTED, true, 160);
        _visText.x = 340;
        _visText.y = 18;
        roomBar.addChild(_visText);

        var copyBtn:Sprite = OnlineUiPrimitives.createButton('COPY CODE', 130, 32, handleCopyCode);
        copyBtn.x          = 532;
        copyBtn.y          = 12;
        roomBar.addChild(copyBtn);

        // Player 1 & Player 2 panels
        var p1Box:Sprite = OnlineUiPrimitives.createPanel(325, 160);
        p1Box.x          = 60;
        p1Box.y          = 144;
        _ui.addChild(p1Box);

        var p1Title:TextField = OnlineUiPrimitives.createLabel('PLAYER 1 (SLOT 1)', 13, OnlineUiPrimitives.COLOR_ACCENT, true, 290);
        p1Title.x             = 18;
        p1Title.y             = 14;
        p1Box.addChild(p1Title);

        _slot1Text          = OnlineUiPrimitives.createLabel('Waiting...', 15, OnlineUiPrimitives.COLOR_TEXT, true, 290);
        _slot1Text.multiline = true;
        _slot1Text.wordWrap  = true;
        _slot1Text.height    = 100;
        _slot1Text.x         = 18;
        _slot1Text.y         = 46;
        p1Box.addChild(_slot1Text);

        var p2Box:Sprite = OnlineUiPrimitives.createPanel(325, 160);
        p2Box.x          = 415;
        p2Box.y          = 144;
        _ui.addChild(p2Box);

        var p2Title:TextField = OnlineUiPrimitives.createLabel('PLAYER 2 (SLOT 2)', 13, OnlineUiPrimitives.COLOR_BLUE, true, 290);
        p2Title.x             = 18;
        p2Title.y             = 14;
        p2Box.addChild(p2Title);

        _slot2Text           = OnlineUiPrimitives.createLabel('Waiting for opponent...', 15, OnlineUiPrimitives.COLOR_MUTED, false, 290);
        _slot2Text.multiline = true;
        _slot2Text.wordWrap  = true;
        _slot2Text.height    = 100;
        _slot2Text.x         = 18;
        _slot2Text.y         = 46;
        p2Box.addChild(_slot2Text);

        // Action bar
        var readyBtn:Sprite = OnlineUiPrimitives.createButton('TOGGLE READY', 160, 40, handleToggleReady, 0x1E3A5F, OnlineUiPrimitives.COLOR_BLUE);
        readyBtn.x          = 60;
        readyBtn.y          = 330;
        _ui.addChild(readyBtn);

        _startBtn   = OnlineUiPrimitives.createButton('START MATCH', 160, 40, handleStartMatch, OnlineUiPrimitives.COLOR_ACCENT, OnlineUiPrimitives.COLOR_ACCENT);
        _startBtn.x = 235;
        _startBtn.y = 330;
        _ui.addChild(_startBtn);

        _deleteBtn   = OnlineUiPrimitives.createButton('DELETE ROOM', 150, 40, handleDeleteRoom, 0x451A1A, OnlineUiPrimitives.COLOR_ERR);
        _deleteBtn.x = 415;
        _deleteBtn.y = 330;
        _ui.addChild(_deleteBtn);

        var leaveBtn:Sprite = OnlineUiPrimitives.createButton('LEAVE', 155, 40, handleLeaveRoom);
        leaveBtn.x          = 585;
        leaveBtn.y          = 330;
        _ui.addChild(leaveBtn);

        // Pre-battle Character Lock panel (shown when server moves to CHARACTER_SELECT)
        _selectPanel         = OnlineUiPrimitives.createPanel(680, 110, 0x162033, OnlineUiPrimitives.COLOR_ACCENT);
        _selectPanel.x       = 60;
        _selectPanel.y       = 395;
        _selectPanel.visible = false;
        _ui.addChild(_selectPanel);

        var selTitle:TextField = OnlineUiPrimitives.createLabel('MATCH STARTING — SELECT FIGHTER & LOCK IN', 14, OnlineUiPrimitives.COLOR_ACCENT, true, 640);
        selTitle.x             = 20;
        selTitle.y             = 12;
        _selectPanel.addChild(selTitle);

        _fighterLabel   = OnlineUiPrimitives.createLabel('Fighter: ' + QUICK_FIGHTERS[_selectedFighterIdx], 15, OnlineUiPrimitives.COLOR_TEXT, true, 260);
        _fighterLabel.x = 20;
        _fighterLabel.y = 52;
        _selectPanel.addChild(_fighterLabel);

        var nextFighterBtn:Sprite = OnlineUiPrimitives.createButton('NEXT FIGHTER', 150, 34, handleCycleFighter);
        nextFighterBtn.x          = 310;
        nextFighterBtn.y          = 46;
        _selectPanel.addChild(nextFighterBtn);

        var lockBtn:Sprite = OnlineUiPrimitives.createButton('LOCK FIGHTER', 180, 34, handleLockFighter, OnlineUiPrimitives.COLOR_OK, OnlineUiPrimitives.COLOR_OK);
        lockBtn.x          = 480;
        lockBtn.y          = 46;
        _selectPanel.addChild(lockBtn);

        _statusText   = OnlineUiPrimitives.createLabel('Share the room code with your opponent.', 13, OnlineUiPrimitives.COLOR_MUTED, false, 680, TextFormatAlign.CENTER);
        _statusText.x = 60;
        _statusText.y = 532;
        _ui.addChild(_statusText);

        bindCallbacks();
        if (MainGame.I && MainGame.I.stage) {
            NetworkHudOverlay.I.attach(MainGame.I.stage);
            NetworkHudOverlay.I.update(OnlineClientCtrl.I.networkHealth);
        }
        renderRoom(OnlineClientCtrl.I.currentRoom);
    }

    public function afterBuild():void {
    }

    public function destroy(back:Function = null):void {
        OnlineClientCtrl.I.onRoomUpdated = null;
        if (back != null) {
            back();
        }
    }

    /** @private */
    private function bindCallbacks():void {
        OnlineClientCtrl.I.onRoomUpdated = function (room:Object):void {
            renderRoom(room);
        };

        OnlineClientCtrl.I.onNetworkHealthUpdated = function (health:NetworkHealthVO):void {
            NetworkHudOverlay.I.update(health);
        };

        OnlineClientCtrl.I.onBattleStateChanged = function (state:Object):void {
            if (!state) {
                return;
            }
            if (state.phase == 'CHARACTER_SELECT') {
                _selectPanel.visible  = true;
                _statusText.textColor = OnlineUiPrimitives.COLOR_OK;
                _statusText.text      = 'Both players ready! Choose your fighter and press LOCK FIGHTER.';
            }
            else if (state.phase == 'LOADING') {
                _selectPanel.visible  = false;
                _statusText.textColor = OnlineUiPrimitives.COLOR_BLUE;
                _statusText.text      = 'Fighters locked! Loading match assets...';
            }
        };

        OnlineClientCtrl.I.onBattleResult = function (payload:Object):void {
            if (MainGame.I && MainGame.I.stage) {
                var dlg:OnlineResultDialog = new OnlineResultDialog(payload);
                dlg.onReturnMenu           = function ():void {
                    NetworkHudOverlay.I.detach();
                    OnlineClientCtrl.I.leaveRoom(function ():void {
                        MainGame.stageCtrl.goStage(new OnlineMenuState());
                    });
                };
                MainGame.I.stage.addChild(dlg);
            }
        };

        OnlineClientCtrl.I.onRealtimeError = function (err:Object):void {
            _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
            _statusText.text      = err && err.message ? String(err.message) : 'Realtime error';
        };
    }

    /** @private */
    private function renderRoom(room:Object):void {
        if (!room) {
            return;
        }

        _codeText.text = 'ROOM CODE: ' + String(room.roomCode || '------');
        _visText.text  = room.hasPassword ? 'PRIVATE (LOCKED)' : 'PUBLIC';

        var myId:String    = OnlineClientCtrl.I.guestSession ? OnlineClientCtrl.I.guestSession.guestId : '';
        var isHost:Boolean = room.hostId == myId;
        _startBtn.visible  = isHost;
        _deleteBtn.visible = isHost;

        var players:Array = room.players as Array;
        if (players && players.length >= 2) {
            renderSlot(_slot1Text, players[0], room.hostId as String);
            renderSlot(_slot2Text, players[1], room.hostId as String);

            for (var i:int = 0; i < players.length; i++) {
                if (players[i] && players[i].guestId == myId) {
                    _localReady = Boolean(players[i].ready);
                }
            }
        }
    }

    /** @private */
    private function renderSlot(tf:TextField, slot:Object, hostId:String):void {
        if (!slot || !slot.guestId) {
            tf.textColor = OnlineUiPrimitives.COLOR_MUTED;
            tf.text      = 'Empty slot — waiting for player...';
            return;
        }

        var roleTag:String  = slot.guestId == hostId ? ' [HOST]' : '';
        var readyTag:String = slot.ready ? 'READY' : 'NOT READY';
        tf.textColor        = slot.ready ? OnlineUiPrimitives.COLOR_OK : OnlineUiPrimitives.COLOR_TEXT;
        tf.text             = String(slot.displayName || 'Guest') + roleTag + '\n\nStatus: ' + readyTag;
    }

    /** @private */
    private function handleCopyCode():void {
        if (!OnlineClientCtrl.I.currentRoom) {
            return;
        }
        var code:String = String(OnlineClientCtrl.I.currentRoom.roomCode || '');
        if (code.length > 0) {
            try {
                Clipboard.generalClipboard.setData(ClipboardFormats.TEXT_FORMAT, code);
                _statusText.textColor = OnlineUiPrimitives.COLOR_OK;
                _statusText.text      = 'Copied room code ' + code + ' to clipboard!';
            }
            catch (e:Error) {
                _statusText.text = 'Room code: ' + code;
            }
        }
    }

    /** @private */
    private function handleToggleReady():void {
        OnlineClientCtrl.I.setReady(
            !_localReady,
            null,
            function (err:Object):void {
                _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
                _statusText.text      = err && err.message ? String(err.message) : 'Ready update failed';
            }
        );
    }

    /** @private */
    private function handleStartMatch():void {
        _statusText.textColor = OnlineUiPrimitives.COLOR_BLUE;
        _statusText.text      = 'Starting match...';

        OnlineClientCtrl.I.startMatch(
            null,
            function (err:Object):void {
                _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
                _statusText.text      = err && err.message ? String(err.message) : 'Cannot start match yet';
            }
        );
    }

    /** @private */
    private function handleDeleteRoom():void {
        OnlineClientCtrl.I.deleteRoom(
            function (_res:Object):void {
                NetworkHudOverlay.I.detach();
                MainGame.stageCtrl.goStage(new OnlineMenuState());
            },
            function (err:Object):void {
                _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
                _statusText.text      = err && err.message ? String(err.message) : 'Failed to delete room';
            }
        );
    }

    /** @private */
    private function handleLeaveRoom():void {
        NetworkHudOverlay.I.detach();
        OnlineClientCtrl.I.leaveRoom(function ():void {
            MainGame.stageCtrl.goStage(new OnlineMenuState());
        });
    }

    /** @private */
    private function handleCycleFighter():void {
        _selectedFighterIdx = (_selectedFighterIdx + 1) % QUICK_FIGHTERS.length;
        _fighterLabel.text  = 'Fighter: ' + QUICK_FIGHTERS[_selectedFighterIdx];
    }

    /** @private */
    private function handleLockFighter():void {
        var fighterId:String = QUICK_FIGHTERS[_selectedFighterIdx] as String;
        var mapId:String     = OnlineClientCtrl.I.localSlot == 1 ? 'random' : null;
        OnlineClientCtrl.I.sendCharacterSelection(fighterId, 'kon', mapId, true);
        _statusText.textColor = OnlineUiPrimitives.COLOR_OK;
        _statusText.text      = 'Locked fighter "' + fighterId + '". Waiting for opponent...';
    }
}
}
