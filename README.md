# MeetingBar for GNOME Shell

A GNOME Shell 43+ extension that puts your next meeting in the top bar with a one-click join button — inspired by [MeetingBar](https://github.com/leits/MeetingBar) on macOS.

## Features

- Persistent top-bar indicator: event title + countdown ("Team standup · in 5m")
- Popover listing today's remaining events with title and start time
- **Join** button for Google Meet, Zoom, Microsoft Teams, and Jitsi (detected from event location / description)
- Preferences: refresh interval, per-calendar toggles, show/hide all-day events
- Graceful "No accounts" placeholder when GNOME Online Accounts is not configured
- Zero external runtime dependencies — pure GJS + Evolution Data Server

## Requirements

| Requirement | Debian/Ubuntu | Fedora/RHEL |
|-------------|---------------|-------------|
| GNOME Shell 43+ | — | — |
| EDS GIR — calendar client | `gir1.2-ecal-2.0` | `evolution-data-server` |
| EDS GIR — source registry | `gir1.2-edataserver-1.2` | `evolution-data-server` |

> **Note:** The EDS runtime (`evolution-data-server`) is usually pre-installed on GNOME desktops, but the GObject introspection typelibs are shipped as separate packages and are often missing on minimal installs. If you see _"Typelib file for namespace 'ECal', version '2.0' not found"_ in the Extensions window, install the packages above.

GNOME Online Accounts must have at least one Google Calendar or CalDAV account configured for live calendar data.

## Install (development)

```bash
# Install GIR typelib dependencies (Debian/Ubuntu)
sudo apt install gir1.2-ecal-2.0 gir1.2-edataserver-1.2

# Fedora / RHEL
sudo dnf install evolution-data-server

bash install.sh
gnome-extensions enable meetingbar@voovode.gmail.com
```

On **Wayland** (recommended for development iteration):

```bash
dbus-run-session -- gnome-shell --nested --wayland
```

On **X11** you can reload the shell without logging out:

```
Alt+F2 → r → Enter
```

## Packaging (extensions.gnome.org)

```bash
gnome-extensions pack . --extra-source=calendarService.js \
  --extra-source=indicator.js --extra-source=meetingUrlParser.js \
  --extra-source=prefs.js --extra-source=stylesheet.css
```

## Project structure

```
meetingbar@voovode.gmail.com/
├── metadata.json          # Extension manifest (UUID, shell-version, schema id)
├── extension.js           # enable() / disable() lifecycle
├── indicator.js           # PanelMenu.Button — panel label + popup event list
├── calendarService.js     # EDS wrapper — fetches and normalises today's events
├── meetingUrlParser.js    # Regex-based video-call URL extractor
├── prefs.js               # Adw.PreferencesWindow — settings UI
├── stylesheet.css         # Optional styling
└── schemas/
    └── org.gnome.shell.extensions.meetingbar.gschema.xml
```

## Known limitations (v1)

- All-day event detection is heuristic (checks `isDate` flag on DTSTART).
- Jitsi self-hosted instances are detected only when "jitsi" appears in the hostname.
- `enabled-calendars` in preferences requires EDS to be running at prefs-open time.
- Notification/reminder popups are deferred to v2.
