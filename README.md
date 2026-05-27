# MeetingBar for GNOME Shell

> A GNOME Shell extension that puts your next meeting in the top bar with a one-click join button — inspired by [MeetingBar](https://github.com/leits/MeetingBar) on macOS.

![GNOME Shell 43–48](https://img.shields.io/badge/GNOME%20Shell-43%E2%80%9348-4A86CF?logo=gnome&logoColor=white)
![GJS — no npm](https://img.shields.io/badge/runtime-GJS%20%2B%20EDS-blue)
![Zero external deps](https://img.shields.io/badge/dependencies-none-brightgreen)

---

## Features

- **Top-bar indicator** — shows the next meeting title and a live countdown: `Team standup · in 5m`
- **Panel popover** — click the indicator to see all remaining events for today, each with its start time
- **One-click join** — detects and opens video-call links for Google Meet, Zoom, Microsoft Teams, and Jitsi
- **Per-calendar filtering** — choose exactly which Evolution Data Server calendars to show; unchecked calendars are hidden everywhere
- **Configurable refresh interval** — poll EDS every 10–600 seconds (default: 60 s)
- **All-day event toggle** — hide or show all-day entries in the meeting list
- **"No accounts" placeholder** — graceful message when GNOME Online Accounts has no calendar configured
- **Zero external runtime dependencies** — pure GJS + Evolution Data Server; no npm, no Python, no daemons

### Supported video-call platforms

| Platform | Detection |
|---|---|
| Google Meet | `meet.google.com/…` links in location / description |
| Zoom | `zoom.us/j/…`, `zoom.us/s/…`, vanity links |
| Microsoft Teams | `teams.microsoft.com` (classic) + `teams.live.com` (new Teams) |
| Jitsi | `meet.jit.si` and any self-hosted instance with "jitsi" in the hostname |

---

## Requirements

| Component | Debian / Ubuntu | Fedora / RHEL |
|---|---|---|
| GNOME Shell 43 – 48 | — | — |
| EDS calendar client (GIR) | `gir1.2-ecal-2.0` | `evolution-data-server` |
| EDS source registry (GIR) | `gir1.2-edataserver-1.2` | `evolution-data-server` |

> **Tip:** The EDS runtime is pre-installed on most GNOME desktops, but the GObject introspection typelibs may be missing on minimal installs. If the extension fails to load with _"Typelib file for namespace 'ECal', version '2.0' not found"_, install the packages above.

GNOME Online Accounts must have at least one Google Calendar or CalDAV account configured for live event data.

---

## Installation

### From GNOME Extensions website (recommended)

_Coming soon_ — the extension is being prepared for submission to [extensions.gnome.org](https://extensions.gnome.org).

### Manual / development install

```bash
# 1. Install GIR typelib dependencies

# Debian / Ubuntu
sudo apt install gir1.2-ecal-2.0 gir1.2-edataserver-1.2

# Fedora / RHEL
sudo dnf install evolution-data-server

# 2. Clone and install
git clone https://github.com/voovode/gnome-meetingbar.git
cd gnome-meetingbar
bash install.sh
```

The installer automatically detects your GNOME Shell version and bundles the correct variant:

| Shell version | Module system | Source directory |
|---|---|---|
| 43 – 44 | Legacy `imports.*` | Root JS files |
| 45+ | ESM `import`/`export` | `shell45/` |

After installation the script attempts to enable the extension automatically. If GNOME says the extension "does not exist", log out and back in (Wayland) or press `Alt+F2 → r → Enter` (X11) to let the shell rescan extensions, then enable again.

### Development iteration (Wayland nested shell)

```bash
dbus-run-session -- gnome-shell --nested --wayland
```

Rerun `install.sh` and restart the nested shell to pick up JS changes without touching your main session.

### X11 reload (no logout)

```
Alt+F2 → r → Enter
```

---

## Configuration

Open the **Preferences** window from the extension's panel popover, or via:

```bash
gnome-extensions prefs meetingbar@voovode.gmail.com
```

| Setting | Default | Description |
|---|---|---|
| Refresh interval | 60 s | How often to poll EDS for calendar changes (10–600 s) |
| Show all-day events | Off | Include all-day entries in the meeting list |
| Visible calendars | All | Per-calendar toggles; empty selection shows all |

---

## Project structure

```
meetingbar@voovode.gmail.com/
├── metadata.json          # Extension manifest (UUID, shell-version, schema id)
├── extension.js           # enable() / disable() — legacy imports.* (Shell 43-44)
├── indicator.js           # PanelMenu.Button — legacy (Shell 43-44)
├── calendarService.js     # EDS wrapper — legacy (Shell 43-44)
├── meetingUrlParser.js    # URL extractor — legacy (Shell 43-44)
├── prefs.js               # Preferences — legacy (Shell 43-44)
├── shell45/               # ESM variants for GNOME Shell 45+
│   ├── extension.js
│   ├── indicator.js
│   ├── calendarService.js
│   ├── meetingUrlParser.js
│   └── prefs.js
├── stylesheet.css         # Panel indicator styling (shared)
├── install.sh             # Version-aware installer
└── schemas/
    └── org.gnome.shell.extensions.meetingbar.gschema.xml
```

### How it works

1. `calendarService.js` opens an EDS client via `ECal.ClientSourceType.EVENTS`, queries all enabled sources for events starting between midnight and 23:59 today, and sorts them by DTSTART.
2. `indicator.js` polls the service on a GLib timeout, updates the panel label with the next upcoming event title + countdown, and populates the popover list.
3. `meetingUrlParser.js` scans each event's `location` and `description` fields with a set of platform-specific regexes; the first match drives the **Join** button URL.
4. Preferences are stored in GSettings (`org.gnome.shell.extensions.meetingbar`) and bound directly to the UI widgets via `Gio.Settings.bind`.

---

## Packaging for extensions.gnome.org

For GNOME Shell 45+ (ESM):

```bash
gnome-extensions pack shell45/ \
  --extra-source=calendarService.js \
  --extra-source=indicator.js \
  --extra-source=meetingUrlParser.js \
  --extra-source=prefs.js \
  --extra-source=../stylesheet.css
```

For GNOME Shell 43-44 (legacy), pack from the repository root as before.

---

## Known limitations

- All-day event detection relies on the `isDate` flag of the DTSTART component rather than parsing duration.
- Jitsi self-hosted instances are only detected when `"jitsi"` appears in the hostname.
- The `enabled-calendars` preference requires EDS to be running at the time the preferences window is opened.
- Notification / reminder pop-ups are not yet implemented.

---

## Contributing

Issues and pull requests are welcome. The extension targets GNOME Shell 43+ and must stay dependency-free (pure GJS + system GIR libraries).
