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
import net.play5d.game.bvn.win.online.data.GuestSessionVO;

/**
 * Modal dialog for entering or changing the Guest nickname (max 24 chars).
 */
public class GuestNicknameDialog extends Sprite {

    /**
     * Callback invoked after guest creation succeeds. Signature: <code>function(vo:GuestSessionVO):void</code>.
     */
    public var onSuccess:Function;

    /**
     * Callback invoked when user cancels.
     */
    public var onCancel:Function;

    /** @private */
    private var _input:TextField;
    /** @private */
    private var _statusText:TextField;
    /** @private */
    private var _busy:Boolean = false;

    public function GuestNicknameDialog(initialName:String = '') {
        OnlineUiPrimitives.drawBackdrop(this, 0.72);

        var panel:Sprite = OnlineUiPrimitives.createPanel(420, 220);
        panel.x          = int((OnlineUiPrimitives.STAGE_W - 420) / 2);
        panel.y          = int((OnlineUiPrimitives.STAGE_H - 220) / 2);
        addChild(panel);

        var title:TextField = OnlineUiPrimitives.createLabel('GUEST NICKNAME', 18, OnlineUiPrimitives.COLOR_ACCENT, true, 380, TextFormatAlign.CENTER);
        title.x             = 20;
        title.y             = 18;
        panel.addChild(title);

        var hint:TextField = OnlineUiPrimitives.createLabel('Enter a nickname (1-24 characters, Guest Mode):', 12, OnlineUiPrimitives.COLOR_MUTED, false, 380);
        hint.x             = 20;
        hint.y             = 54;
        panel.addChild(hint);

        _input   = OnlineUiPrimitives.createInput(380, 32, 24, false, initialName || 'Player_' + int(100 + Math.random() * 899));
        _input.x = 20;
        _input.y = 82;
        panel.addChild(_input);

        _statusText   = OnlineUiPrimitives.createLabel('', 12, OnlineUiPrimitives.COLOR_ERR, false, 380);
        _statusText.x = 20;
        _statusText.y = 122;
        panel.addChild(_statusText);

        var confirmBtn:Sprite = OnlineUiPrimitives.createButton('CONTINUE', 175, 36, handleSubmit, OnlineUiPrimitives.COLOR_ACCENT, OnlineUiPrimitives.COLOR_ACCENT);
        confirmBtn.x          = 20;
        confirmBtn.y          = 162;
        panel.addChild(confirmBtn);

        var cancelBtn:Sprite = OnlineUiPrimitives.createButton('CANCEL', 175, 36, handleCancel);
        cancelBtn.x          = 225;
        cancelBtn.y          = 162;
        panel.addChild(cancelBtn);
    }

    /** @private */
    private function handleSubmit():void {
        if (_busy) {
            return;
        }

        var name:String = _input.text.replace(/^\s+|\s+$/g, '');
        if (name.length < 1 || name.length > 24) {
            _statusText.text = 'Nickname must be 1 to 24 characters.';
            return;
        }

        _busy                 = true;
        _statusText.textColor = OnlineUiPrimitives.COLOR_BLUE;
        _statusText.text      = 'Connecting...';

        OnlineClientCtrl.I.createGuest(
            name,
            function (vo:GuestSessionVO):void {
                _busy = false;
                closeSelf();
                if (onSuccess != null) {
                    onSuccess(vo);
                }
            },
            function (err:Object):void {
                _busy                 = false;
                _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
                _statusText.text      = err && err.message ? String(err.message) : 'Failed to create guest';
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
