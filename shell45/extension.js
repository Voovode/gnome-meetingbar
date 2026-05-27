import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {MeetingBarIndicator} from './indicator.js';

export default class MeetingBarExtension extends Extension {
    enable() {
        this._indicator = new MeetingBarIndicator(this);
        this._indicator.enable();
    }

    disable() {
        if (this._indicator) {
            this._indicator.disable();
            this._indicator.destroy();
            this._indicator = null;
        }
    }
}
