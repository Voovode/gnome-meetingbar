#!/usr/bin/env bash
# Install MeetingBar extension for the running GNOME Shell version.
#
# Detects the GNOME Shell major version and bundles the appropriate variant:
#   - Shell 43-44: legacy imports.* modules (root JS files)
#   - Shell 45+:   ESM modules (shell45/ directory)
#
# Uses gnome-extensions install (D-Bus) so the shell picks it up without logout.

set -euo pipefail

UUID="meetingbar@voovode.gmail.com"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUNDLE="/tmp/${UUID}.zip"

# ---------------------------------------------------------------------------
# Detect GNOME Shell version
# ---------------------------------------------------------------------------

if ! command -v gnome-shell &>/dev/null; then
    echo "ERROR: gnome-shell not found. Is GNOME Shell installed?" >&2
    exit 1
fi

GNOME_FULL=$(gnome-shell --version 2>/dev/null || true)
GNOME_MAJOR=$(echo "$GNOME_FULL" | grep -oP '\d+' | head -1)

if [[ -z "$GNOME_MAJOR" ]]; then
    echo "ERROR: Could not determine GNOME Shell version." >&2
    exit 1
fi

echo "==> Detected $GNOME_FULL (major: $GNOME_MAJOR)"

if [[ "$GNOME_MAJOR" -lt 43 ]]; then
    echo "ERROR: GNOME Shell $GNOME_MAJOR is not supported (minimum: 43)." >&2
    exit 1
fi

# ---------------------------------------------------------------------------
# Select source variant
# ---------------------------------------------------------------------------

if [[ "$GNOME_MAJOR" -ge 45 ]]; then
    VARIANT="esm"
    JS_DIR="${SCRIPT_DIR}/shell45"
    SHELL_VERSIONS='["45","46","47","48"]'
    echo "    variant: ESM (Shell 45+)"
else
    VARIANT="legacy"
    JS_DIR="${SCRIPT_DIR}"
    SHELL_VERSIONS='["43","44"]'
    echo "    variant: legacy imports (Shell 43-44)"
fi

# ---------------------------------------------------------------------------
# Compile schemas
# ---------------------------------------------------------------------------

echo "==> Compiling GSettings schema..."
glib-compile-schemas "${SCRIPT_DIR}/schemas/"

# ---------------------------------------------------------------------------
# Generate metadata.json for the target shell version
# ---------------------------------------------------------------------------

STAGING=$(mktemp -d)
trap 'rm -rf "${STAGING}"' EXIT

cat > "${STAGING}/metadata.json" <<METAEOF
{
  "name": "MeetingBar",
  "description": "Top-bar meeting indicator with one-click join for Google Meet, Zoom, Teams, and Jitsi — powered by GNOME Online Accounts / Evolution Data Server.",
  "uuid": "${UUID}",
  "version": 2,
  "shell-version": ${SHELL_VERSIONS},
  "url": "https://github.com/voovode/gnome-meetingbar",
  "settings-schema": "org.gnome.shell.extensions.meetingbar",
  "gettext-domain": "meetingbar"
}
METAEOF

# ---------------------------------------------------------------------------
# Pack extension bundle
# ---------------------------------------------------------------------------

echo "==> Packing extension bundle (${VARIANT})..."
rm -f "${BUNDLE}"

cp "${JS_DIR}/extension.js"       "${STAGING}/"
cp "${JS_DIR}/indicator.js"       "${STAGING}/"
cp "${JS_DIR}/calendarService.js" "${STAGING}/"
cp "${JS_DIR}/meetingUrlParser.js" "${STAGING}/"
cp "${JS_DIR}/prefs.js"           "${STAGING}/"
cp "${SCRIPT_DIR}/stylesheet.css" "${STAGING}/"
cp -r "${SCRIPT_DIR}/schemas"     "${STAGING}/"

cd "${STAGING}"
zip -q "${BUNDLE}" \
    metadata.json extension.js indicator.js \
    calendarService.js meetingUrlParser.js \
    prefs.js stylesheet.css \
    schemas/org.gnome.shell.extensions.meetingbar.gschema.xml \
    schemas/gschemas.compiled

echo "    bundle: ${BUNDLE}"

# ---------------------------------------------------------------------------
# Install
# ---------------------------------------------------------------------------

echo "==> Installing via gnome-extensions install..."
gnome-extensions install --force "${BUNDLE}"
echo "    installed."

# ---------------------------------------------------------------------------
# Validate (Shell 44+ only)
# ---------------------------------------------------------------------------

echo "==> Validating..."
if gnome-extensions help validate &>/dev/null 2>&1; then
    gnome-extensions validate "${HOME}/.local/share/gnome-shell/extensions/${UUID}" && echo "    validation: OK"
else
    echo "    gnome-extensions validate not available ($(gnome-extensions version)); skipping."
fi

# ---------------------------------------------------------------------------
# Enable
# ---------------------------------------------------------------------------

echo "==> Enabling extension..."
if gnome-extensions enable "${UUID}" 2>/dev/null; then
    echo "    enabled."
else
    echo "    Could not enable automatically."
    echo "    Enable with:  gnome-extensions enable ${UUID}"
    echo ""
    echo "    If 'does not exist' — log out/in once (Wayland) or run Alt+F2 → r (X11)"
    echo "    to let GNOME Shell rescan extensions, then enable."
fi

echo ""
echo "Done (${VARIANT} variant for GNOME Shell ${GNOME_MAJOR})."
echo ""
echo "For faster iteration on Wayland, use a nested shell:"
echo "  dbus-run-session -- gnome-shell --nested --wayland"
