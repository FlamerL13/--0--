/*:
 * @plugindesc Adds an "Uncensored Content" option to the Options menu.
 * @author ChatGPT
 *
 * @help
 * ============================================================
 * Plugin Commands:
 * ============================================================
 *
 * Uncensor ON
 * Uncensor OFF
 * Uncensor TOGGLE
 *
 * Script:
 *
 * ConfigManager.uncensored
 *
 * Returns:
 * true  = enabled
 * false = disabled
 *
 */

(function() {

    ConfigManager.uncensored = false;

    const _ConfigManager_makeData = ConfigManager.makeData;
    ConfigManager.makeData = function() {
        const config = _ConfigManager_makeData.call(this);
        config.uncensored = this.uncensored;
        return config;
    };

    const _ConfigManager_applyData = ConfigManager.applyData;
    ConfigManager.applyData = function(config) {
        _ConfigManager_applyData.call(this, config);
        this.uncensored = this.readFlag(config, "uncensored");
    };

    const _Window_Options_addGeneralOptions =
        Window_Options.prototype.addGeneralOptions;

    Window_Options.prototype.addGeneralOptions = function() {
        _Window_Options_addGeneralOptions.call(this);
        this.addCommand("Uncensored Content", "uncensored");
    };

    const _Game_Interpreter_pluginCommand =
        Game_Interpreter.prototype.pluginCommand;

    Game_Interpreter.prototype.pluginCommand = function(command, args) {
        _Game_Interpreter_pluginCommand.call(this, command, args);

        if (command === "Uncensor") {

            switch ((args[0] || "").toUpperCase()) {

                case "ON":
                    ConfigManager.uncensored = true;
                    ConfigManager.save();
                    break;

                case "OFF":
                    ConfigManager.uncensored = false;
                    ConfigManager.save();
                    break;

                case "TOGGLE":
                    ConfigManager.uncensored = !ConfigManager.uncensored;
                    ConfigManager.save();
                    break;
            }
        }
    };
})();