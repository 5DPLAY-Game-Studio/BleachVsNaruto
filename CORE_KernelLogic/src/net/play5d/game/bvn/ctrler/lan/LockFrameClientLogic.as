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
import flash.utils.getTimer;

import net.play5d.game.bvn.ctrler.game_ctrls.GameCtrl;
import net.play5d.game.bvn.data.lan.LanMsgType;
import net.play5d.game.bvn.interfaces.lan.ILanClientLockLink;
import net.play5d.game.bvn.interfaces.lan.ILanSocketInput;
import net.play5d.game.bvn.ctrler.lan.LANUtils;
import net.play5d.game.bvn.utils.GameLogger;

/**
 * 锁帧算法（客户端）。
 *
 * <p>通过 <code>init</code> 注入会话与双方 <code>ILanSocketInput</code>。</p>
 *
 * @see LockFrameServerLogic
 * @see net.play5d.game.bvn.interfaces.lan.ILanClientLockLink
 * @see net.play5d.game.bvn.interfaces.lan.ILanSocketInput
 */
public class LockFrameClientLogic {
    /**
     * 是否参与渲染推进。
     * @default true
     */
    public var enabled:Boolean = true;

    /** @private */
    private var _updateCache:Object = {};
    /** @private 下一帧的编号。 */
    private var _clientFrame:int;
    /** @private 已收到的输入区间的右边界，不包含该帧。 */
    private var _serverNextFrame:int;
    /** @private */
    private var _lastSendK:int;
    /** @private */
    private var _delayTimer:int;
    /** @private */
    private var _retryFrame:int;
    /** @private */
    private var _lastInput:ByteArray;
    /** @private */
    private var _withHistory:Boolean;
    /** @private 快照描述执行该帧输入前的状态。 */
    private var _pendingSync:LanInputSyncSnapshot;
    /** @private */
    private var _link:ILanClientLockLink;
    /** @private 本机视角下的 P1（服务端侧）输入 */
    private var _inputP1:ILanSocketInput;
    /** @private 本机采集的 P2 输入 */
    private var _inputP2:ILanSocketInput;

    /**
     * 注入会话与输入通道。
     * @param link 客户端会话。
     * @param inputP1 P1 Socket 输入。
     * @param inputP2 P2 Socket 输入。
     */
    public function init(link:ILanClientLockLink, inputP1:ILanSocketInput, inputP2:ILanSocketInput):void {
        _link    = link;
        _inputP1 = inputP1;
        _inputP2 = inputP2;
        reset();
    }

    /**
     * 重置帧与缓存。
     */
    public function reset():void {
        _updateCache     = {};
        _clientFrame     = 0;
        _serverNextFrame = 0;
        _lastSendK       = 0;
        _delayTimer      = getTimer();
        _retryFrame      = 0;
        _lastInput       = null;
        _withHistory     = false;
        _pendingSync     = null;
    }

    /**
     * 释放缓存引用。
     */
    public function dispose():void {
        _pendingSync = null;
        _lastInput   = null;
        _updateCache = {};
        _link        = null;
        _inputP1     = null;
        _inputP2     = null;
    }

    /**
     * 处理服务端输入更新包。
     * @param msgArr 载荷。
     * @return 已识别时为 <code>true</code>。
     */
    public function receiveUpdate(msgArr:ByteArray):Boolean {
        // 旧包 7 字节；扩展包追加回合号，非首组再附上前一组双方输入。
        if (!enabled || !msgArr || (msgArr.length != 7 && msgArr.length != 8 && msgArr.length != 12)) {
            return false;
        }

        msgArr.position = 0;
        if (msgArr.readByte() != LanMsgType.INPUT_UPDATE) {
            return false;
        }

        var frame:int       = LockFrameInputCache.expandFrame(msgArr.readUnsignedShort(), _clientFrame);
        var serverK:int     = msgArr.readUnsignedShort();
        var clientK:int     = msgArr.readUnsignedShort();
        var gap:int         = LANUtils.LOCK_KEYFRAME;
        var history:Boolean = msgArr.length != 7;
        // 旧服务端等待时可能从关键帧之后的第 1 帧重新发包。
        if (frame < 0 || serverK > 1023 || clientK > 1023 || frame > _clientFrame + gap + 1) {
            return false;
        }
        if (_serverNextFrame > 0 && history != _withHistory) {
            return false;
        }
        if (history) {
            if (msgArr.readUnsignedByte() != GameCtrl.I.gameRunData.round || frame % gap != 0) {
                return false;
            }
            if (msgArr.length != (frame == 0 ? 8 : 12)) {
                return false;
            }
        }

        if (frame + gap <= _serverNextFrame) {
            return true;
        }

        if (msgArr.length == 12) {
            var prevServerK:int = msgArr.readUnsignedShort();
            var prevClientK:int = msgArr.readUnsignedShort();
            if (prevServerK > 1023 || prevClientK > 1023 || frame - gap > _serverNextFrame) {
                return false;
            }
            if (frame > _serverNextFrame) {
                LockFrameInputCache.fill(_updateCache, frame - gap, frame, prevServerK, prevClientK);
            }
        }

        _withHistory     = history;
        _serverNextFrame = frame + gap;
        LockFrameInputCache.fill(_updateCache, frame, _serverNextFrame, serverK, clientK);

        var now:int = getTimer();
        _link.updateDelay(now - _delayTimer);
        _delayTimer = now;

        return true;
    }

