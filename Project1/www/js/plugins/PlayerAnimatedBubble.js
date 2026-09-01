//=============================================================================
// PlayerAnimatedBubble.js
//=============================================================================
/*:
 * @plugindesc Animated framed bubble.
 * @author PLM
 *
 * @param Bubble Image
 * @desc Filename in img/system/
 * @default BubbleIcon
 *
 * @param Frame Width
 * @type number
 * @default 48
 *
 * @param Frame Height
 * @type number
 * @default 48
 *
 * @param Max Frames
 * @type number
 * @default 8
 *
 * @param Animation Speed
 * @desc Lower = faster
 * @type number
 * @default 8
 *
 * @param Use Directional Rows
 * @desc true = 4 rows (Down, Left, Right, Up)
 * @type boolean
 * @default false
 *
 * @param Detection Range
 * @desc Normal events range (default 1)
 * @type number
 * @decimals 2
 * @default 1
 *
 * @param Special Range
 * @desc Range for Below/Above + no-graphic events (default 0.99)
 * @type number
 * @decimals 2
 * @default 0.99
 *
 * @param Fade Speed
 * @type number
 * @default 60
 *
 * @param Base Offset Y
 * @desc Default upward offset in pixels
 * @type number
 * @default -12
 *
 * @param Require Facing
 * @desc Only for normal events
 * @type boolean
 * @default true
 *
 * @param Check Only Events With Note
 * @desc Only events with <bubble> in Note will trigger
 * @type boolean
 * @default false
 *
 * @param Option Name
 * @desc Text shown in the Options menu
 * @default Bubble Icon
 *
 * @help
 * ================================================================
 *  NOTE / COMMENT TAGS
 * ================================================================
 *
 * Direction control (opposite mapping):
 *   <dir:down>     → bubble when player faces Up
 *   <dir:left>     → bubble when player faces Right
 *   <dir:right>    → bubble when player faces Left
 *   <dir:up>       → bubble when player faces Down
 *   Multiple: <dir:down,left>
 *
 * Y-axis offset (pixels):
 *   <bubble y:12>
 *   <bubbleY:12>
 *   Positive = higher, Negative = lower
 *   Used while near that event. Falls back to Base Offset Y.
 *
 * Hide completely:
 *   <no bubble>
 */

