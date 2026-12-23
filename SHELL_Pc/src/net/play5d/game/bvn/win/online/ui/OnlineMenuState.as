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
import flash.display.DisplayObject;
import flash.display.Sprite;
import flash.text.TextField;
import flash.text.TextFormatAlign;

import net.play5d.game.bvn.MainGame;
import net.play5d.game.bvn.win.online.OnlineConfig;
import net.play5d.game.bvn.win.online.battle.OnlineClientCtrl;
import net.play5d.game.bvn.win.online.data.GuestSessionVO;
import net.play5d.kyo.stage.IStage;

/**
 * Entry screen for Bleach vs Naruto Online 1v1 mode.
 */
public class OnlineMenuState implements IStage {

    /** @private */
    private var _ui:Sprite;
    /** @private */
    private var _guestText:TextField;
    /** @private */
    private var _serverText:TextField;
    /** @private */
    private var _statusText:TextField;

    public function get display():DisplayObject {
        return _ui;
    }

    public function build():void {
        OnlineClientCtrl.I.initialize();

        _ui = new Sprite();
        OnlineUiPrimitives.drawBackdrop(_ui, 1);

        var title:TextField = OnlineUiPrimitives.createLabel('BLEACH VS NARUTO — ONLINE 1v1', 24, OnlineUiPrimitives.COLOR_ACCENT, true, 760, TextFormatAlign.CENTER);
        title.x             = 20;
        title.y             = 34;
        _ui.addChild(title);

        _serverText   = OnlineUiPrimitives.createLabel('Server: ' + OnlineConfig.apiBaseUrl, 12, OnlineUiPrimitives.COLOR_MUTED, false, 760, TextFormatAlign.CENTER);
        _serverText.x = 20;
        _serverText.y = 70;
        _ui.addChild(_serverText);

        var infoPanel:Sprite = OnlineUiPrimitives.createPanel(520, 48);
        infoPanel.x          = 140;
        infoPanel.y          = 106;
        _ui.addChild(infoPanel);

        _guestText   = OnlineUiPrimitives.createLabel('Guest: Checking session...', 14, OnlineUiPrimitives.COLOR_BLUE, true, 496, TextFormatAlign.CENTER);
        _guestText.x = 12;
        _guestText.y = 13;
        infoPanel.addChild(_guestText);

        var btnW:int  = 340;
        var btnH:int  = 44;
        var btnX:int  = int((OnlineUiPrimitives.STAGE_W - btnW) / 2);
        var startY:int = 186;
        var gap:int   = 56;

        var browseBtn:Sprite = OnlineUiPrimitives.createButton('BROWSE / JOIN ROOM', btnW, btnH, handleOpenBrowser, OnlineUiPrimitives.COLOR_ACCENT, OnlineUiPrimitives.COLOR_ACCENT);
        browseBtn.x          = btnX;
        browseBtn.y          = startY;
        _ui.addChild(browseBtn);

        var createBtn:Sprite = OnlineUiPrimitives.createButton('CREATE ROOM (PUBLIC / PRIVATE)', btnW, btnH, handleOpenCreate);
        createBtn.x          = btnX;
        createBtn.y          = startY + gap;
        _ui.addChild(createBtn);

        var historyBtn:Sprite = OnlineUiPrimitives.createButton('MATCH HISTORY', btnW, btnH, handleOpenHistory);
        historyBtn.x          = btnX;
        historyBtn.y          = startY + gap * 2;
        _ui.addChild(historyBtn);

        var nickBtn:Sprite = OnlineUiPrimitives.createButton('CHANGE GUEST NICKNAME', btnW, btnH, handleOpenNickname);
        nickBtn.x          = btnX;
        nickBtn.y          = startY + gap * 3;
        _ui.addChild(nickBtn);

        var backBtn:Sprite = OnlineUiPrimitives.createButton('BACK TO MAIN MENU', btnW, btnH, handleBackToMenu, 0x2B1E1E, OnlineUiPrimitives.COLOR_BORDER);
        backBtn.x          = btnX;
        backBtn.y          = startY + gap * 4;
        _ui.addChild(backBtn);

        _statusText   = OnlineUiPrimitives.createLabel('Offline modes remain 100% untouched.', 12, OnlineUiPrimitives.COLOR_MUTED, false, 760, TextFormatAlign.CENTER);
        _statusText.x = 20;
        _statusText.y = 540;
        _ui.addChild(_statusText);

        ensureGuestIdentity();
    }

    public function afterBuild():void {
    }

    public function destroy(back:Function = null):void {
        if (back != null) {
            back();
        }
    }

    /** @private */
    private function ensureGuestIdentity():void {
        OnlineClientCtrl.I.verifySavedGuest(
            function (vo:GuestSessionVO):void {
                refreshGuestBanner(vo);
            },
            function (_err:Object):void {
                _guestText.textColor = OnlineUiPrimitives.COLOR_WARN;
                _guestText.text      = 'Guest: Not signed in yet';
                handleOpenNickname();
            }
        );
    }

    /** @private */
    private function refreshGuestBanner(vo:GuestSessionVO):void {
        if (vo && vo.isValid()) {
            _guestText.textColor = OnlineUiPrimitives.COLOR_OK;
            _guestText.text      = 'Guest: ' + vo.displayName + '  (Online Ready)';
        }
    }

    /** @private */
    private function handleOpenNickname():void {
        var initial:String          = OnlineClientCtrl.I.guestSession ? OnlineClientCtrl.I.guestSession.displayName : '';
        var dlg:GuestNicknameDialog = new GuestNicknameDialog(initial);
        dlg.onSuccess               = function (vo:GuestSessionVO):void {
            refreshGuestBanner(vo);
        };
        _ui.addChild(dlg);
    }

    /** @private */
    private function handleOpenBrowser():void {
        if (!requireGuestOrPrompt()) {
            return;
        }
        var dlg:RoomBrowserDialog = new RoomBrowserDialog();
        dlg.onJoined              = function (_room:Object):void {
            MainGame.stageCtrl.goStage(new OnlineLobbyState());
        };
        _ui.addChild(dlg);
    }

    /** @private */
    private function handleOpenCreate():void {
        if (!requireGuestOrPrompt()) {
            return;
        }
        var dlg:CreateRoomDialog = new CreateRoomDialog();
        dlg.onCreated            = function (_room:Object):void {
            MainGame.stageCtrl.goStage(new OnlineLobbyState());
        };
        _ui.addChild(dlg);
    }

    /** @private */
    private function handleOpenHistory():void {
        if (!requireGuestOrPrompt()) {
            return;
        }
        var dlg:MatchHistoryDialog = new MatchHistoryDialog();
        _ui.addChild(dlg);
    }

    /** @private */
    private function handleBackToMenu():void {
        NetworkHudOverlay.I.detach();
        OnlineClientCtrl.I.disconnectSocket();
        MainGame.I.goMenu();
    }

    /** @private */
    private function requireGuestOrPrompt():Boolean {
        if (OnlineClientCtrl.I.guestSession && OnlineClientCtrl.I.guestSession.isValid()) {
            return true;
        }
        handleOpenNickname();

        return false;
    }
}
}
