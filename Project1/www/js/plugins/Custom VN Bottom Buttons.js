/*:
 * @plugindesc Custom visual novel buttons below the screen (no switches/variables/common events).
 * @target MZ
 * @author YourName
 *
 * @param ButtonConfig
 * @type struct<VNButton>[]
 * @desc Array of button definitions (label, x%, y%, width, height, script).
 * @default ["{\"label\":\"Start\",\"xPercent\":10,\"yPercent\":85,\"width\":120,\"height\":40,\"script\":\"alert(\\\"Start clicked\\\");\"}","{\"label\":\"Options\",\"xPercent\":30,\"yPercent\":85,\"width\":120,\"height\":40,\"script\":\"alert(\\\"Options clicked\\\");\"}","{\"label\":\"Skip\",\"xPercent\":50,\"yPercent\":85,\"width\":120,\"height\":40,\"script\":\"alert(\\\"Skip clicked\\\");\"}"]
 *
 * @struct VNButton, inline
 * @param label
 * @type string
 * @desc Button text.
 * @default Button
 *
 * @param xPercent
 * @type number
 * @desc X position as percent of screen width (0–100).
 * @default 0
 *
 * @param yPercent
 * @type number
 * @desc Y position as percent of screen height (0–100).
 * @default 0
 *
 * @param width
 * @type number
 * @desc Button width in pixels.
 * @default 100
 *
 * @param height
 * @type number
 * @desc Button height in pixels.
 * @default 40
 *
 * @param script
 * @type string
 * @desc JavaScript to run when clicked (one line, no return needed).
 * @default console.log("clicked");
 */

(() => {
    const pluginName = "VN_BottomButtons";

    // Parse parameters
    const params = PluginManager.parameters(pluginName);
    const buttonConfigRaw = JSON.parse(params["ButtonConfig"] || "[]");

    // Helper to safely eval user script
    function runButtonScript(script) {
        try {
            // eslint-disable-next-line no-new-func
            new Function(script)();
        } catch (e) {
            console.error("VN_BottomButtons script error:", e, script);
        }
    }

    // Simple button sprite class
    class VNButtonSprite extends Sprite_Button {
        constructor(label, xPercent, yPercent, width, height, script) {
            super();
            this._script = script;

            // Create background
            const bitmap = new Bitmap(width, height);
            bitmap.fillAll("rgba(0,0,0,0.6)");
            this.bitmap = bitmap;

            this.width = width;
            this.height = height;

            // Position
            this.x = (Graphics.width * xPercent) / 100;
            this.y = (Graphics.height * yPercent) / 100;

            // Label
            this._label = label;
            this._textSprite = new Sprite(new Bitmap(width, height));
            this._textSprite.bitmap.drawText(
                0, 0, width, height,
                label,
                { align: "center", fill: true }
            );
            this._textSprite.x = 0;
            this._textSprite.y = 0;
            this.addChild(this._textSprite);

            // Click handler
            this.setClickHandler(() => {
                runButtonScript(this._script);
            });
        }
    }

    // Scene_Message: add buttons when message window is active
    const _Scene_Message_createAllWindows = Scene_Message.prototype.createAllWindows;
    Scene_Message.prototype.createAllWindows = function() {
        _Scene_Message_createAllWindows.call(this);
        this._vnButtons = [];
        this._createVNButtons();
    };

    Scene_Message.prototype._createVNButtons = function() {
        if (!buttonConfigRaw || buttonConfigRaw.length === 0) return;

        for (const raw of buttonConfigRaw) {
            const cfg = JSON.parse(raw);
            const btn = new VNButtonSprite(
                String(cfg.label || "Button"),
                Number(cfg.xPercent || 0),
                Number(cfg.yPercent || 0),
                Number(cfg.width || 100),
                Number(cfg.height || 40),
                String(cfg.script || "")
            );
            this.addChild(btn);
            this._vnButtons.push(btn);
        }
    };

    // Optionally hide buttons when message window is not active
    const _Scene_Message_update = Scene_Message.prototype.update;
    Scene_Message.prototype.update = function() {
        _Scene_Message_update.call(this);
        const active = this._messageWindow && this._messageWindow.isOpenOrOpening();
        if (this._vnButtons) {
            for (const btn of this._vnButtons) {
                btn.visible = active;
            }
        }
    };
})();