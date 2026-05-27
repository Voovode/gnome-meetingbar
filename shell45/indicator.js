import GObject from 'gi://GObject';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {CalendarService} from './calendarService.js';

function _countdown(startMs) {
    const diffMs = startMs - Date.now();
    const diffMins = Math.round(diffMs / 60000);
    if (diffMins <= 0) return 'Now';
    if (diffMins < 60) return `in ${diffMins}m`;
    const h = Math.floor(diffMins / 60);
    const m = diffMins % 60;
    return m > 0 ? `in ${h}h ${m}m` : `in ${h}h`;
}

const EventMenuItem = GObject.registerClass(
class EventMenuItem extends PopupMenu.PopupBaseMenuItem {
    _init(event) {
        super._init({
            reactive: !!event.joinUrl,
            can_focus: !!event.joinUrl,
            style_class: 'meetingbar-event-item',
        });
        this._event = event;

        const box = new St.BoxLayout({
            x_expand: true,
            vertical: false,
            style_class: 'meetingbar-event-box',
        });

        const timeLabel = new St.Label({
            text: event.startHHMM,
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'meetingbar-event-time',
        });
        box.add_child(timeLabel);

        const titleLabel = new St.Label({
            text: event.title,
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'meetingbar-event-title',
        });
        titleLabel.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        box.add_child(titleLabel);

        if (event.joinUrl) {
            const joinBtn = new St.Button({
                label: 'Join',
                style_class: 'meetingbar-join-button',
                reactive: true,
                can_focus: true,
                y_align: Clutter.ActorAlign.CENTER,
            });
            joinBtn.connect('clicked', () => this.activate(Clutter.get_current_event()));
            box.add_child(joinBtn);
        }

        this.add_child(box);
    }

    activate(event) {
        if (this._event.joinUrl) {
            try {
                Gio.AppInfo.launch_default_for_uri(this._event.joinUrl, null);
            } catch (_e) {
                // URI handler may be absent
            }
        }
        super.activate(event);
    }
});

export const MeetingBarIndicator = GObject.registerClass(
class MeetingBarIndicator extends PanelMenu.Button {
    _init(ext) {
        super._init(0.0, 'MeetingBar', false);
        this._ext = ext;
        this._settings = null;
        this._calService = null;
        this._refreshTimer = null;
        this._events = [];
        this._eventSection = null;
        this._settingsChangedId = 0;
    }

    enable() {
        this._settings = this._ext.getSettings();
        this._calService = new CalendarService();
        this._calService.start();

        const box = new St.BoxLayout({style_class: 'meetingbar-panel-box'});

        const icon = new St.Icon({
            icon_name: 'x-office-calendar-symbolic',
            style_class: 'system-status-icon meetingbar-icon',
        });
        box.add_child(icon);

        this._panelLabel = new St.Label({
            text: '…',
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'meetingbar-panel-label',
        });
        box.add_child(this._panelLabel);
        this.add_child(box);

        this._eventSection = new PopupMenu.PopupMenuSection();
        this.menu.addMenuItem(this._eventSection);
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        const uuid = this._ext.metadata.uuid;
        const prefsItem = new PopupMenu.PopupMenuItem('Preferences');
        prefsItem.connect('activate', () => {
            Gio.DBus.session.call(
                'org.gnome.Shell.Extensions',
                '/org/gnome/Shell/Extensions',
                'org.gnome.Shell.Extensions',
                'OpenExtensionPrefs',
                new GLib.Variant('(ssa{sv})', [uuid, '', {}]),
                null,
                Gio.DBusCallFlags.NONE,
                -1,
                null, null);
        });
        this.menu.addMenuItem(prefsItem);

        this._settingsChangedId = this._settings.connect('changed', (_s, key) => {
            if (['refresh-interval', 'enabled-calendars', 'show-all-day-events'].includes(key))
                this._scheduleRefresh();
        });

        Main.panel.addToStatusArea('meetingbar', this);
        this._refresh();
        this._scheduleRefresh();
    }

    disable() {
        if (this._refreshTimer) {
            GLib.source_remove(this._refreshTimer);
            this._refreshTimer = null;
        }
        if (this._settingsChangedId) {
            this._settings?.disconnect(this._settingsChangedId);
            this._settingsChangedId = 0;
        }
        this._calService?.stop();
        this._calService = null;
        this._settings = null;
        this._eventSection = null;
    }

    _scheduleRefresh() {
        if (this._refreshTimer) {
            GLib.source_remove(this._refreshTimer);
            this._refreshTimer = null;
        }
        const intervalMs = (this._settings?.get_int('refresh-interval') ?? 60) * 1000;
        this._refreshTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, intervalMs, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _refresh() {
        if (!this._calService) return;

        const enabledCalendars = this._settings?.get_strv('enabled-calendars') ?? [];
        const showAllDay = this._settings?.get_boolean('show-all-day-events') ?? false;
        this._events = this._calService.getTodayEvents(enabledCalendars, showAllDay);

        this._updatePanelLabel();
        this._updateEventSection();
    }

    _updatePanelLabel() {
        if (!this._calService.hasAccounts) {
            this._panelLabel.text = 'No accounts';
            return;
        }

        const now = Date.now();
        const next = this._events.find(e => e.endMs > now);
        if (!next) {
            this._panelLabel.text = 'No meetings';
            return;
        }

        const isOngoing = next.startMs <= now;
        const countdown = isOngoing ? 'Now' : _countdown(next.startMs);
        const titleMax = 22;
        const title = next.title.length > titleMax
            ? `${next.title.slice(0, titleMax - 1)}…`
            : next.title;

        this._panelLabel.text = `${title} · ${countdown}`;
    }

    _updateEventSection() {
        this._eventSection.removeAll();

        if (!this._calService.hasAccounts) {
            this._eventSection.addMenuItem(new PopupMenu.PopupMenuItem(
                'No calendar accounts configured',
                {reactive: false}));
            return;
        }

        const now = Date.now();
        const remaining = this._events.filter(e => e.endMs > now);

        if (remaining.length === 0) {
            this._eventSection.addMenuItem(new PopupMenu.PopupMenuItem(
                'No more meetings today',
                {reactive: false}));
            return;
        }

        for (const event of remaining)
            this._eventSection.addMenuItem(new EventMenuItem(event));
    }
});
