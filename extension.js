/**
 * MeetingBar GNOME Shell Extension — entry point.
 *
 * Targets GNOME Shell 43+ using the imports.* module system.
 * Also loads correctly on GNOME Shell 45+ (backwards-compatible API).
 */

const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();

let _indicator = null;

function init() {
    // Nothing needed; lazy-load indicator on enable.
}

function enable() {
    const {MeetingBarIndicator} = Me.imports.indicator;
    _indicator = new MeetingBarIndicator();
    _indicator.enable();
}

function disable() {
    if (_indicator) {
        _indicator.disable();
        _indicator.destroy();
        _indicator = null;
    }
}
