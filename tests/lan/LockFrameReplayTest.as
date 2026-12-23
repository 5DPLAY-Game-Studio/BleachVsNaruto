package {
import flash.utils.ByteArray;

import net.play5d.game.bvn.ctrler.lan.LANUtils;
import net.play5d.game.bvn.ctrler.lan.LockFrameClientLogic;
import net.play5d.game.bvn.ctrler.lan.LockFrameServerLogic;

/**
 * 局域网锁帧回归测试。使用内存链路，不创建 Socket，也不推进游戏场景。
 */
public class LockFrameReplayTest {
    /**
     * 在独立测试入口调用。失败时抛出包含帧号的异常。
     *
     * @throws Error 重传内容改变、双方输入不一致或无法继续推进。
     */
    public static function run():void {
        var server:LockFrameServerLogic = new LockFrameServerLogic();
        var client:LockFrameClientLogic = new LockFrameClientLogic();
        var toClient:ReplayLink         = new ReplayLink();
        var toServer:ReplayLink         = new ReplayLink();
        var p1:ReplayInput              = new ReplayInput();
        var p2:ReplayInput              = new ReplayInput();
        var remote1:ReplayInput         = new ReplayInput();
        var remote2:ReplayInput         = new ReplayInput();
        var gap:int                     = LANUtils.LOCK_KEYFRAME;
        var expected:Vector.<int>       = new Vector.<int>();

        server.init(toClient, p1, remote2);
        client.init(toServer, remote1, p2);
        client.render();
        server.receiveInput(toServer.packets.shift());

        // 连续丢失两次更新。客户端尚未确认任何帧，服务端最多执行 gap + 1 帧。
        var i:int;
        for (i = 0; i <= gap; i++) {
            p1.keys = i == 0 ? 32 : 64;
            if (!server.render()) {
                throw new Error('服务端过早等待，帧 ' + i);
            }
            expected.push(p1.applied);
        }
        var first:ByteArray  = toClient.packets.shift();
        var second:ByteArray = toClient.packets.shift();
        p1.keys              = 128;
        if (server.render()) {
            throw new Error('服务端越过未确认窗口');
        }

        var retry:ByteArray = toClient.packets.shift();
        if (!retry || retry.length != second.length) {
            throw new Error('未收到原长度的重传包');
        }
        for (i = 0; i < retry.length; i++) {
            if (retry[i] != second[i]) {
                throw new Error('等待期间改变了关键帧，字节 ' + i);
            }
        }

        // 先收到重传包，再收到重复包和迟到的首包。第一组必须完全由历史恢复。
        client.receiveUpdate(retry);
        client.receiveUpdate(second);
        for (i = 0; i < gap * 2; i++) {
            if (i == gap) {
                client.receiveUpdate(first);
            }
            if (!client.render() || remote1.applied != expected[Math.min(i, gap)]) {
                throw new Error('客户端回放不一致，帧 ' + i);
            }
        }
        if (client.render()) {
            throw new Error('客户端越过已收到的输入区间');
        }

        // 最后一份确认可能领先服务端当前渲染帧，但不应超过已发出的输入区间。
        if (!server.receiveInput(toServer.packets.pop()) || !server.render()) {
            throw new Error('收到确认后未恢复推进');
        }
        server.reset();
        client.reset();
        if (server.render() || client.render()) {
            throw new Error('重置后沿用了上一回合的输入');
        }
    }
}
}

import flash.utils.ByteArray;

import net.play5d.game.bvn.data.lan.UdpPacketUtils;
import net.play5d.game.bvn.interfaces.lan.ILanClientLockLink;
import net.play5d.game.bvn.interfaces.lan.ILanServerLockLink;
import net.play5d.game.bvn.interfaces.lan.ILanSocketInput;

internal class ReplayLink implements ILanClientLockLink, ILanServerLockLink {
    internal const packets:Vector.<ByteArray> = new Vector.<ByteArray>();

    /** @inheritDoc */
    public function sendUDP(data:Object):void {
        var bytes:ByteArray = UdpPacketUtils.encode(data);
        packets.push(UdpPacketUtils.decode(bytes, '127.0.0.1', 1).getDataByteArray());
    }

    /** @inheritDoc */
    public function updateDelay(v:int):void {
    }

    /** @inheritDoc */
    public function resetSyncError():void {
    }

    /** @inheritDoc */
    public function syncError(wait:Boolean = false):void {
        throw new Error('同步错误');
    }
}

internal class ReplayInput implements ILanSocketInput {
    internal var keys:int;
    internal var applied:int;
    private var _sample:int;

    /** @inheritDoc */
    public function renderInput():void {
        _sample |= keys;
    }

    /** @inheritDoc */
    public function getSocketData():int {
        return _sample;
    }

    /** @inheritDoc */
    public function resetInput():void {
        _sample = keys;
    }

    /** @inheritDoc */
    public function setSocketData(v:int):void {
        applied = v;
    }
}
