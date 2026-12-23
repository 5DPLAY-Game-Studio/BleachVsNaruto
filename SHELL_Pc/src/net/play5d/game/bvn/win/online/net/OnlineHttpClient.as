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
import flash.events.HTTPStatusEvent;
import flash.events.IOErrorEvent;
import flash.events.SecurityErrorEvent;
import flash.net.URLLoader;
import flash.net.URLRequest;
import flash.net.URLRequestHeader;
import flash.net.URLRequestMethod;

import net.play5d.game.bvn.win.online.OnlineConfig;

/**
 * Minimalist JSON REST client over AIR's native <code>URLLoader</code>.
 *
 * <p>Supports GET, POST, and DELETE over HTTP/HTTPS with bearer authentication
 * and parses the backend's standardized error envelope.</p>
 */
public class OnlineHttpClient {

    /**
     * Sends a JSON HTTP request to the Online backend.
     *
     * @param method HTTP verb (<code>GET</code>, <code>POST</code>, <code>DELETE</code>).
     * @param path Relative API path starting with <code>/</code> (e.g. <code>/rooms</code>).
     * @param body Optional request object serialized as JSON.
     * @param token Optional bearer token.
     * @param onSuccess Callback <code>function(data:Object):void</code>.
     * @param onError Callback <code>function(err:Object):void</code> where <code>err</code> has <code>{ code, message, retryable, status }</code>.
     */
    public static function request(
        method   :String,
        path     :String,
        body     :Object   = null,
        token    :String   = null,
        onSuccess:Function = null,
        onError  :Function = null
    ):void {
        OnlineConfig.loadIfPresent();

        var url:String      = OnlineConfig.apiBaseUrl + path;
        var req:URLRequest  = new URLRequest(url);
        req.method          = method;
        req.contentType     = 'application/json';
        req.requestHeaders  = [
            new URLRequestHeader('Accept', 'application/json')
        ];

        if (token) {
            req.requestHeaders.push(new URLRequestHeader('Authorization', 'Bearer ' + token));
        }

        if (body != null && method != URLRequestMethod.GET) {
            req.data = JSON.stringify(body);
        }
        else if (method == URLRequestMethod.POST && body == null) {
            req.data = '{}';
        }

        var loader:URLLoader = new URLLoader();
        var statusCode:int   = 0;

        var cleanup:Function = function ():void {
            loader.removeEventListener(HTTPStatusEvent.HTTP_RESPONSE_STATUS, onHttpStatus);
            loader.removeEventListener(HTTPStatusEvent.HTTP_STATUS, onStatusFallback);
            loader.removeEventListener(Event.COMPLETE, onComplete);
            loader.removeEventListener(IOErrorEvent.IO_ERROR, onIoError);
            loader.removeEventListener(SecurityErrorEvent.SECURITY_ERROR, onSecurityError);
        };

        var onHttpStatus:Function = function (e:HTTPStatusEvent):void {
            statusCode = e.status;
        };

        var onStatusFallback:Function = function (e:HTTPStatusEvent):void {
            if (statusCode == 0) {
                statusCode = e.status;
            }
        };

        var onComplete:Function = function (e:Event):void {
            cleanup();
            var raw:String  = loader.data as String;
            var parsed:Object = parseJsonSafe(raw);

            if (statusCode >= 200 && statusCode < 300) {
                if (onSuccess != null) {
                    onSuccess(parsed);
                }
            }
            else {
                emitError(onError, parsed, statusCode, 'HTTP error ' + statusCode);
            }
        };

        var onIoError:Function = function (e:IOErrorEvent):void {
            cleanup();
            var raw:String    = loader.data as String;
            var parsed:Object = parseJsonSafe(raw);
            emitError(onError, parsed, statusCode, e.text || 'Network connection error');
        };

        var onSecurityError:Function = function (e:SecurityErrorEvent):void {
            cleanup();
            if (onError != null) {
                onError({
                    code     : 'SERVER_UNAVAILABLE',
                    message  : e.text || 'Security error contacting server',
                    retryable: false,
                    status   : statusCode
                });
            }
        };

        loader.addEventListener(HTTPStatusEvent.HTTP_RESPONSE_STATUS, onHttpStatus);
        loader.addEventListener(HTTPStatusEvent.HTTP_STATUS, onStatusFallback);
        loader.addEventListener(Event.COMPLETE, onComplete);
        loader.addEventListener(IOErrorEvent.IO_ERROR, onIoError);
        loader.addEventListener(SecurityErrorEvent.SECURITY_ERROR, onSecurityError);

        try {
            loader.load(req);
        }
        catch (e:Error) {
            cleanup();
            if (onError != null) {
                onError({
                    code     : 'SERVER_UNAVAILABLE',
                    message  : e.message,
                    retryable: true,
                    status   : 0
                });
            }
        }
    }

    /** @private */
    private static function parseJsonSafe(raw:String):Object {
        if (!raw || raw.length == 0) {
            return null;
        }
        try {
            return JSON.parse(raw);
        }
        catch (e:Error) {
            return null;
        }

        return null;
    }

    /** @private */
    private static function emitError(
        onError     :Function,
        parsed      :Object,
        statusCode  :int,
        fallbackMsg :String
    ):void {
        if (onError == null) {
            return;
        }

        if (parsed && parsed.error && parsed.error.code) {
            onError({
                code     : parsed.error.code,
                message  : parsed.error.message || fallbackMsg,
                retryable: Boolean(parsed.error.retryable),
                status   : statusCode
            });
            return;
        }

        onError({
            code     : statusCode == 0 ? 'SERVER_UNAVAILABLE' : 'INTERNAL_ERROR',
            message  : fallbackMsg,
            retryable: statusCode == 0 || statusCode >= 500,
            status   : statusCode
        });
    }
}
}