(function() {
    "use strict";

    var parameters = PluginManager.parameters('PlayerAnimatedBubble');
    var bubbleImage     = String(parameters['Bubble Image'] || 'BubbleIcon');
    var frameWidth      = Number(parameters['Frame Width'] || 48);
    var frameHeight     = Number(parameters['Frame Height'] || 48);
    var maxFrames       = Number(parameters['Max Frames'] || 8);
    var animSpeed       = Number(parameters['Animation Speed'] || 8);
    var useDirectional  = String(parameters['Use Directional Rows'] || 'false') === 'true';
    var detectRange     = Number(parameters['Detection Range'] || 1);
    var specialRange    = Number(parameters['Special Range'] || 0.99);
    var fadeSpeed       = Number(parameters['Fade Speed'] || 60);
    var baseOffsetY     = Number(parameters['Base Offset Y'] || -12);
    var requireFacing   = String(parameters['Require Facing'] || 'true') === 'true';
    var noteFilter      = String(parameters['Check Only Events With Note'] || 'false') === 'true';
    var optionName      = String(parameters['Option Name'] || 'Bubble Icon');

    //=========================================================================
    // ConfigManager + Options Menu
    //=========================================================================
    ConfigManager.bubbleIcon = true;

    var _ConfigManager_makeData = ConfigManager.makeData;
    ConfigManager.makeData = function() {
        var config = _ConfigManager_makeData.call(this);
        config.bubbleIcon = this.bubbleIcon;
        return config;
    };

    var _ConfigManager_applyData = ConfigManager.applyData;
    ConfigManager.applyData = function(config) {
        _ConfigManager_applyData.call(this, config);
        this.bubbleIcon = this.readFlag(config, 'bubbleIcon');
    };

    var _Window_Options_addGeneralOptions = Window_Options.prototype.addGeneralOptions;
    Window_Options.prototype.addGeneralOptions = function() {
        _Window_Options_addGeneralOptions.call(this);
        this.addCommand(optionName, 'bubbleIcon');
    };

    var _Window_Options_statusText = Window_Options.prototype.statusText;
    Window_Options.prototype.statusText = function(index) {
        var symbol = this.commandSymbol(index);
        if (symbol === 'bubbleIcon') {
            return this.booleanStatusText(this.getConfigValue(symbol));
        }
        return _Window_Options_statusText.call(this, index);
    };

    var _Window_Options_processOk = Window_Options.prototype.processOk;
    Window_Options.prototype.processOk = function() {
        var index = this.index();
        var symbol = this.commandSymbol(index);
        if (symbol === 'bubbleIcon') {
            this.changeValue(symbol, !this.getConfigValue(symbol));
            return;
        }
        _Window_Options_processOk.call(this);
    };

    var _Window_Options_cursorRight = Window_Options.prototype.cursorRight;
    Window_Options.prototype.cursorRight = function(wrap) {
        var index = this.index();
        var symbol = this.commandSymbol(index);
        if (symbol === 'bubbleIcon') {
            this.changeValue(symbol, true);
            return;
        }
        _Window_Options_cursorRight.call(this, wrap);
    };

    var _Window_Options_cursorLeft = Window_Options.prototype.cursorLeft;
    Window_Options.prototype.cursorLeft = function(wrap) {
        var index = this.index();
        var symbol = this.commandSymbol(index);
        if (symbol === 'bubbleIcon') {
            this.changeValue(symbol, false);
            return;
        }
        _Window_Options_cursorLeft.call(this, wrap);
    };

    function isBubbleEnabled() {
        return ConfigManager.bubbleIcon;
    }

    //=========================================================================
    // Sprite_PlayerBubble
    //=========================================================================
    function Sprite_PlayerBubble() {
        this.initialize.apply(this, arguments);
    }

    Sprite_PlayerBubble.prototype = Object.create(Sprite.prototype);
    Sprite_PlayerBubble.prototype.constructor = Sprite_PlayerBubble;

    Sprite_PlayerBubble.prototype.initialize = function() {
        Sprite.prototype.initialize.call(this);
        this.bitmap = ImageManager.loadSystem(bubbleImage);
        this.anchor.x = 0.5;
        this.anchor.y = 1.0;
        this.opacity = 0;
        this.z = 9;
        this._targetOpacity = 0;
        this._frameIndex = 0;
        this._animCount = 0;
        this._dirRow = 0;
        this._currentOffsetY = baseOffsetY;
        this.setFrame(0, 0, frameWidth, frameHeight);
    };

    Sprite_PlayerBubble.prototype.update = function() {
        Sprite.prototype.update.call(this);

        if (!isBubbleEnabled()) {
            this._targetOpacity = 0;
            this.updateOpacity();
            return;
        }

        this.updatePosition();
        this.updateVisibility();
        this.updateOpacity();
        this.updateAnimation();
    };

    Sprite_PlayerBubble.prototype.updatePosition = function() {
        var sprite = this._playerSprite;
        if (!sprite) return;

        this.x = sprite.x;

        var scaleY = sprite.scale.y || 1;
        var charHeight = sprite.patternHeight ? sprite.patternHeight() : 48;
        var realHeight = charHeight * scaleY;

        this.y = sprite.y - realHeight - (this._currentOffsetY * scaleY);
    };

    Sprite_PlayerBubble.prototype.updateVisibility = function() {
        if ($gameMap.isEventRunning()) {
            this._targetOpacity = 0;
            return;
        }
        this._targetOpacity = this.isNearAnyEvent() ? 255 : 0;
    };

    Sprite_PlayerBubble.prototype.hasEmptyContents = function(event) {
        var list = event.list();
        if (!list || list.length === 0) return true;

        for (var i = 0; i < list.length; i++) {
            var code = list[i].code;
            if (code !== 0 && code !== 108 && code !== 408) {
                return false;
            }
        }
        return true;
    };

    Sprite_PlayerBubble.prototype.shouldHideByTrigger = function(event) {
        var empty = this.hasEmptyContents(event);
        var isActionButton = event._trigger === 0;
        return empty && !isActionButton;
    };

    Sprite_PlayerBubble.prototype.hasNoBubbleTag = function(event) {
        var note = event.event().note || '';
        if (note.indexOf('<no bubble>') !== -1) return true;

        var list = event.list();
        if (!list) return false;

        for (var i = 0; i < list.length; i++) {
            var cmd = list[i];
            if (cmd.code === 108 || cmd.code === 408) {
                if (cmd.parameters[0] && cmd.parameters[0].indexOf('<no bubble>') !== -1) {
                    return true;
                }
            }
        }
        return false;
    };

    // Opposite direction
    Sprite_PlayerBubble.prototype.oppositeDirection = function(dirName) {
        switch (dirName.toLowerCase()) {
            case 'down':  return 8;
            case 'left':  return 6;
            case 'right': return 4;
            case 'up':    return 2;
        }
        return 0;
    };

    // Collect all text sources (Note + Comments)
    Sprite_PlayerBubble.prototype.getEventTexts = function(event) {
        var texts = [];
        texts.push(event.event().note || '');

        var list = event.list();
        if (list) {
            for (var i = 0; i < list.length; i++) {
                var cmd = list[i];
                if ((cmd.code === 108 || cmd.code === 408) && cmd.parameters[0]) {
                    texts.push(cmd.parameters[0]);
                }
            }
        }
        return texts;
    };

    // Direction tags
    Sprite_PlayerBubble.prototype.getAllowedDirectionsFromTags = function(event) {
        var texts = this.getEventTexts(event);
        var dirs = [];
        var found = false;
        var regex = /<dir:([^>]+)>/gi;

        for (var t = 0; t < texts.length; t++) {
            var match;
            while ((match = regex.exec(texts[t])) !== null) {
                found = true;
                var parts = match[1].split(/[, ]+/);
                for (var p = 0; p < parts.length; p++) {
                    var d = this.oppositeDirection(parts[p].trim());
                    if (d && dirs.indexOf(d) === -1) {
                        dirs.push(d);
                    }
                }
            }
        }
        return found ? dirs : null;
    };

    Sprite_PlayerBubble.prototype.isDirectionAllowedByTags = function(event) {
        var allowed = this.getAllowedDirectionsFromTags(event);
        if (allowed === null) return true;
        return allowed.indexOf($gamePlayer.direction()) !== -1;
    };

    // Y-offset tag  <bubble y:12>  or  <bubbleY:12>
    Sprite_PlayerBubble.prototype.getOffsetYFromTags = function(event) {
        var texts = this.getEventTexts(event);
        var regex = /<bubble\s*y\s*:\s*(-?\d+)>|<bubbleY\s*:\s*(-?\d+)>/gi;

        for (var t = 0; t < texts.length; t++) {
            var match = regex.exec(texts[t]);
            if (match) {
                return Number(match[1] || match[2]);
            }
        }
        return baseOffsetY; // fallback
    };

    Sprite_PlayerBubble.prototype.isSpecialEvent = function(event) {
        var noGraphic = !event.characterName() || event.characterName() === '';
        var priority = event._priorityType;
        return noGraphic && (priority === 0 || priority === 2);
    };

    Sprite_PlayerBubble.prototype.isNearAnyEvent = function() {
        var player = $gamePlayer;
        var events = $gameMap.events();

        for (var i = 0; i < events.length; i++) {
            var event = events[i];
            if (!event || event._erased) continue;

            if (this.shouldHideByTrigger(event)) continue;
            if (this.hasNoBubbleTag(event)) continue;
            if (!this.isDirectionAllowedByTags(event)) continue;

            if (noteFilter) {
                var note = event.event().note || '';
                if (note.indexOf('<bubble>') === -1) continue;
            }

            var dx = player.x - event.x;
            var dy = player.y - event.y;
            var dist = Math.sqrt(dx * dx + dy * dy);

            var isSpecial = this.isSpecialEvent(event);
            var maxRange = isSpecial ? specialRange : detectRange;

            if (dist > maxRange) continue;

            if (!isSpecial && requireFacing) {
                if (!this.isPlayerFacingEvent(player, event)) continue;
            }

            // Apply this event's Y offset
            this._currentOffsetY = this.getOffsetYFromTags(event);
            this._dirRow = this.directionToRow(player.direction());
            return true;
        }

        // No event nearby → reset to default
        this._currentOffsetY = baseOffsetY;
        return false;
    };

    Sprite_PlayerBubble.prototype.isPlayerFacingEvent = function(player, event) {
        var dx = event.x - player.x;
        var dy = event.y - player.y;

        switch (player.direction()) {
            case 2: return dy > 0 && Math.abs(dx) <= Math.abs(dy);
            case 4: return dx < 0 && Math.abs(dy) <= Math.abs(dx);
            case 6: return dx > 0 && Math.abs(dy) <= Math.abs(dx);
            case 8: return dy < 0 && Math.abs(dx) <= Math.abs(dy);
        }
        return false;
    };

    Sprite_PlayerBubble.prototype.directionToRow = function(dir) {
        switch (dir) {
            case 2: return 0;
            case 4: return 1;
            case 6: return 2;
            case 8: return 3;
        }
        return 0;
    };

    Sprite_PlayerBubble.prototype.updateOpacity = function() {
        if (this.opacity < this._targetOpacity) {
            this.opacity = Math.min(this.opacity + fadeSpeed, this._targetOpacity);
        } else if (this.opacity > this._targetOpacity) {
            this.opacity = Math.max(this.opacity - fadeSpeed, this._targetOpacity);
        }
    };

    Sprite_PlayerBubble.prototype.updateAnimation = function() {
        if (this.opacity <= 0) return;

        this._animCount++;
        if (this._animCount >= animSpeed) {
            this._animCount = 0;
            this._frameIndex = (this._frameIndex + 1) % maxFrames;

            var sx = this._frameIndex * frameWidth;
            var sy = useDirectional ? this._dirRow * frameHeight : 0;
            this.setFrame(sx, sy, frameWidth, frameHeight);
        }
    };

    //=========================================================================
    // Spriteset_Map
    //=========================================================================
    var _Spriteset_Map_createCharacters = Spriteset_Map.prototype.createCharacters;
    Spriteset_Map.prototype.createCharacters = function() {
        _Spriteset_Map_createCharacters.call(this);

        this._playerBubble = new Sprite_PlayerBubble();
        this._tilemap.addChild(this._playerBubble);

        for (var i = 0; i < this._characterSprites.length; i++) {
            if (this._characterSprites[i]._character === $gamePlayer) {
                this._playerBubble._playerSprite = this._characterSprites[i];
                break;
            }
        }
    };

})();