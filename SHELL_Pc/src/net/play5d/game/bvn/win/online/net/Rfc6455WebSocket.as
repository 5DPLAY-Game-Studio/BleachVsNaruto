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

package net.play5d.game.bvn.win.online.net {
import flash.events.Event;
import flash.events.IOErrorEvent;
import flash.events.ProgressEvent;
import flash.events.SecurityErrorEvent;
import flash.net.SecureSocket;
import flash.net.Socket;
import flash.utils.ByteArray;
import flash.utils.Endian;

/**
 * Pure ActionScript 3.0 RFC 6455 WebSocket client for Adobe AIR.
 *
 * <p>Uses <code>flash.net.Socket</code> for <code>ws://</code> and
 * <code>flash.net.SecureSocket</code> for TLS <code>wss://</code>. Implements
 * HTTP upgrade handshake, mandatory client-to-server masking, incremental frame
 * reassembly, and Ping/Pong/Close control frames with zero external dependencies.</p>
 */
public class Rfc6455WebSocket {

    /** @private */
    private static const STATE_CLOSED:int     = 0;
    /** @private */
    private static const STATE_CONNECTING:int = 1;
    /** @private */
    private static const STATE_OPEN:int       = 2;

    /** @private */
    private static const OPCODE_CONT:int   = 0x0;
    /** @private */
    private static const OPCODE_TEXT:int   = 0x1;
    /** @private */
    private static const OPCODE_BINARY:int = 0x2;
    /** @private */
    private static const OPCODE_CLOSE:int  = 0x8;
    /** @private */
    private static const OPCODE_PING:int   = 0x9;
    /** @private */
    private static const OPCODE_PONG:int   = 0xA;

    /** @private */
    private static const BASE64_CHARS:String = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

    /**
     * Invoked when the RFC 6455 handshake succeeds. Signature: <code>function():void</code>.
     */
    public var onOpen:Function;

    /**
     * Invoked on each complete UTF-8 text message. Signature: <code>function(text:String):void</code>.
     */
    public var onMessage:Function;

    /**
     * Invoked when the connection closes. Signature: <code>function(code:int, reason:String):void</code>.
     */
    public var onClose:Function;

    /**
     * Invoked on transport or handshake error. Signature: <code>function(message:String):void</code>.
     */
    public var onError:Function;

    /** @private */
    private var _socket:Socket;
    /** @private */
    private var _state:int          = STATE_CLOSED;
    /** @private */
    private var _host:String;
    /** @private */
    private var _port:int;
    /** @private */
    private var _path:String;
    /** @private */
    private var _authToken:String;
    /** @private */
    private var _handshakeDone:Boolean = false;
    /** @private */
    private var _rxBuffer:ByteArray    = new ByteArray();
    /** @private */
    private var _fragBuffer:ByteArray  = new ByteArray();
    /** @private */
    private var _fragOpcode:int        = 0;

    /**
     * Whether the WebSocket handshake has completed and the socket is open.
     *
     * @return <code>true</code> when ready to send messages.
     */
    public function get connected():Boolean {
        return _state == STATE_OPEN && _socket != null && _socket.connected;
    }

    /**
     * Connects to a <code>ws://</code> or <code>wss://</code> endpoint.
     *
     * @param url Full WebSocket URL (e.g. <code>wss://example.com/battle</code>).
     * @param bearerToken Optional guest bearer token sent in the Upgrade header.
     */
    public function connect(url:String, bearerToken:String = null):void {
        close(1000, 'reconnect', false);

        var parsed:Object = parseWsUrl(url);
        if (!parsed) {
            emitError('Invalid WebSocket URL: ' + url);
            return;
        }

        _host          = parsed.host;
        _port          = parsed.port;
        _path          = parsed.path;
        _authToken     = bearerToken;
        _handshakeDone = false;
        _rxBuffer      = new ByteArray();
        _fragBuffer    = new ByteArray();
        _fragOpcode    = 0;
        _state         = STATE_CONNECTING;

        if (parsed.secure) {
            if (!SecureSocket.isSupported) {
                _state = STATE_CLOSED;
                emitError('SecureSocket (wss://) is not supported on this runtime');
                return;
            }
            _socket = new SecureSocket();
        }
        else {
            _socket = new Socket();
        }

        _socket.endian = Endian.BIG_ENDIAN;
        _socket.addEventListener(Event.CONNECT, handleTcpConnect);
        _socket.addEventListener(ProgressEvent.SOCKET_DATA, handleSocketData);
        _socket.addEventListener(Event.CLOSE, handleTcpClose);
        _socket.addEventListener(IOErrorEvent.IO_ERROR, handleIoError);
        _socket.addEventListener(SecurityErrorEvent.SECURITY_ERROR, handleSecurityError);

        try {
            _socket.connect(_host, _port);
        }
        catch (e:Error) {
            _state = STATE_CLOSED;
            detachSocket();
            emitError(e.message);
        }
    }

    /**
     * Sends a UTF-8 JSON/text message as a masked RFC 6455 text frame.
     *
     * @param text Payload string.
     */
    public function sendText(text:String):void {
        if (!connected) {
            return;
        }

        var payload:ByteArray = new ByteArray();
        payload.writeUTFBytes(text);
        sendFrame(OPCODE_TEXT, payload);
    }

    /**
     * Closes the WebSocket connection cleanly.
     *
     * @param code RFC 6455 close code.
     * @param reason Optional short UTF-8 close reason.
     * @param notify Whether to fire <code>onClose</code>.
     */
    public function close(
        code  :int     = 1000,
        reason:String  = '',
        notify:Boolean = true
    ):void {
        if (_state == STATE_CLOSED && !_socket) {
            return;
        }

        if (_state == STATE_OPEN && _socket && _socket.connected) {
            try {
                var closePayload:ByteArray = new ByteArray();
                closePayload.endian        = Endian.BIG_ENDIAN;
                closePayload.writeShort(code);
                if (reason) {
                    closePayload.writeUTFBytes(reason);
                }
                sendFrame(OPCODE_CLOSE, closePayload);
            }
            catch (e:Error) {
                // Ignore write error while tearing down
            }
        }

        _state         = STATE_CLOSED;
        _handshakeDone = false;
        detachSocket();

        if (notify && onClose != null) {
            onClose(code, reason);
        }
    }

    /** @private */
    private function handleTcpConnect(e:Event):void {
        var wsKey:String = generateWebSocketKey();
        var hostHeader:String = _host + ':' + _port;
        var lines:Array = [
            'GET ' + _path + ' HTTP/1.1',
            'Host: ' + hostHeader,
            'Upgrade: websocket',
            'Connection: Upgrade',
            'Sec-WebSocket-Key: ' + wsKey,
            'Sec-WebSocket-Version: 13'
        ];

        if (_authToken) {
            lines.push('Authorization: Bearer ' + _authToken);
        }

        var requestStr:String = lines.join('\r\n') + '\r\n\r\n';
        _socket.writeUTFBytes(requestStr);
        _socket.flush();
    }

    /** @private */
    private function handleSocketData(e:ProgressEvent):void {
        if (!_socket || !_socket.connected) {
            return;
        }

        _rxBuffer.position = _rxBuffer.length;
        _socket.readBytes(_rxBuffer, _rxBuffer.length, _socket.bytesAvailable);

        if (!_handshakeDone) {
            if (!tryFinishHandshake()) {
                return;
            }
        }

        parseIncomingFrames();
    }

    /** @private */
    private function tryFinishHandshake():Boolean {
        var headerEnd:int = findHeaderEnd(_rxBuffer);
        if (headerEnd == -1) {
            return false;
        }

        _rxBuffer.position    = 0;
        var headerText:String = _rxBuffer.readUTFBytes(headerEnd);

        // Slice remaining bytes after \r\n\r\n
        var remaining:ByteArray = new ByteArray();
        var bodyOffset:int      = headerEnd + 4;
        if (_rxBuffer.length > bodyOffset) {
            remaining.writeBytes(_rxBuffer, bodyOffset, _rxBuffer.length - bodyOffset);
        }
        _rxBuffer = remaining;

        var firstLineEnd:int = headerText.indexOf('\r\n');
        var statusLine:String = firstLineEnd != -1
            ? headerText.substr(0, firstLineEnd)
            : headerText;

        if (statusLine.indexOf(' 101 ') == -1) {
            _state = STATE_CLOSED;
            detachSocket();
            emitError('WebSocket upgrade rejected: ' + statusLine);
            if (onClose != null) {
                onClose(1006, statusLine);
            }
            return false;
        }

        _handshakeDone = true;
        _state         = STATE_OPEN;
        if (onOpen != null) {
            onOpen();
        }

        return true;
    }

    /** @private */
    private function parseIncomingFrames():void {
        while (_rxBuffer.length >= 2) {
            _rxBuffer.endian   = Endian.BIG_ENDIAN;
            _rxBuffer.position = 0;

            var b0:int     = _rxBuffer.readUnsignedByte();
            var b1:int     = _rxBuffer.readUnsignedByte();
            var fin:Boolean    = (b0 & 0x80) != 0;
            var opcode:int     = b0 & 0x0F;
            var masked:Boolean = (b1 & 0x80) != 0;
            var len:Number     = b1 & 0x7F;
            var headerLen:int  = 2;

            if (len == 126) {
                if (_rxBuffer.length < 4) {
                    return;
                }
                len       = _rxBuffer.readUnsignedShort();
                headerLen = 4;
            }
            else if (len == 127) {
                if (_rxBuffer.length < 10) {
                    return;
                }
                var hi:uint = _rxBuffer.readUnsignedInt();
                var lo:uint = _rxBuffer.readUnsignedInt();
                len         = hi * 4294967296 + lo;
                headerLen   = 10;
            }

            var maskKey:ByteArray = null;
            if (masked) {
                if (_rxBuffer.length < headerLen + 4) {
                    return;
                }
                maskKey = new ByteArray();
                _rxBuffer.readBytes(maskKey, 0, 4);
                headerLen += 4;
            }

            if (_rxBuffer.length < headerLen + len) {
                return;
            }

            var payload:ByteArray = new ByteArray();
            if (len > 0) {
                _rxBuffer.readBytes(payload, 0, len);
                if (masked && maskKey) {
                    for (var i:int = 0; i < len; i++) {
                        payload[i] = payload[i] ^ maskKey[i & 3];
                    }
                }
            }

            // Compact rxBuffer
            var nextBuf:ByteArray = new ByteArray();
            var consumed:int      = headerLen + int(len);
            if (_rxBuffer.length > consumed) {
                nextBuf.writeBytes(_rxBuffer, consumed, _rxBuffer.length - consumed);
            }
            _rxBuffer = nextBuf;

            handleFrame(fin, opcode, payload);
            if (_state != STATE_OPEN) {
                return;
            }
        }
    }

    /** @private */
    private function handleFrame(fin:Boolean, opcode:int, payload:ByteArray):void {
        switch (opcode) {
        case OPCODE_PING:
            sendFrame(OPCODE_PONG, payload);
            break;
        case OPCODE_PONG:
            break;
        case OPCODE_CLOSE:
            var closeCode:int     = 1005;
            var closeReason:String = '';
            payload.endian        = Endian.BIG_ENDIAN;
            payload.position      = 0;
            if (payload.bytesAvailable >= 2) {
                closeCode = payload.readUnsignedShort();
                if (payload.bytesAvailable > 0) {
                    closeReason = payload.readUTFBytes(payload.bytesAvailable);
                }
            }
            close(closeCode, closeReason, true);
            break;
        case OPCODE_TEXT:
        case OPCODE_BINARY:
            if (fin) {
                if (opcode == OPCODE_TEXT && onMessage != null) {
                    payload.position = 0;
                    onMessage(payload.readUTFBytes(payload.length));
                }
            }
            else {
                _fragOpcode = opcode;
                _fragBuffer = new ByteArray();
                _fragBuffer.writeBytes(payload, 0, payload.length);
            }
            break;
        case OPCODE_CONT:
            _fragBuffer.writeBytes(payload, 0, payload.length);
            if (fin) {
                if (_fragOpcode == OPCODE_TEXT && onMessage != null) {
                    _fragBuffer.position = 0;
                    onMessage(_fragBuffer.readUTFBytes(_fragBuffer.length));
                }
                _fragBuffer = new ByteArray();
                _fragOpcode = 0;
            }
            break;
        }
    }

    /** @private */
    private function sendFrame(opcode:int, payload:ByteArray):void {
        if (!_socket || !_socket.connected) {
            return;
        }

        var len:uint          = payload ? payload.length : 0;
        var frame:ByteArray   = new ByteArray();
        frame.endian          = Endian.BIG_ENDIAN;

        frame.writeByte(0x80 | (opcode & 0x0F));

        if (len < 126) {
            frame.writeByte(0x80 | len);
        }
        else if (len <= 0xFFFF) {
            frame.writeByte(0x80 | 126);
            frame.writeShort(len);
        }
        else {
            frame.writeByte(0x80 | 127);
            frame.writeUnsignedInt(0);
            frame.writeUnsignedInt(len);
        }

        // RFC 6455 mandatory 4-byte masking key for client-to-server frames
        var m0:int = int(Math.random() * 256) & 0xFF;
        var m1:int = int(Math.random() * 256) & 0xFF;
        var m2:int = int(Math.random() * 256) & 0xFF;
        var m3:int = int(Math.random() * 256) & 0xFF;
        frame.writeByte(m0);
        frame.writeByte(m1);
        frame.writeByte(m2);
        frame.writeByte(m3);

        var mask:Array = [m0, m1, m2, m3];
        for (var i:uint = 0; i < len; i++) {
            frame.writeByte(payload[i] ^ mask[i & 3]);
        }

        _socket.writeBytes(frame, 0, frame.length);
        _socket.flush();
    }

    /** @private */
    private function handleTcpClose(e:Event):void {
        var wasOpen:Boolean = _state != STATE_CLOSED;
        _state              = STATE_CLOSED;
        _handshakeDone      = false;
        detachSocket();
        if (wasOpen && onClose != null) {
            onClose(1006, 'connection_closed');
        }
    }

    /** @private */
    private function handleIoError(e:IOErrorEvent):void {
        var wasOpen:Boolean = _state != STATE_CLOSED;
        _state              = STATE_CLOSED;
        _handshakeDone      = false;
        detachSocket();
        emitError(e.text || 'WebSocket IO error');
        if (wasOpen && onClose != null) {
            onClose(1006, 'io_error');
        }
    }

    /** @private */
    private function handleSecurityError(e:SecurityErrorEvent):void {
        var wasOpen:Boolean = _state != STATE_CLOSED;
        _state              = STATE_CLOSED;
        _handshakeDone      = false;
        detachSocket();
        emitError(e.text || 'WebSocket security error');
        if (wasOpen && onClose != null) {
            onClose(1006, 'security_error');
        }
    }

    /** @private */
    private function detachSocket():void {
        if (!_socket) {
            return;
        }

        _socket.removeEventListener(Event.CONNECT, handleTcpConnect);
        _socket.removeEventListener(ProgressEvent.SOCKET_DATA, handleSocketData);
        _socket.removeEventListener(Event.CLOSE, handleTcpClose);
        _socket.removeEventListener(IOErrorEvent.IO_ERROR, handleIoError);
        _socket.removeEventListener(SecurityErrorEvent.SECURITY_ERROR, handleSecurityError);

        try {
            if (_socket.connected) {
                _socket.close();
            }
        }
        catch (e:Error) {
            // Ignore close exception
        }

        _socket = null;
    }

    /** @private */
    private function emitError(msg:String):void {
        if (onError != null) {
            onError(msg);
        }
    }

    /** @private */
    private static function findHeaderEnd(buf:ByteArray):int {
        var max:int = buf.length - 3;
        for (var i:int = 0; i < max; i++) {
            if (
                buf[i] == 13 &&
                buf[i + 1] == 10 &&
                buf[i + 2] == 13 &&
                buf[i + 3] == 10
            ) {
                return i;
            }
        }

        return -1;
    }

    /** @private */
    private static function parseWsUrl(url:String):Object {
        var reg:RegExp = /^(wss?):\/\/([^\/:]+)(?::(\d+))?(\/.*)?$/i;
        var m:Array    = reg.exec(url);
        if (!m) {
            return null;
        }

        var secure:Boolean = String(m[1]).toLowerCase() == 'wss';
        var host:String    = m[2];
        var port:int       = m[3] ? int(m[3]) : (secure ? 443 : 80);
        var path:String    = m[4] ? m[4] : '/';

        return {
            secure: secure,
            host  : host,
            port  : port,
            path  : path
        };
    }

    /** @private */
    private static function generateWebSocketKey():String {
        var bytes:ByteArray = new ByteArray();
        for (var i:int = 0; i < 16; i++) {
            bytes.writeByte(int(Math.random() * 256) & 0xFF);
        }

        return encodeBase64(bytes);
    }

    /** @private */
    private static function encodeBase64(data:ByteArray):String {
        var out:String = '';
        var len:int    = data.length;
        for (var i:int = 0; i < len; i += 3) {
            var b0:int = data[i];
            var b1:int = i + 1 < len ? data[i + 1] : 0;
            var b2:int = i + 2 < len ? data[i + 2] : 0;

            out += BASE64_CHARS.charAt((b0 >> 2) & 0x3F);
            out += BASE64_CHARS.charAt(((b0 & 0x03) << 4) | ((b1 >> 4) & 0x0F));
            out += (i + 1 < len)
                ? BASE64_CHARS.charAt(((b1 & 0x0F) << 2) | ((b2 >> 6) & 0x03))
                : '=';
            out += (i + 2 < len)
                ? BASE64_CHARS.charAt(b2 & 0x3F)
                : '=';
        }

        return out;
    }
}
}
