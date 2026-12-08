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
 * Local guest identity and bearer token returned by <code>POST /api/v1/guests</code>.
 */
public class GuestSessionVO {

    /**
     * Server-assigned guest UUID.
     * @default null
     */
    public var guestId:String;

    /**
     * Player display nickname (max 24 chars).
     * @default null
     */
    public var displayName:String;

    /**
     * High-entropy bearer token used for REST and WebSocket authentication.
     * @default null
     */
    public var token:String;

    /**
     * Checks whether all required session fields are populated.
     *
     * @return <code>true</code> when guestId, displayName, and token are non-empty.
     */
    public function isValid():Boolean {
        return Boolean(guestId && displayName && token);
    }
}
}
