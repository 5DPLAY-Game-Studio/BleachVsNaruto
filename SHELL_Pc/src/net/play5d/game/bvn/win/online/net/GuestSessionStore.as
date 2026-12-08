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
import net.play5d.game.bvn.win.online.data.GuestSessionVO;
import net.play5d.kyo.air.utils.FileUtils;

/**
 * Local AIR storage for the guest identity and bearer credential.
 */
public class GuestSessionStore {

    /** @private */
    private static const FILE_NAME:String = 'bvn_online_guest.json';

    /**
     * Reads the persisted guest session from the application folder.
     *
     * @return Valid <code>GuestSessionVO</code>, or <code>null</code> if absent/corrupt.
     */
    public static function load():GuestSessionVO {
        var url:String  = FileUtils.getAppFolderFileUrl(FILE_NAME);
        var raw:String  = FileUtils.readTextFile(url);
        if (!raw) {
            return null;
        }

        try {
            var data:Object       = JSON.parse(raw);
            var vo:GuestSessionVO = new GuestSessionVO();
            vo.guestId            = data.guestId as String;
            vo.displayName        = data.displayName as String;
            vo.token              = data.token as String;

            return vo.isValid() ? vo : null;
        }
        catch (e:Error) {
            return null;
        }

        return null;
    }

    /**
     * Persists a guest session to disk.
     *
     * @param session Guest session to save.
     */
    public static function save(session:GuestSessionVO):void {
        if (!session || !session.isValid()) {
            return;
        }

        var payload:Object = {
            guestId    : session.guestId,
            displayName: session.displayName,
            token      : session.token
        };
        FileUtils.writeAppFolderFile(FILE_NAME, JSON.stringify(payload));
    }

    /**
     * Removes any saved local guest session file.
     */
    public static function clear():void {
        FileUtils.deleteFile(FileUtils.getAppFolderFileUrl(FILE_NAME));
    }
}
}
