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

package net.play5d.game.bvn.win.online.data {

/**
 * Separated network health and local runtime performance metrics for HUD display.
 */
public class NetworkHealthVO {

    /**
     * Latest measured round-trip time in milliseconds.
     * @default 0
     */
    public var rttMs:int = 0;

    /**
     * Sliding-window average RTT in milliseconds.
     * @default 0
     */
    public var avgRttMs:int = 0;

    /**
     * Estimated jitter in milliseconds.
     * @default 0
     */
    public var jitterMs:int = 0;

    /**
     * Estimated packet loss ratio (0.0 to 1.0).
     * @default 0
     */
    public var packetLossRate:Number = 0;

    /**
     * Local client frame rate (kept separate from network health).
     * @default 30
     */
    public var clientFps:int = 30;

    /**
     * Whether the WebSocket transport is currently connected.
     * @default false
     */
    public var connected:Boolean = false;

    /**
     * Whether the client is currently attempting automatic reconnection.
     * @default false
     */
    public var reconnecting:Boolean = false;

    /**
     * Optional warning banner message (e.g. opponent disconnected / unstable).
     * @default null
     */
    public var warningMessage:String = null;
}
}
