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
 * Modal dialog for creating a Public or Private (password-protected) 1v1 room.
 */
public class CreateRoomDialog extends Sprite {

    /**
     * Callback invoked with the created room snapshot.
     */
    public var onCreated:Function;

    /**
     * Callback invoked when closed without creating.
     */
    public var onCancel:Function;

    /** @private */
    private var _visibility:String = 'PUBLIC';
    /** @private */
    private var _visLabel:TextField;
    /** @private */
    private var _passLabel:TextField;
    /** @private */
    private var _passInput:TextField;
    /** @private */
    private var _statusText:TextField;
    /** @private */
    private var _busy:Boolean = false;

    public function CreateRoomDialog() {
        OnlineUiPrimitives.drawBackdrop(this, 0.72);

        var panel:Sprite = OnlineUiPrimitives.createPanel(440, 275);
        panel.x          = int((OnlineUiPrimitives.STAGE_W - 440) / 2);
        panel.y          = int((OnlineUiPrimitives.STAGE_H - 275) / 2);
        addChild(panel);

        var title:TextField = OnlineUiPrimitives.createLabel('CREATE ONLINE ROOM (1v1)', 18, OnlineUiPrimitives.COLOR_ACCENT, true, 400, TextFormatAlign.CENTER);
        title.x             = 20;
        title.y             = 18;
        panel.addChild(title);

        _visLabel   = OnlineUiPrimitives.createLabel('Visibility: PUBLIC', 14, OnlineUiPrimitives.COLOR_TEXT, true, 220);
        _visLabel.x = 20;
        _visLabel.y = 62;
        panel.addChild(_visLabel);

        var toggleBtn:Sprite = OnlineUiPrimitives.createButton('TOGGLE PRIVATE', 160, 30, toggleVisibility);
        toggleBtn.x          = 260;
        toggleBtn.y          = 56;
        panel.addChild(toggleBtn);

        _passLabel         = OnlineUiPrimitives.createLabel('Room Password (4-32 chars):', 12, OnlineUiPrimitives.COLOR_MUTED, false, 400);
        _passLabel.x       = 20;
        _passLabel.y       = 106;
        _passLabel.visible = false;
        panel.addChild(_passLabel);

        _passInput         = OnlineUiPrimitives.createInput(400, 32, 32, true, '');
        _passInput.x       = 20;
        _passInput.y       = 130;
        _passInput.visible = false;
        panel.addChild(_passInput);

        _statusText   = OnlineUiPrimitives.createLabel('', 12, OnlineUiPrimitives.COLOR_ERR, false, 400);
        _statusText.x = 20;
        _statusText.y = 176;
        panel.addChild(_statusText);

        var createBtn:Sprite = OnlineUiPrimitives.createButton('CREATE ROOM', 185, 38, handleCreate, OnlineUiPrimitives.COLOR_ACCENT, OnlineUiPrimitives.COLOR_ACCENT);
        createBtn.x          = 20;
        createBtn.y          = 216;
        panel.addChild(createBtn);

        var cancelBtn:Sprite = OnlineUiPrimitives.createButton('CANCEL', 185, 38, handleCancel);
        cancelBtn.x          = 235;
        cancelBtn.y          = 216;
        panel.addChild(cancelBtn);
    }

    /** @private */
    private function toggleVisibility():void {
        _visibility        = _visibility == 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
        _visLabel.text     = 'Visibility: ' + _visibility;
        var priv:Boolean   = _visibility == 'PRIVATE';
        _passLabel.visible = priv;
        _passInput.visible = priv;
        _statusText.text   = '';
    }

    /** @private */
    private function handleCreate():void {
        if (_busy) {
            return;
        }

        var pwd:String = _visibility == 'PRIVATE' ? _passInput.text : null;
        if (_visibility == 'PRIVATE' && (!pwd || pwd.length < 4)) {
            _statusText.text = 'Private room password must be at least 4 characters.';
            return;
        }

        _busy                 = true;
        _statusText.textColor = OnlineUiPrimitives.COLOR_BLUE;
        _statusText.text      = 'Creating room...';

        OnlineClientCtrl.I.createRoom(
            _visibility,
            pwd,
            function (room:Object):void {
                _busy = false;
                closeSelf();
                if (onCreated != null) {
                    onCreated(room);
                }
            },
            function (err:Object):void {
                _busy                 = false;
                _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
                _statusText.text      = err && err.message ? String(err.message) : 'Failed to create room';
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