    /**
     * 处理服务端状态同步包。
     * @param msgArr 载荷。
     * @return 已识别时为 <code>true</code>。
     */
    public function receiveSyncUpdate(msgArr:ByteArray):Boolean {
        var snap:LanInputSyncSnapshot = LanInputSyncCodec.decode(msgArr);
        if (!snap) {
            return false;
        }

        if (!enabled || snap.round != GameCtrl.I.gameRunData.round) {
            return true;
        }

        snap.frame = LockFrameInputCache.expandFrame(snap.frame, _clientFrame);
        if (snap.frame < _clientFrame || snap.frame > _clientFrame + LANUtils.LOCK_KEYFRAME) {
            return true;
        }

        // UDP 快照可能比同帧输入先到。等待客户端追到该帧，不清空尚未消费的输入。
        _pendingSync = snap;

        return true;
    }

    /** @private */
    private function applySync():void {
        var snap:LanInputSyncSnapshot = _pendingSync;
        _pendingSync                 = null;

        try {
            GameCtrl.I.gameRunData.gameTime = snap.gameTime;
            LanInputSyncCodec.applyToFighters(
                    snap,
                    GameCtrl.I.gameRunData.p1FighterGroup.currentFighter,
                    GameCtrl.I.gameRunData.p2FighterGroup.currentFighter
            );
            _link.resetSyncError();
        }
        catch (e:Error) {
            GameLogger.error('net', String(e));
            _link.syncError(true);
        }
    }

    /**
     * 每帧推进；未就绪时返回 <code>false</code> 以停顿渲染。
     * @return 是否允许本帧游戏逻辑推进。
     */
    public function render():Boolean {
        if (!enabled) {
            return true;
        }

        if (_clientFrame >= _serverNextFrame) {
            if (_retryFrame == 0) {
                if (!_lastInput) {
                    sendCtrl(0);
                }
                else {
                    _link.sendUDP(_lastInput);
                }
            }
            _retryFrame = (_retryFrame + 1) % LANUtils.LOCK_KEYFRAME;

            return false;
        }

        _retryFrame = 0;
        if (_pendingSync && _pendingSync.frame == _clientFrame) {
            applySync();
        }
        LockFrameInputCache.apply(_updateCache, _clientFrame, _inputP1, _inputP2);
        _clientFrame++;
        _inputP2.renderInput();
        if (_clientFrame % 2 == 0) {
            sendCtrl(_inputP2.getSocketData());
            _inputP2.resetInput();
        }

        return true;
    }

    /** @private 每两帧发送一次进度。即使按键未变，服务端也需要确认帧号。 */
    private function sendCtrl(keys:int):void {
        var input:ByteArray = new ByteArray();
        input.writeByte(LanMsgType.INPUT_SEND);
        input.writeShort(_clientFrame);
        input.writeShort(keys);

        // 准备包声明支持输入历史。收到旧版 7 字节更新后，继续使用旧格式。
        if (!_serverNextFrame || _withHistory) {
            input.writeByte(GameCtrl.I.gameRunData.round);
            input.writeShort(_lastSendK);
        }
        _lastSendK = keys;
        _lastInput = input;
        _link.sendUDP(input);
    }
}
}
