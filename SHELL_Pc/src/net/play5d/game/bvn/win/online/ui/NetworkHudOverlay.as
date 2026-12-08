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
import flash.display.Stage;
import flash.text.TextField;
import flash.text.TextFormatAlign;

import net.play5d.game.bvn.win.online.data.NetworkHealthVO;

/**
 * Compact floating HUD displaying separated Network Health (RTT, Jitter, Loss)
 * and local Client FPS, plus reconnect/opponent warning banners.
 */
public class NetworkHudOverlay extends Sprite {

    /** @private */
    private static var _i:NetworkHudOverlay;

    /**
     * Singleton HUD overlay mounted on top of the game stage during online sessions.
     */
    public static function get I():NetworkHudOverlay {
        _i ||= new NetworkHudOverlay();

        return _i;
    }

    /** @private */
    private var _netText:TextField;
    /** @private */
    private var _fpsText:TextField;
    /** @private */
    private var _warnPanel:Sprite;
    /** @private */
    private var _warnText:TextField;
    /** @private */
    private var _built:Boolean = false;

    /**
     * Attaches the HUD overlay to the given stage.
     */
    public function attach(stage:Stage):void {
        if (!stage) {
            return;
        }
        ensureBuilt();
        if (parent != stage) {
            stage.addChild(this);
        }
        visible = true;
    }

    /**
     * Removes the HUD overlay from the display list.
     */
    public function detach():void {
        if (parent) {
            parent.removeChild(this);
        }
    }

    /**
     * Refreshes displayed metrics from <code>NetworkHealthVO</code>.
     */
    public function update(health:NetworkHealthVO):void {
        ensureBuilt();
        if (!health) {
            return;
        }

        var lossPct:int  = Math.round(health.packetLossRate * 100);
        var stateStr:String = health.connected
            ? (health.rttMs + 'ms | J:' + health.jitterMs + 'ms | L:' + lossPct + '%')
            : (health.reconnecting ? 'RECONNECTING...' : 'OFFLINE');

        var color:uint = OnlineUiPrimitives.COLOR_OK;
        if (!health.connected || health.rttMs >= 200 || lossPct >= 5) {
            color = OnlineUiPrimitives.COLOR_ERR;
        }
        else if (health.rttMs >= 100 || health.jitterMs >= 30 || lossPct >= 2) {
            color = OnlineUiPrimitives.COLOR_WARN;
        }

        _netText.text      = 'NET ' + stateStr;
        _netText.textColor = color;
        _fpsText.text      = 'FPS ' + health.clientFps;

        if (health.warningMessage) {
            _warnText.text     = health.warningMessage;
            _warnPanel.visible = true;
        }
        else {
            _warnPanel.visible = false;
        }
    }

    /** @private */
    private function ensureBuilt():void {
        if (_built) {
            return;
        }
        _built        = true;
        mouseEnabled  = false;
        mouseChildren = false;

        var box:Sprite = OnlineUiPrimitives.createPanel(260, 44, 0x0B0E14, OnlineUiPrimitives.COLOR_BORDER);
        box.alpha      = 0.84;
        box.x          = OnlineUiPrimitives.STAGE_W - 270;
        box.y          = 8;
        addChild(box);

        _netText   = OnlineUiPrimitives.createLabel('NET --', 12, OnlineUiPrimitives.COLOR_OK, true, 246);
        _netText.x = 8;
        _netText.y = 4;
        box.addChild(_netText);

        _fpsText   = OnlineUiPrimitives.createLabel('FPS 30', 11, OnlineUiPrimitives.COLOR_MUTED, false, 246);
        _fpsText.x = 8;
        _fpsText.y = 22;
        box.addChild(_fpsText);

        _warnPanel         = OnlineUiPrimitives.createPanel(360, 32, 0x3F1D1D, OnlineUiPrimitives.COLOR_ERR);
        _warnPanel.x       = int((OnlineUiPrimitives.STAGE_W - 360) / 2);
        _warnPanel.y       = 10;
        _warnPanel.visible = false;
        addChild(_warnPanel);

        _warnText   = OnlineUiPrimitives.createLabel('', 12, 0xFECACA, true, 344, TextFormatAlign.CENTER);
        _warnText.x = 8;
        _warnText.y = 6;
        _warnPanel.addChild(_warnText);
    }
}
}
