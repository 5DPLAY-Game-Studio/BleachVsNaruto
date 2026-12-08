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
 * Modal displaying the guest player's recent Online 1v1 match history.
 */
public class MatchHistoryDialog extends Sprite {

    public var onClose:Function;

    /** @private */
    private var _rows:Sprite;
    /** @private */
    private var _statusText:TextField;

    public function MatchHistoryDialog() {
        OnlineUiPrimitives.drawBackdrop(this, 0.78);

        var panel:Sprite = OnlineUiPrimitives.createPanel(660, 460);
        panel.x          = int((OnlineUiPrimitives.STAGE_W - 660) / 2);
        panel.y          = int((OnlineUiPrimitives.STAGE_H - 460) / 2);
        addChild(panel);

        var title:TextField = OnlineUiPrimitives.createLabel('ONLINE MATCH HISTORY', 18, OnlineUiPrimitives.COLOR_ACCENT, true, 620, TextFormatAlign.CENTER);
        title.x             = 20;
        title.y             = 16;
        panel.addChild(title);

        _rows   = new Sprite();
        _rows.x = 20;
        _rows.y = 58;
        panel.addChild(_rows);

        _statusText   = OnlineUiPrimitives.createLabel('Loading match history...', 12, OnlineUiPrimitives.COLOR_BLUE, false, 500);
        _statusText.x = 20;
        _statusText.y = 420;
        panel.addChild(_statusText);

        var closeBtn:Sprite = OnlineUiPrimitives.createButton('CLOSE', 110, 32, handleClose);
        closeBtn.x          = 530;
        closeBtn.y          = 412;
        panel.addChild(closeBtn);

        loadHistory();
    }

    /** @private */
    private function loadHistory():void {
        OnlineClientCtrl.I.getMatchHistory(
            function (res:Object):void {
                var items:Array = (res && res.items) ? (res.items as Array) : [];
                renderItems(items);
                _statusText.textColor = OnlineUiPrimitives.COLOR_MUTED;
                _statusText.text      = 'Showing ' + items.length + ' recent match(es).';
            },
            function (err:Object):void {
                _statusText.textColor = OnlineUiPrimitives.COLOR_ERR;
                _statusText.text      = err && err.message ? String(err.message) : 'Failed to load history';
            }
        );
    }

    /** @private */
    private function renderItems(items:Array):void {
        while (_rows.numChildren > 0) {
            _rows.removeChildAt(0);
        }

        if (items.length == 0) {
            var empty:TextField = OnlineUiPrimitives.createLabel('No online matches played yet.', 14, OnlineUiPrimitives.COLOR_MUTED, false, 620, TextFormatAlign.CENTER);
            empty.y             = 120;
            _rows.addChild(empty);
            return;
        }

        var maxRows:int   = items.length < 8 ? items.length : 8;
        var myId:String   = OnlineClientCtrl.I.guestSession ? OnlineClientCtrl.I.guestSession.guestId : '';

        for (var i:int = 0; i < maxRows; i++) {
            var m:Object      = items[i];
            var row:Sprite    = OnlineUiPrimitives.createPanel(620, 38, 0x1A2232, OnlineUiPrimitives.COLOR_BORDER);
            row.y             = i * 43;
            var players:Array = m.players as Array;

            var summary:String = String(m.roomCode || '') + '  |  ' + String(m.status || '');
            if (players && players.length >= 2) {
                summary += '  |  ' + players[0].displayName + ' (' + players[0].characterId + ') vs ' +
                           players[1].displayName + ' (' + players[1].characterId + ')';
            }

            var color:uint = OnlineUiPrimitives.COLOR_TEXT;
            if (m.status == 'DISPUTED') {
                color = OnlineUiPrimitives.COLOR_WARN;
            }
            else if (m.winnerId && m.winnerId == myId) {
                color = OnlineUiPrimitives.COLOR_OK;
            }
            else if (m.winnerId) {
                color = OnlineUiPrimitives.COLOR_ERR;
            }

            var tf:TextField = OnlineUiPrimitives.createLabel(summary, 12, color, false, 596);
            tf.x             = 12;
            tf.y             = 10;
            row.addChild(tf);
            _rows.addChild(row);
        }
    }

    /** @private */
    private function handleClose():void {
        if (parent) {
            parent.removeChild(this);
        }
        if (onClose != null) {
            onClose();
        }
    }
}
}
