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

package net.play5d.game.bvn.win.online {
import net.play5d.kyo.air.utils.FileUtils;

/**
 * Runtime configuration for the centralized Online 1v1 backend.
 *
 * <p>Reads optional overrides from <code>online_config.json</code> inside the
 * application folder so players or testers can point to a local or cloud server
 * without recompiling the client.</p>
 */
public class OnlineConfig {

    /**
     * Protocol version shared with the NestJS WebSocket gateway.
     */
    public static const PROTOCOL_VERSION:int = 1;

    /**
     * Default REST API base URL (without trailing slash).
     */
    public static var apiBaseUrl:String = 'http://127.0.0.1:3000/api/v1';

    /**
     * Default WebSocket endpoint URL.
     */
    public static var wsUrl:String = 'ws://127.0.0.1:3000/battle';

    /**
     * Heartbeat interval in milliseconds.
     */
    public static var heartbeatIntervalMs:int = 1000;

    /**
     * Initial reconnect delay in milliseconds (exponential backoff base).
     */
    public static var reconnectBaseDelayMs:int = 1000;

    /**
     * Maximum reconnect delay in milliseconds.
     */
    public static var reconnectMaxDelayMs:int = 10000;

    /** @private */
    private static var _loaded:Boolean = false;

    /**
     * Loads optional overrides from <code>online_config.json</code> once.
     */
    public static function loadIfPresent():void {
        if (_loaded) {
            return;
        }
        _loaded = true;

        var path:String = FileUtils.getAppFolderFileUrl('online_config.json');
        var raw:String  = FileUtils.readTextFile(path);
        if (!raw) {
            return;
        }

        try {
            var cfg:Object = JSON.parse(raw);
            if (cfg && typeof cfg.apiBaseUrl == 'string' && cfg.apiBaseUrl.length > 0) {
                apiBaseUrl = stripTrailingSlash(cfg.apiBaseUrl);
            }
            if (cfg && typeof cfg.wsUrl == 'string' && cfg.wsUrl.length > 0) {
                wsUrl = cfg.wsUrl;
            }
        }
        catch (e:Error) {
            // Keep safe defaults if config file is malformed
        }
    }

    /** @private */
    private static function stripTrailingSlash(url:String):String {
        while (url.length > 0 && url.charAt(url.length - 1) == '/') {
            url = url.substr(0, url.length - 1);
        }

        return url;
    }
}
}
