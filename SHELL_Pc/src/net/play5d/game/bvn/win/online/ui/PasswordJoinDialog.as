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
 * Modal dialog prompting for a private room password before joining.
 */
public class PasswordJoinDialog extends Sprite {

    public var onJoined:Function;
    public var onCancel:Function;

    /** @private */
    private var _roomCode:String;
    /** @private */
    private var _passInput:TextField;
    /** @private */
    private var _statusText:TextField;
    /** @private */
    private var _busy:Boolean = false;

    public function PasswordJoinDialog(roomCode:String) {
        _roomCode = roomCode;
        OnlineUiPrimitives.drawBackdrop(this, 0.72);

        var panel:Sprite = OnlineUiPrimitives.createPanel(420, 220);
        panel.x          = int((OnlineUiPrimitives.STAGE_W - 420) / 2);
        panel.y          = int((OnlineUiPrimitives.STAGE_H - 220) / 2);
        addChild(panel);

        var title:TextField = OnlineUiPrimitives.createLabel('JOIN PRIVATE ROOM: ' + roomCode, 16, OnlineUiPrimitives.COLOR_ACCENT, true, 380, TextFormatAlign.CENTER);
        title.x             = 20;
        title.y             = 18;
        panel.addChild(title);

        var label:TextField = OnlineUiPrimitives.createLabel('Enter room password:', 12, OnlineUiPrimitives.COLOR_MUTED, false, 380);
        label.x             = 20;
        label.y             = 56;
        panel.addChild(label);

        _passInput   = OnlineUiPrimitives.createInput(380, 32, 32, true, '');
        _passInput.x = 20;
        _passInput.y = 82;
        panel.addChild(_passInput);

        _statusText   = OnlineUiPrimitives.createLabel('', 12, OnlineUiPrimitives.COLOR_ERR, false, 380);
        _statusText.x = 20;
        _statusText.y = 122;
        panel.addChild(_statusText);

        var joinBtn:Sprite = OnlineUiPrimitives.createButton('JOIN', 175, 36, handleJoin, OnlineUiPrimitives.COLOR_ACCENT, OnlineUiPrimitives.COLOR_ACCENT);
        joinBtn.x          = 20;
        joinBtn.y          = 162;
        panel.addChild(joinBtn);

        var cancelBtn:Sprite = OnlineUiPrimitives.createButton('CANCEL', 175, 36, handleCancel);
        cancelBtn.x          = 225;
        cancelBtn.y          = 162;
        panel.addChild(cancelBtn);
    }

    /** @private */
    private function handleJoin():void {
        if (_busy) {
            return;
        }

        var pwd:String = _passInput.text;
        if (!pwd || pwd.length == 0) {
            _statusText.text = 'Please enter a password.';
            return;
        }

        _busy                 = true;
        _statusText.textColor = OnlineUiPrimitives.COLOR_BLUE;
        _statusText.text      = 'Joining...';

        OnlineClientCtrl.I.joinRoom(
            _roomCode,
            pwd,
            function (room:Object):void {
                _busy = false;
                closeSelf();
                if (onJoined != null) {
                    onJoined(room);
                }
            },
            function (err:Object):void {
                _busy                 = false;
                _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
                _statusText.text      = err && err.message ? String(err.message) : 'Unable to join room';
            }
        );
    }

    /** @private */
    private function handleCancel():void {
        closeSelf();
        if (onCancel != null) {
            onCancel();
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
