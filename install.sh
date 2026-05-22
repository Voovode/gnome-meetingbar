#!/usr/bin/env bash
# Install MeetingBar extension for development / manual testing.
# Compiles the GSettings schema and installs to the user extensions dir.

set -euo pipefail

UUID="meetingbar@voovode.gmail.com"
DEST="${HOME}/.local/share/gnome-shell/extensions/${UUID}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> Compiling GSettings schema..."
glib-compile-schemas "${SCRIPT_DIR}/schemas/"

echo "==> Removing old installation at ${DEST} (if any)..."
rm -rf "${DEST}"

echo "==> Copying extension files..."
mkdir -p "${DEST}"
cp -r "${SCRIPT_DIR}"/{metadata.json,extension.js,indicator.js,calendarService.js,meetingUrlParser.js,prefs.js,stylesheet.css,schemas} "${DEST}/"

echo "==> Validating..."
if gnome-extensions help validate &>/dev/null 2>&1; then
    gnome-extensions validate "${DEST}" && echo "    validation: OK"
else
    echo "    gnome-extensions validate not available on this version ($(gnome-extensions version)); skipping."
    echo "    Run on a GNOME Shell 44+ machine for authoritative validation."
fi

echo ""
echo "Done. Enable with:"
echo "  gnome-extensions enable ${UUID}"
echo ""
echo "On Wayland, run a nested shell for testing:"
echo "  dbus-run-session -- gnome-shell --nested --wayland"
