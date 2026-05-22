/**
 * MeetingBar Preferences — compatible with GNOME Shell 43+ (libadwaita 1.2+).
 *
 * Uses Adw.ActionRow + Gtk suffix widgets instead of Adw.SpinRow / Adw.SwitchRow
 * which were only added in libadwaita 1.4 (GNOME 45).
 *
 * Accessible via GNOME Extensions app or the "Preferences" menu item in the
 * panel popover (ExtensionUtils.openPreferences()).
 */

const {Adw, Gtk, Gio} = imports.gi;
const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();

function init() {
    // Nothing needed.
}

function buildPrefsWidget() {
    const settings = ExtensionUtils.getSettings();
    const page = new Adw.PreferencesPage();

    // -----------------------------------------------------------------------
    // Behaviour group
    // -----------------------------------------------------------------------
    const behaviourGroup = new Adw.PreferencesGroup({title: 'Behaviour'});
    page.add(behaviourGroup);

    // Refresh interval — ActionRow + SpinButton suffix
    const refreshRow = new Adw.ActionRow({
        title: 'Refresh interval',
        subtitle: 'How often to poll for calendar changes (seconds)',
    });
    const spin = new Gtk.SpinButton({
        adjustment: new Gtk.Adjustment({
            lower: 10,
            upper: 600,
            step_increment: 10,
            page_increment: 30,
            value: settings.get_int('refresh-interval'),
        }),
        valign: Gtk.Align.CENTER,
    });
    settings.bind('refresh-interval', spin, 'value', Gio.SettingsBindFlags.DEFAULT);
    refreshRow.add_suffix(spin);
    refreshRow.activatable_widget = spin;
    behaviourGroup.add(refreshRow);

    // Show all-day events — ActionRow + Switch suffix
    const allDayRow = new Adw.ActionRow({
        title: 'Show all-day events',
        subtitle: 'Include all-day events in the meeting list',
    });
    const allDayToggle = new Gtk.Switch({valign: Gtk.Align.CENTER});
    settings.bind('show-all-day-events', allDayToggle, 'active', Gio.SettingsBindFlags.DEFAULT);
    allDayRow.add_suffix(allDayToggle);
    allDayRow.activatable_widget = allDayToggle;
    behaviourGroup.add(allDayRow);

    // -----------------------------------------------------------------------
    // Calendars group
    // -----------------------------------------------------------------------
    const calGroup = new Adw.PreferencesGroup({
        title: 'Visible calendars',
        description: 'Choose which Evolution Data Server calendars to display. ' +
            'When none are selected, all calendars are shown.',
    });
    page.add(calGroup);

    _populateCalendars(calGroup, settings);

    return page;
}

function _populateCalendars(group, settings) {
    let sources = [];
    try {
        const {CalendarService} = Me.imports.calendarService;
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
    const allEnabled = enabledUids.size === 0;

    for (const {uid, displayName} of sources) {
        const row = new Adw.ActionRow({title: displayName});
        const toggle = new Gtk.Switch({valign: Gtk.Align.CENTER});
        toggle.active = allEnabled || enabledUids.has(uid);

        toggle.connect('notify::active', () => {
            const current = new Set(settings.get_strv('enabled-calendars'));

            if (toggle.active) {
                current.add(uid);
            } else {
                // If currently in "all enabled" mode, seed with every uid except this one.
                if (current.size === 0) {
                    for (const src of sources)
                        current.add(src.uid);
                }
                current.delete(uid);
            }

            // Collapse back to "all" (empty array) when every source is checked.
            if (current.size === sources.length)
                settings.set_strv('enabled-calendars', []);
            else
                settings.set_strv('enabled-calendars', [...current]);
        });

        row.add_suffix(toggle);
        row.activatable_widget = toggle;
        group.add(row);
    }
}
