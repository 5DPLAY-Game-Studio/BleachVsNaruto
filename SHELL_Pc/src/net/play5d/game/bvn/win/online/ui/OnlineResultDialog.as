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
 * Post-match authoritative result modal shown when the server emits <code>battle:result</code>.
 */
public class OnlineResultDialog extends Sprite {

    public var onReturnMenu:Function;

    public function OnlineResultDialog(resultPayload:Object) {
        OnlineUiPrimitives.drawBackdrop(this, 0.8);

        var panel:Sprite = OnlineUiPrimitives.createPanel(460, 260);
        panel.x          = int((OnlineUiPrimitives.STAGE_W - 460) / 2);
        panel.y          = int((OnlineUiPrimitives.STAGE_H - 260) / 2);
        addChild(panel);

        var myId:String    = OnlineClientCtrl.I.guestSession ? OnlineClientCtrl.I.guestSession.guestId : '';
        var outcome:String = resultPayload ? String(resultPayload.outcome || 'FINISHED') : 'FINISHED';
        var winnerId:String = resultPayload ? (resultPayload.winnerGuestId as String) : null;

        var headline:String = 'MATCH COMPLETE';
        var color:uint      = OnlineUiPrimitives.COLOR_TEXT;
        var detail:String   = 'Result verified and recorded by the Online Server.';

        if (outcome == 'DISPUTED') {
            headline = 'MATCH DISPUTED';
            color    = OnlineUiPrimitives.COLOR_WARN;
            detail   = resultPayload && resultPayload.disputeReason
                ? String(resultPayload.disputeReason)
                : 'State mismatch detected between players. Match voided.';
        }
        else if (outcome == 'FORFEIT') {
            if (winnerId == myId) {
                headline = 'VICTORY (FORFEIT)';
                color    = OnlineUiPrimitives.COLOR_OK;
                detail   = 'Opponent disconnected past the reconnect grace period.';
            }
            else {
                headline = 'DEFEAT (FORFEIT)';
                color    = OnlineUiPrimitives.COLOR_ERR;
                detail   = 'Match forfeited due to disconnect timeout.';
            }
        }
        else if (!winnerId) {
            headline = 'DRAW';
            color    = OnlineUiPrimitives.COLOR_BLUE;
        }
        else if (winnerId == myId) {
            headline = 'VICTORY';
            color    = OnlineUiPrimitives.COLOR_OK;
        }
        else {
            headline = 'DEFEAT';
            color    = OnlineUiPrimitives.COLOR_ERR;
        }

        var title:TextField = OnlineUiPrimitives.createLabel(headline, 24, color, true, 420, TextFormatAlign.CENTER);
        title.x             = 20;
        title.y             = 32;
        panel.addChild(title);

        var sub:TextField = OnlineUiPrimitives.createLabel(detail, 13, OnlineUiPrimitives.COLOR_MUTED, false, 420, TextFormatAlign.CENTER);
        sub.wordWrap      = true;
        sub.multiline     = true;
        sub.height        = 64;
        sub.x             = 20;
        sub.y             = 96;
        panel.addChild(sub);

        var backBtn:Sprite = OnlineUiPrimitives.createButton('RETURN TO ONLINE MENU', 260, 40, handleReturn, OnlineUiPrimitives.COLOR_ACCENT, OnlineUiPrimitives.COLOR_ACCENT);
        backBtn.x          = 100;
        backBtn.y          = 188;
        panel.addChild(backBtn);
    }

    /** @private */
    private function handleReturn():void {
        if (parent) {
            parent.removeChild(this);
        }
        if (onReturnMenu != null) {
            onReturnMenu();
        }
    }
}
}
