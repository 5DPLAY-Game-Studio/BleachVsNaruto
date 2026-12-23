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

package net.play5d.game.bvn.ctrler.lan {
import flash.utils.ByteArray;

import net.play5d.game.bvn.MainGame;
import net.play5d.game.bvn.ctrler.game_ctrls.GameCtrl;
import net.play5d.game.bvn.data.lan.LanMsgType;
import net.play5d.game.bvn.data.vos.GameRunDataVO;
import net.play5d.game.bvn.interfaces.lan.ILanServerLockLink;
import net.play5d.game.bvn.interfaces.lan.ILanSocketInput;
import net.play5d.game.bvn.stage.GameStage;
import net.play5d.game.bvn.ctrler.lan.LANUtils;
import net.play5d.kyo.stage.IStage;

/**
 * 锁帧算法（服务端）。
 *
 * <p>等待间隔与同步间隔使用 <code>LANUtils.LOCK_KEYFRAME</code> / <code>SYNC_GAP</code>。</p>
 *
 * @see LockFrameClientLogic
 * @see net.play5d.game.bvn.interfaces.lan.ILanServerLockLink
 * @see net.play5d.game.bvn.interfaces.lan.ILanSocketInput
 */
public class LockFrameServerLogic {
    /**
     * 是否参与渲染推进。
     * @default true
     */
    public var enabled:Boolean = true;

    /** @private 客户端已执行的帧数。-1 表示仍在等准备包。 */
    private var _clientFrame:int = -1;
    /** @private 已发出的输入区间右边界，客户端可以先于服务端执行完该区间。 */
    private var _sentThrough:int;
    /** @private 下一帧的编号。 */
    private var _renderFrame:int;
    /** @private */
    private var _clientK:int;
    /** @private 两次关键帧之间收到的短按，不保留已松开的方向。 */
    private var _presses:int;
    /** @private */
    private var _retryFrame:int;
    /** @private 本回合是否使用带历史的输入包。 */
    private var _withHistory:Boolean;
    /** @private 保存已提交的关键帧，等待时只重发，不再采样。 */
    private var _lastUpdate:ByteArray;
    /** @private */
    private var _lastServerK:int;
    /** @private */
    private var _lastClientK:int;
    /** @private */
    private var _link:ILanServerLockLink;
    /** @private */
    private var _inputP1:ILanSocketInput;
    /** @private */
    private var _inputP2:ILanSocketInput;

    /**
     * 注入会话与输入通道。
     * @param link 服务端会话。
     * @param inputP1 服务端本机 P1 输入。
     * @param inputP2 客户端侧 P2 输入回放通道。
     */
    public function init(link:ILanServerLockLink, inputP1:ILanSocketInput, inputP2:ILanSocketInput):void {
        _link    = link;
        _inputP1 = inputP1;
        _inputP2 = inputP2;
        reset();
    }

    /**
     * 重置帧与缓存。
     */
    public function reset():void {
        _lastServerK = 0;
        _lastClientK = 0;
        _clientFrame = -1;
        _renderFrame = 0;
        _sentThrough = 0;
        _clientK     = 0;
        _presses     = 0;
        _retryFrame  = 0;
        _withHistory = false;
        _lastUpdate  = null;
    }

    /**
     * 释放引用。
     */
    public function dispose():void {
        _lastUpdate = null;
        _link       = null;
        _inputP1    = null;
        _inputP2    = null;
    }

    /**
     * 每帧推进；等待客户端时返回 <code>false</code>。
     * @return 是否允许本帧游戏逻辑推进。
     */
    public function render():Boolean {
        if (!enabled) {
            return true;
        }
        if (_clientFrame < 0) {
            return false;
        }

        if (_renderFrame > _clientFrame + LANUtils.LOCK_KEYFRAME) {
            if (_retryFrame == 0 && _lastUpdate) {
                _link.sendUDP(_lastUpdate);
            }
            _retryFrame = (_retryFrame + 1) % LANUtils.LOCK_KEYFRAME;

            return false;
        }

        _retryFrame = 0;
        _inputP1.renderInput();
        if (_renderFrame % LANUtils.LOCK_KEYFRAME == 0) {
            if (_renderFrame > 0 && _renderFrame % LANUtils.SYNC_GAP == 0) {
                var sync:ByteArray = getSyncUpdate();
                if (sync) {
                    _link.sendUDP(sync);
                }
            }
            sendUpdate();
        }

        // 同一组输入覆盖 [frame, frame + LOCK_KEYFRAME)，两端均先应用再计数。
        _inputP1.setSocketData(_lastServerK);
        _inputP2.setSocketData(_lastClientK);
        _renderFrame++;

        return true;
    }

    /**
     * 处理客户端输入包。
     * @param kb 载荷。
     * @return 已识别时为 <code>true</code>。
     */
    public function receiveInput(kb:ByteArray):Boolean {
        if (!enabled || !kb || (kb.length != 5 && kb.length != 8)) {
            return false;
        }

        kb.position = 0;
        if (kb.readByte() != LanMsgType.INPUT_SEND) {
            return false;
        }

        var frame:int       = LockFrameInputCache.expandFrame(kb.readUnsignedShort(), _renderFrame);
        var keys:int        = kb.readUnsignedShort();
        var history:Boolean = kb.length == 8;
        if (frame < 0 || frame > _sentThrough || keys > 1023) {
            return false;
        }

        // 旧版只有前 5 字节。扩展包附加回合号和上一次采样，保持原包头不变。
        var previous:int = 0;
        if (history) {
            if (kb.readUnsignedByte() != GameCtrl.I.gameRunData.round) {
                return false;
            }
            previous = kb.readUnsignedShort();
            if (previous > 1023) {
                return false;
            }
        }
        if (_clientFrame >= 0 && history != _withHistory) {
            return false;
        }
        if (frame <= _clientFrame) {
            return true;
        }

        if (history && frame - _clientFrame > 2) {
            _presses |= previous & 63;
        }
        _presses |= keys & 63;

        _clientFrame = frame;
        _clientK     = keys;
        _withHistory = history;

        return true;
    }

    /** @private */
    private function sendUpdate():void {
        var serverK:int      = _inputP1.getSocketData();
        var clientK:int      = _clientK | _presses;
        var update:ByteArray = new ByteArray();
        update.writeByte(LanMsgType.INPUT_UPDATE);
        update.writeShort(_renderFrame);
        update.writeShort(serverK);
        update.writeShort(clientK);

        // 服务端最多领先一个关键帧间隔，当前包和前一组足以覆盖全部未确认输入。
        if (_withHistory) {
            update.writeByte(GameCtrl.I.gameRunData.round);
            if (_lastUpdate) {
                update.writeShort(_lastServerK);
                update.writeShort(_lastClientK);
            }
        }

        _inputP1.resetInput();
        _presses     = 0;
        _lastServerK = serverK;
        _lastClientK = clientK;
        _lastUpdate  = update;
        _sentThrough = _renderFrame + LANUtils.LOCK_KEYFRAME;
        _link.sendUDP(update);
    }

    /** @private */
    private function getSyncUpdate():ByteArray {
        var curStg:IStage = MainGame.stageCtrl.currentStage;
        if (!(curStg is GameStage) || !GameCtrl.I.actionEnable) {
            return null;
        }

        var runData:GameRunDataVO = GameCtrl.I.gameRunData;

        return LanInputSyncCodec.encode(
                _renderFrame, runData.round, runData.gameTime,
                runData.p1FighterGroup.currentFighter,
                runData.p2FighterGroup.currentFighter
        );
    }
}
}
