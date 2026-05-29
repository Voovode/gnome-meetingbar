const PATTERNS = [
    {platform: 'meet', re: /https?:\/\/meet\.google\.com\/[a-z0-9][-a-z0-9]*(?:-[a-z0-9]+){2}(?:[?#][^\s<>)]*)?/i},
    {platform: 'zoom', re: /https?:\/\/(?:[a-z0-9-]+\.)?zoom\.us\/(?:j|s|my)\/[^\s<>)]+/i},
    {platform: 'teams', re: /https?:\/\/teams\.microsoft\.com\/l\/meetup-join\/[^\s<>)]+/i},
    {platform: 'teams', re: /https?:\/\/teams\.live\.com\/meet\/[^\s<>)]+/i},
    {platform: 'jitsi', re: /https?:\/\/meet\.jit\.si\/[^\s<>)]+/i},
    {platform: 'jitsi', re: /https?:\/\/[a-z0-9.-]*jitsi[a-z0-9.-]*\/[^\s<>)]+/i},
];

export function extractMeetingUrl(...texts) {
    const combined = texts.filter(Boolean).join(' ');
    for (const {platform, re} of PATTERNS) {
        const m = combined.match(re);
        if (m)
            return {platform, url: m[0].replace(/[>)]+$/, '')};
    }
    return null;
}
