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
import flash.display.Sprite;
import flash.events.MouseEvent;
import flash.text.TextField;
import flash.text.TextFieldType;
import flash.text.TextFormat;
import flash.text.TextFormatAlign;

/**
 * Reusable pure-AS3 UI builders for Online mode screens and modals.
 *
 * <p>Avoids external Flash SWC symbol dependencies so all Online UI compiles
 * cleanly with FlexSDK alone.</p>
 */
public class OnlineUiPrimitives {

    public static const STAGE_W:int       = 800;
    public static const STAGE_H:int       = 600;
    public static const COLOR_BG:uint     = 0x0B0E14;
    public static const COLOR_PANEL:uint  = 0x131924;
    public static const COLOR_BORDER:uint = 0x2A3954;
    public static const COLOR_ACCENT:uint = 0xF97316;
    public static const COLOR_BLUE:uint   = 0x38BDF8;
    public static const COLOR_OK:uint     = 0x22C55E;
    public static const COLOR_WARN:uint   = 0xEAB308;
    public static const COLOR_ERR:uint    = 0xEF4444;
    public static const COLOR_TEXT:uint   = 0xE6EDF7;
    public static const COLOR_MUTED:uint  = 0x94A3B8;

    /**
     * Draws a full-stage dark backdrop onto a container Sprite.
     */
    public static function drawBackdrop(target:Sprite, alpha:Number = 0.94):void {
        target.graphics.clear();
        target.graphics.beginFill(COLOR_BG, alpha);
        target.graphics.drawRect(0, 0, STAGE_W, STAGE_H);
        target.graphics.endFill();
    }

    /**
     * Creates a styled rounded panel Sprite.
     */
    public static function createPanel(
        w     :int,
        h     :int,
        bg    :uint = COLOR_PANEL,
        border:uint = COLOR_BORDER
    ):Sprite {
        var sp:Sprite = new Sprite();
        sp.graphics.lineStyle(1.5, border, 1);
        sp.graphics.beginFill(bg, 0.98);
        sp.graphics.drawRoundRect(0, 0, w, h, 10, 10);
        sp.graphics.endFill();

        return sp;
    }

    /**
     * Creates a non-interactive label TextField.
     */
    public static function createLabel(
        text :String,
        size :int     = 14,
        color:uint    = COLOR_TEXT,
        bold :Boolean = false,
        width:int     = 400,
        align:String  = TextFormatAlign.LEFT
    ):TextField {
        var tf:TextField  = new TextField();
        var fm:TextFormat = new TextFormat('_sans', size, color, bold);
        fm.align          = align;
        tf.defaultTextFormat = fm;
        tf.selectable     = false;
        tf.mouseEnabled   = false;
        tf.width          = width;
        tf.height         = size + 10;
        tf.text           = text || '';

        return tf;
    }

    /**
     * Creates a single-line text input field with dark styling.
     */
    public static function createInput(
        width    :int,
        height   :int     = 30,
        maxChars :int     = 24,
        isSecret :Boolean = false,
        initial  :String  = ''
    ):TextField {
        var tf:TextField  = new TextField();
        var fm:TextFormat = new TextFormat('_sans', 15, COLOR_TEXT, false);
        tf.defaultTextFormat = fm;
        tf.type           = TextFieldType.INPUT;
        tf.border         = true;
        tf.borderColor    = COLOR_BORDER;
        tf.background     = true;
        tf.backgroundColor = 0x0D121B;
        tf.width          = width;
        tf.height         = height;
        tf.maxChars       = maxChars;
        tf.displayAsPassword = isSecret;
        tf.text           = initial || '';

        return tf;
    }

    /**
     * Creates a clickable button Sprite with hover highlight.
     */
    public static function createButton(
        label  :String,
        w      :int,
        h      :int,
        onClick:Function,
        bgColor:uint = 0x1E293B,
        border :uint = COLOR_BORDER
    ):Sprite {
        var btn:Sprite = new Sprite();
        btn.buttonMode = true;
        btn.mouseChildren = false;

        var drawBg:Function = function (fill:uint, stroke:uint):void {
            btn.graphics.clear();
            btn.graphics.lineStyle(1.5, stroke, 1);
            btn.graphics.beginFill(fill, 1);
            btn.graphics.drawRoundRect(0, 0, w, h, 8, 8);
            btn.graphics.endFill();
        };

        drawBg(bgColor, border);

        var tf:TextField = createLabel(label, 14, COLOR_TEXT, true, w, TextFormatAlign.CENTER);
        tf.y             = int((h - tf.height) / 2) + 2;
        btn.addChild(tf);

        btn.addEventListener(MouseEvent.ROLL_OVER, function (e:MouseEvent):void {
            drawBg(bgColor, COLOR_BLUE);
        });
        btn.addEventListener(MouseEvent.ROLL_OUT, function (e:MouseEvent):void {
            drawBg(bgColor, border);
        });
        btn.addEventListener(MouseEvent.CLICK, function (e:MouseEvent):void {
            if (onClick != null) {
                onClick();
            }
        });

        return btn;
    }
}
}
