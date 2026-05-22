/**
 * MeetingBar Preferences — GNOME Shell 45+ (Adwaita-based).
 *
 * Accessible via GNOME Extensions app or the "Preferences" menu item
 * in the panel popover.
 */

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/shell/extensions/prefs.js';
import {CalendarService} from './calendarService.js';

export default class MeetingBarPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        // -----------------------------------------------------------------------
        // Page: General
        // -----------------------------------------------------------------------
        const generalPage = new Adw.PreferencesPage({
            title: 'General',
            icon_name: 'preferences-system-symbolic',
        });
        window.add(generalPage);

        // Behaviour group
        const behaviourGroup = new Adw.PreferencesGroup({title: 'Behaviour'});
        generalPage.add(behaviourGroup);

        // Refresh interval
        const refreshRow = new Adw.SpinRow({
            title: 'Refresh interval',
            subtitle: 'How often to poll for calendar changes (seconds)',
            adjustment: new Gtk.Adjustment({
                lower: 10,
                upper: 600,
                step_increment: 10,
                page_increment: 30,
                value: settings.get_int('refresh-interval'),
            }),
        });
        settings.bind('refresh-interval', refreshRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        behaviourGroup.add(refreshRow);

        // Show all-day events
        const allDayRow = new Adw.SwitchRow({
            title: 'Show all-day events',
            subtitle: 'Include all-day events in the meeting list',
        });
        settings.bind('show-all-day-events', allDayRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        behaviourGroup.add(allDayRow);

        // -----------------------------------------------------------------------
        // Page: Calendars
        // -----------------------------------------------------------------------
        const calPage = new Adw.PreferencesPage({
            title: 'Calendars',
            icon_name: 'x-office-calendar-symbolic',
        });
        window.add(calPage);

        const calGroup = new Adw.PreferencesGroup({
            title: 'Visible calendars',
            description: 'Choose which Evolution Data Server calendars to display. '
                + 'When none are selected, all calendars are shown.',
        });
        calPage.add(calGroup);

        this._populateCalendars(calGroup, settings);
    }

    _populateCalendars(group, settings) {
        // Load calendar sources on the main thread (prefs runs in its own process,
        // so sync EDS calls are acceptable here).
        let sources;
        try {
            const svc = new CalendarService();
            svc.start();
            sources = svc.listCalendarSources();
            svc.stop();
        } catch (_e) {
            sources = [];
        }

        if (sources.length === 0) {
            group.add(new Adw.ActionRow({
                title: 'No calendars found',
                subtitle: 'Configure accounts in GNOME Online Accounts, then reopen preferences.',
            }));
            return;
        }

        const enabledUids = new Set(settings.get_strv('enabled-calendars'));
        // Empty set means "all enabled"
        const allEnabled = enabledUids.size === 0;

        for (const {uid, displayName} of sources) {
            const row = new Adw.SwitchRow({title: displayName});
            row.active = allEnabled || enabledUids.has(uid);

            row.connect('notify::active', () => {
                const current = new Set(settings.get_strv('enabled-calendars'));

                if (row.active) {
                    current.add(uid);
                } else {
                    // If we're disabling one and currently in "all enabled" mode,
                    // seed the list with every uid except this one.
                    if (current.size === 0) {
                        for (const src of sources)
                            current.add(src.uid);
                    }
                    current.delete(uid);
                }

                // If every source is checked, collapse back to "all" (empty array)
                if (current.size === sources.length)
                    settings.set_strv('enabled-calendars', []);
                else
                    settings.set_strv('enabled-calendars', [...current]);
            });

            group.add(row);
        }
    }
}
