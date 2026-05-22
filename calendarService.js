/**
 * CalendarService — wraps Evolution Data Server (libecal) to return
 * today's events as plain JS objects.
 *
 * Requires: gir1.2-ecalendar-2.0, gir1.2-edataserver-1.2
 *
 * Uses imports.* style for compatibility with GNOME Shell 43+.
 */

const {GLib} = imports.gi;
// Pin versions before first import to avoid ambiguity warnings.
imports.gi.versions['ECal'] = '2.0';
imports.gi.versions['EDataServer'] = '1.2';
const ECal = imports.gi.ECal;
const EDataServer = imports.gi.EDataServer;

const ExtensionUtils = imports.misc.extensionUtils;
const Me = ExtensionUtils.getCurrentExtension();

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function _iCalTimeToMs(icalTime) {
    if (!icalTime || icalTime.is_null_time())
        return null;
    const unix = icalTime.as_timet();
    return unix > 0 ? unix * 1000 : null;
}

function _formatHHMM(ms) {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function _componentToEvent(comp) {
    const summaryText = comp.get_summary();
    const title = summaryText ? (summaryText.get_value() ?? '(No title)') : '(No title)';

    const dtstart = comp.get_dtstart();
    if (!dtstart) return null;

    const startMs = _iCalTimeToMs(dtstart.get_value());
    if (startMs === null) return null;

    const dtend = comp.get_dtend();
    const endMs = dtend ? (_iCalTimeToMs(dtend.get_value()) ?? startMs + 3600000) : startMs + 3600000;

    const location = comp.get_location() ?? '';

    const descList = comp.get_description_list() ?? [];
    const description = descList.map(d => d.get_value() ?? '').join('\n');

    const {extractMeetingUrl} = Me.imports.meetingUrlParser;
    const meetingInfo = extractMeetingUrl(location, description, title);

    return {
        title,
        startMs,
        endMs,
        startHHMM: _formatHHMM(startMs),
        endHHMM: _formatHHMM(endMs),
        joinUrl: meetingInfo?.url ?? null,
        platform: meetingInfo?.platform ?? null,
        isAllDay: dtstart.get_value()?.is_date() ?? false,
    };
}

function _buildTodaySexp() {
    const now = GLib.DateTime.new_now_utc();
    const startOfDay = GLib.DateTime.new_utc(
        now.get_year(), now.get_month(), now.get_day_of_month(), 0, 0, 0.0);
    const endOfDay = GLib.DateTime.new_utc(
        now.get_year(), now.get_month(), now.get_day_of_month(), 23, 59, 59.0);

    const fmt = dt => dt.format('%Y%m%dT%H%M%SZ');
    return `(occur-in-time-range? (make-time "${fmt(startOfDay)}") (make-time "${fmt(endOfDay)}"))`;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

var CalendarService = class CalendarService {
    constructor() {
        this._registry = null;
    }

    /** Open the EDS source registry. Call once before getTodayEvents(). */
    start() {
        try {
            this._registry = EDataServer.SourceRegistry.new_sync(null);
        } catch (_e) {
            this._registry = null;
        }
    }

    /** Release registry reference. */
    stop() {
        this._registry = null;
    }

    /**
     * True when at least one EDS calendar source is configured.
     * Returns false if EDS is unavailable or no accounts are set up (AC6).
     */
    get hasAccounts() {
        if (!this._registry) return false;
        const sources = this._registry.list_sources(EDataServer.SOURCE_EXTENSION_CALENDAR);
        return sources.length > 0;
    }

    /**
     * Return all EDS calendar sources as {uid, displayName} pairs.
     * Used by the preferences panel to build the calendar toggle list.
     */
    listCalendarSources() {
        if (!this._registry) return [];
        return this._registry
            .list_sources(EDataServer.SOURCE_EXTENSION_CALENDAR)
            .map(s => ({uid: s.get_uid(), displayName: s.get_display_name()}));
    }

    /**
     * Fetch today's events from all enabled calendars.
     *
     * @param {string[]} enabledCalendars - UIDs to include; empty = all sources.
     * @param {boolean}  showAllDay       - Whether to include all-day events.
     */
    getTodayEvents(enabledCalendars = [], showAllDay = false) {
        if (!this._registry) return [];

        const sexp = _buildTodaySexp();
        const sources = this._registry.list_sources(EDataServer.SOURCE_EXTENSION_CALENDAR);
        const events = [];

        for (const source of sources) {
            if (enabledCalendars.length > 0 && !enabledCalendars.includes(source.get_uid()))
                continue;

            let client;
            try {
                client = ECal.Client.connect_sync(
                    source, ECal.ClientSourceType.EVENTS, 30, null);
            } catch (_e) {
                continue;
            }

            let components;
            try {
                [, components] = client.get_object_list_as_comps_sync(sexp, null);
            } catch (_e) {
                continue;
            }

            for (const comp of (components ?? [])) {
                const event = _componentToEvent(comp);
                if (event && (showAllDay || !event.isAllDay))
                    events.push(event);
            }
        }

        return events.sort((a, b) => a.startMs - b.startMs);
    }
};
