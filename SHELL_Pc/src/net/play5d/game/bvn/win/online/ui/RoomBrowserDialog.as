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
import flash.display.Sprite;
import flash.text.TextField;
import flash.text.TextFormatAlign;

import net.play5d.game.bvn.win.online.battle.OnlineClientCtrl;

/**
 * Room browser modal listing joinable rooms plus direct room-code join.
 */
public class RoomBrowserDialog extends Sprite {

    public var onJoined:Function;
    public var onClose:Function;

    /** @private */
    private var _codeInput:TextField;
    /** @private */
    private var _listContainer:Sprite;
    /** @private */
    private var _statusText:TextField;

    public function RoomBrowserDialog() {
        OnlineUiPrimitives.drawBackdrop(this, 0.78);

        var panel:Sprite = OnlineUiPrimitives.createPanel(680, 480);
        panel.x          = int((OnlineUiPrimitives.STAGE_W - 680) / 2);
        panel.y          = int((OnlineUiPrimitives.STAGE_H - 480) / 2);
        addChild(panel);

        var title:TextField = OnlineUiPrimitives.createLabel('ONLINE ROOM BROWSER', 18, OnlineUiPrimitives.COLOR_ACCENT, true, 640, TextFormatAlign.CENTER);
        title.x             = 20;
        title.y             = 16;
        panel.addChild(title);

        var codeLbl:TextField = OnlineUiPrimitives.createLabel('Join by Code:', 13, OnlineUiPrimitives.COLOR_MUTED, false, 100);
        codeLbl.x             = 20;
        codeLbl.y             = 58;
        panel.addChild(codeLbl);

        _codeInput   = OnlineUiPrimitives.createInput(160, 28, 12, false, '');
        _codeInput.x = 120;
        _codeInput.y = 54;
        panel.addChild(_codeInput);

        var codeJoinBtn:Sprite = OnlineUiPrimitives.createButton('JOIN CODE', 110, 28, handleCodeJoin, OnlineUiPrimitives.COLOR_ACCENT, OnlineUiPrimitives.COLOR_ACCENT);
        codeJoinBtn.x          = 290;
        codeJoinBtn.y          = 54;
        panel.addChild(codeJoinBtn);

        var refreshBtn:Sprite = OnlineUiPrimitives.createButton('REFRESH', 100, 28, refreshRooms);
        refreshBtn.x          = 440;
        refreshBtn.y          = 54;
        panel.addChild(refreshBtn);

        var closeBtn:Sprite = OnlineUiPrimitives.createButton('CLOSE', 100, 28, handleClose);
        closeBtn.x          = 555;
        closeBtn.y          = 54;
        panel.addChild(closeBtn);

        _listContainer   = new Sprite();
        _listContainer.x = 20;
        _listContainer.y = 100;
        panel.addChild(_listContainer);

        _statusText   = OnlineUiPrimitives.createLabel('Loading rooms...', 12, OnlineUiPrimitives.COLOR_BLUE, false, 640);
        _statusText.x = 20;
        _statusText.y = 446;
        panel.addChild(_statusText);

        refreshRooms();
    }

    /** @private */
    private function refreshRooms():void {
        _statusText.textColor = OnlineUiPrimitives.COLOR_BLUE;
        _statusText.text      = 'Refreshing room list...';

        OnlineClientCtrl.I.listRooms(
            function (res:Object):void {
                var items:Array = (res && res.items) ? (res.items as Array) : [];
                renderRoomList(items);
                _statusText.textColor = OnlineUiPrimitives.COLOR_MUTED;
                _statusText.text      = items.length + ' waiting room(s) available.';
            },
            function (err:Object):void {
                _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
                _statusText.text      = err && err.message ? String(err.message) : 'Failed to load rooms';
            }
        );
    }

    /** @private */
    private function renderRoomList(items:Array):void {
        while (_listContainer.numChildren > 0) {
            _listContainer.removeChildAt(0);
        }

        if (items.length == 0) {
            var empty:TextField = OnlineUiPrimitives.createLabel('No open rooms found. Create one or join by room code.', 13, OnlineUiPrimitives.COLOR_MUTED, false, 640, TextFormatAlign.CENTER);
            empty.y             = 120;
            _listContainer.addChild(empty);
            return;
        }

        var maxRows:int = items.length < 7 ? items.length : 7;
        for (var i:int = 0; i < maxRows; i++) {
            var room:Object = items[i];
            var row:Sprite  = OnlineUiPrimitives.createPanel(640, 42, 0x1A2232, OnlineUiPrimitives.COLOR_BORDER);
            row.y           = i * 48;

            var codeText:String = String(room.roomCode || '');
            var visText:String  = room.hasPassword ? '[PRIVATE]' : '[PUBLIC]';
            var players:Array   = room.players as Array;
            var hostName:String = (players && players[0] && players[0].displayName)
                ? String(players[0].displayName)
                : 'Host';
            var countStr:String = int(room.playerCount) + '/' + int(room.maxPlayers || 2);

            var info:TextField = OnlineUiPrimitives.createLabel(
                codeText + '   ' + visText + '   Host: ' + hostName + '   (' + countStr + ')',
                13,
                OnlineUiPrimitives.COLOR_TEXT,
                false,
                510
            );
            info.x = 12;
            info.y = 11;
            row.addChild(info);

            var joinBtn:Sprite = OnlineUiPrimitives.createButton('JOIN', 96, 28, createJoinClickHandler(room), OnlineUiPrimitives.COLOR_ACCENT, OnlineUiPrimitives.COLOR_ACCENT);
            joinBtn.x          = 532;
            joinBtn.y          = 7;
            row.addChild(joinBtn);

            _listContainer.addChild(row);
        }
    }

    /** @private */
    private function createJoinClickHandler(room:Object):Function {
        return function ():void {
            var code:String = String(room.roomCode || '');
            if (room.hasPassword) {
                openPasswordModal(code);
            }
            else {
                joinDirectly(code);
            }
        };
    }

    /** @private */
    private function handleCodeJoin():void {
        var code:String = _codeInput.text.replace(/^\s+|\s+$/g, '').toUpperCase();
        if (code.length < 3) {
            _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
            _statusText.text      = 'Enter a valid room code (e.g. BVN12345).';
            return;
        }
        joinDirectly(code);
    }

    /** @private */
    private function joinDirectly(code:String):void {
        _statusText.textColor = OnlineUiPrimitives.COLOR_BLUE;
        _statusText.text      = 'Joining ' + code + '...';

        OnlineClientCtrl.I.joinRoom(
            code,
            null,
            function (room:Object):void {
                closeSelf();
                if (onJoined != null) {
                    onJoined(room);
                }
            },
            function (err:Object):void {
                if (err && err.code == 'INVALID_PASSWORD') {
                    openPasswordModal(code);
                    return;
                }
                _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
                _statusText.text      = err && err.message ? String(err.message) : 'Failed to join room';
            }
        );
    }

    /** @private */
    private function openPasswordModal(code:String):void {
        var modal:PasswordJoinDialog = new PasswordJoinDialog(code);
        modal.onJoined               = function (room:Object):void {
            closeSelf();
            if (onJoined != null) {
                onJoined(room);
            }
        };
        addChild(modal);
    }

    /** @private */
    private function handleClose():void {
        closeSelf();
        if (onClose != null) {
            onClose();
        }
    }

    /** @private */
    private function closeSelf():void {
        if (parent) {
            parent.removeChild(this);
        }
    }
}
}
