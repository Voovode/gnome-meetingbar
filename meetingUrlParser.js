// Detects video-call join URLs from calendar event text fields.
// Uses var exports for compatibility with the GJS imports.* module system (GS 43+).

const PATTERNS = [
    // Google Meet
    {platform: 'meet', re: /https?:\/\/meet\.google\.com\/[a-z0-9][-a-z0-9]*(?:-[a-z0-9]+){2}(?:[?#][^\s<>)]*)?/i},
    // Zoom (standard and vanity)
    {platform: 'zoom', re: /https?:\/\/(?:[a-z0-9-]+\.)?zoom\.us\/(?:j|s|my)\/[^\s<>)]+/i},
    // Microsoft Teams (classic + new)
    {platform: 'teams', re: /https?:\/\/teams\.microsoft\.com\/l\/meetup-join\/[^\s<>)]+/i},
    {platform: 'teams', re: /https?:\/\/teams\.live\.com\/meet\/[^\s<>)]+/i},
    // Jitsi Meet (public + self-hosted containing "jitsi" in hostname)
    {platform: 'jitsi', re: /https?:\/\/meet\.jit\.si\/[^\s<>)]+/i},
    {platform: 'jitsi', re: /https?:\/\/[a-z0-9.-]*jitsi[a-z0-9.-]*\/[^\s<>)]+/i},
];

/**
 * Scan one or more text strings for the first recognisable video-call URL.
 * @param {...(string|null|undefined)} texts
 * @returns {{platform: string, url: string}|null}
 */
var extractMeetingUrl = function (...texts) {
    const combined = texts.filter(Boolean).join(' ');
    for (const {platform, re} of PATTERNS) {
        const m = combined.match(re);
        if (m)
            return {platform, url: m[0].replace(/[>)]+$/, '')};
    }
    return null;
};
