#!/usr/bin/env bash
# Install MeetingBar extension for development / manual testing.
# Uses gnome-extensions install (D-Bus) so the shell picks it up without logout.

set -euo pipefail

UUID="meetingbar@voovode.gmail.com"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUNDLE="/tmp/${UUID}.zip"

echo "==> Compiling GSettings schema..."
glib-compile-schemas "${SCRIPT_DIR}/schemas/"

echo "==> Packing extension bundle..."
rm -f "${BUNDLE}"
cd "${SCRIPT_DIR}"
zip -q "${BUNDLE}" \
    metadata.json extension.js indicator.js \
    calendarService.js meetingUrlParser.js \
    prefs.js stylesheet.css \
    schemas/org.gnome.shell.extensions.meetingbar.gschema.xml \
    schemas/gschemas.compiled
echo "    bundle: ${BUNDLE}"

echo "==> Installing via gnome-extensions install..."
gnome-extensions install --force "${BUNDLE}"
echo "    installed."

echo "==> Validating..."
if gnome-extensions help validate &>/dev/null 2>&1; then
    gnome-extensions validate "${HOME}/.local/share/gnome-shell/extensions/${UUID}" && echo "    validation: OK"
else
    echo "    gnome-extensions validate not available ($(gnome-extensions version)); skipping."
    echo "    Run on a GNOME Shell 44+ machine for authoritative validation."
fi

echo ""
echo "Done. Enable with:"
echo "  gnome-extensions enable ${UUID}"
echo ""
echo "If 'does not exist' — log out/in once (Wayland) or run Alt+F2 → r (X11)"
echo "to let GNOME Shell rescan extensions, then enable."
echo ""
echo "For faster iteration on Wayland, use a nested shell:"
echo "  dbus-run-session -- gnome-shell --nested --wayland"
