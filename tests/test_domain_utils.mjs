import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  YOUTUBE_DOMAINS,
  buildPacScript,
  compareSemver,
  extractRootDomain,
  findMatchingRule,
  getActiveRules,
  hostMatchesRule,
  normalizeHostname,
  parseGitHubRepoUrl,
} from '../src/shared/domain-utils.js';
import {
  ANALYTICS_AND_AD_ROOTS,
  BUNDLE_SERVICE_COUNT,
  GIANT_SHARED_ROOTS,
  SERVICE_BUNDLES,
  lookupOfflineBundle,
  sanitizeDiscoveredHosts,
} from '../src/shared/domain-bundles.js';
import { DEFAULT_STATE } from '../src/shared/storage.js';

// 1. Domain normalization & root extraction
assert.equal(normalizeHostname('https://www.rutracker.org/forum/index.php'), 'www.rutracker.org');
assert.equal(extractRootDomain('https://www.rutracker.org/forum/index.php'), 'rutracker.org');
assert.equal(extractRootDomain('music.youtube.com'), 'youtube.com');
assert.equal(extractRootDomain('sub.shop.co.uk'), 'shop.co.uk');
assert.equal(extractRootDomain('blog.example.com.ru'), 'example.com.ru');
assert.equal(extractRootDomain('*.discord.com'), 'discord.com');
assert.equal(extractRootDomain('127.0.0.1'), null);
assert.equal(extractRootDomain('192.168.100.1'), null);
assert.equal(extractRootDomain('localhost'), null);
assert.equal(extractRootDomain('not a domain'), null);

// 2. Subdomain matching
const rule = { domain: 'rutracker.org', includeSubdomains: true, enabled: true };
assert.equal(hostMatchesRule('rutracker.org', rule), true);
assert.equal(hostMatchesRule('www.rutracker.org', rule), true);
assert.equal(hostMatchesRule('dl.sub.rutracker.org', rule), true);
assert.equal(hostMatchesRule('notrutracker.org', rule), false);
assert.equal(hostMatchesRule('rutracker.org.evil.com', rule), false);

// 3. YouTube preset + custom rules
const state = {
  enabled: true,
  youtubeEnabled: true,
  socksHost: '127.0.0.1',
  socksPort: 10880,
  customRules: [
    { domain: 'rutracker.org', includeSubdomains: true, enabled: true },
    { domain: 'disabled.org', includeSubdomains: true, enabled: false },
  ],
};
assert.equal(getActiveRules(state).length, YOUTUBE_DOMAINS.length + 1);
assert.equal(findMatchingRule('rr2---sn-gvnuxaxjvh-2xxe.googlevideo.com', state)?.preset, 'youtube');
assert.equal(findMatchingRule('i.ytimg.com', state)?.preset, 'youtube');
assert.equal(findMatchingRule('forum.rutracker.org', state)?.domain, 'rutracker.org');
assert.equal(findMatchingRule('disabled.org', state), null);
assert.equal(findMatchingRule('avito.ru', state), null);

// 4. Execute generated PAC script in isolated VM sandbox
const pac = buildPacScript(state);
const sandbox = {
  isPlainHostName: (h) => !h.includes('.'),
  dnsDomainIs: (h, suffix) => h.endsWith(suffix),
};
vm.createContext(sandbox);
vm.runInContext(pac, sandbox);

assert.equal(
  sandbox.FindProxyForURL('https://rr1---sn-test.googlevideo.com/videoplayback', 'rr1---sn-test.googlevideo.com'),
  'SOCKS5 127.0.0.1:10880'
);
assert.equal(
  sandbox.FindProxyForURL('https://www.rutracker.org/', 'www.rutracker.org'),
  'SOCKS5 127.0.0.1:10880'
);
assert.equal(
  sandbox.FindProxyForURL('https://yt3.googleusercontent.com/avatar.jpg', 'yt3.googleusercontent.com'),
  'SOCKS5 127.0.0.1:10880'
);
assert.equal(sandbox.FindProxyForURL('https://www.avito.ru/', 'www.avito.ru'), 'DIRECT');
assert.equal(sandbox.FindProxyForURL('http://127.0.0.1:10881/api/status', '127.0.0.1'), 'DIRECT');
assert.equal(sandbox.FindProxyForURL('http://localhost:3000/', 'localhost'), 'DIRECT');

// Disabled master toggle must always return DIRECT
const disabledPac = buildPacScript({ ...state, enabled: false });
const sb2 = {
  isPlainHostName: (h) => !h.includes('.'),
  dnsDomainIs: (h, suffix) => h.endsWith(suffix),
};
vm.createContext(sb2);
vm.runInContext(disabledPac, sb2);
assert.equal(sb2.FindProxyForURL('https://www.youtube.com/', 'www.youtube.com'), 'DIRECT');

// All-sites mode must route external hosts via SOCKS5 but keep local/LAN DIRECT
const allSitesPac = buildPacScript({ ...state, routeAllSites: true });
const sb3 = {
  isPlainHostName: (h) => !h.includes('.'),
  dnsDomainIs: (h, suffix) => h.endsWith(suffix),
};
vm.createContext(sb3);
vm.runInContext(allSitesPac, sb3);
assert.equal(sb3.FindProxyForURL('https://example.org/', 'example.org'), 'SOCKS5 127.0.0.1:10880');
assert.equal(sb3.FindProxyForURL('https://avito.ru/', 'avito.ru'), 'SOCKS5 127.0.0.1:10880');
assert.equal(sb3.FindProxyForURL('http://127.0.0.1:10881/api/status', '127.0.0.1'), 'DIRECT');
assert.equal(sb3.FindProxyForURL('http://localhost:3000/', 'localhost'), 'DIRECT');
assert.equal(sb3.FindProxyForURL('http://192.168.1.1/', '192.168.1.1'), 'DIRECT');
assert.equal(sb3.FindProxyForURL('http://router.local/', 'router.local'), 'DIRECT');

// 5. GitHub URL parsing & semver comparison
assert.deepEqual(parseGitHubRepoUrl('https://github.com/user/warp-bridge/'), {
  owner: 'user',
  repo: 'warp-bridge',
  cleanUrl: 'https://github.com/user/warp-bridge',
});
assert.deepEqual(parseGitHubRepoUrl('github.com/user/repo.git'), {
  owner: 'user',
  repo: 'repo',
  cleanUrl: 'https://github.com/user/repo',
});
assert.equal(parseGitHubRepoUrl('https://gitlab.com/user/repo'), null);
assert.equal(parseGitHubRepoUrl(''), null);

assert.equal(compareSemver('v1.1.0', '1.0.0'), 1);
assert.equal(compareSemver('1.0.0', 'v1.0.0'), 0);
assert.equal(compareSemver('0.9.5', '1.0.0'), -1);

// 6. Full automated audit of EVERY group in SERVICE_BUNDLES + giant-CDN/analytics guard + PAC exact-host routing
assert.ok(BUNDLE_SERVICE_COUNT >= 300, `Expected >=300 indexed triggers, got ${BUNDLE_SERVICE_COUNT}`);

for (const group of SERVICE_BUNDLES) {
  assert.ok(Array.isArray(group) && group.length >= 2, `Bundle group must have >=2 entries: ${JSON.stringify(group)}`);
  const wildcardRoots = new Set();
  for (const entry of group) {
    const isExact = entry.startsWith('=');
    const clean = isExact ? entry.slice(1) : entry;
    assert.equal(normalizeHostname(clean), clean, `Invalid hostname in SERVICE_BUNDLES: ${entry}`);
    assert.ok(!ANALYTICS_AND_AD_ROOTS.has(clean), `Analytics root leaked into SERVICE_BUNDLES: ${entry}`);
    if (!isExact) {
      assert.ok(!GIANT_SHARED_ROOTS.has(clean), `Giant shared root MUST NOT be wildcarded in SERVICE_BUNDLES: ${entry}`);
      const root = extractRootDomain(clean);
      if (GIANT_SHARED_ROOTS.has(root)) {
        // Subdomains of google.com/apple.com (e.g. gemini.google.com, music.apple.com) are allowed,
        // but shared CDN subdomains (cloudfront, amazonaws, akamaized, imgix, etc.) MUST use "=" exact prefix
        assert.ok(
          root === 'google.com' || root === 'apple.com',
          `Shared CDN subdomain must use '=' exact prefix: ${entry}`
        );
      }
      wildcardRoots.add(clean);
    }
  }
  // Ensure no redundant "=sub.example.com" when "example.com" is already a wildcard in the same group
  for (const entry of group) {
    if (entry.startsWith('=')) {
      const clean = entry.slice(1);
      for (const w of wildcardRoots) {
        assert.ok(
          clean !== w && !clean.endsWith(`.${w}`),
          `Redundant exact entry ${entry} already covered by wildcard ${w}`
        );
      }
    }
  }
}

const twitchRel = lookupOfflineBundle('twitch.tv', extractRootDomain);
assert.ok(twitchRel.includes('ttvnw.net'), 'Twitch bundle missing ttvnw.net');
assert.ok(twitchRel.includes('jtvnw.net'), 'Twitch bundle missing jtvnw.net');
assert.ok(twitchRel.includes('twitchcdn.net'), 'Twitch bundle missing twitchcdn.net');
assert.ok(twitchRel.includes('=d2nvs31859zcd8.cloudfront.net'), 'Twitch bundle missing exact VOD CloudFront host');
assert.ok(twitchRel.includes('=d3vd9lfkzbru3h.cloudfront.net'), 'Twitch bundle missing exact VOD CloudFront host #2');
assert.ok(twitchRel.filter((d) => d.endsWith('.cloudfront.net')).length === 27, 'Expected all 27 Twitch VOD CloudFront hosts');

const pexelsRel = lookupOfflineBundle('pexels.com', extractRootDomain);
assert.ok(pexelsRel.includes('=pexels.imgix.net'), 'Pexels bundle missing =pexels.imgix.net');
assert.ok(pexelsRel.includes('=pexels.s3.amazonaws.com'), 'Pexels bundle missing =pexels.s3.amazonaws.com');
assert.ok(pexelsRel.includes('=vod-progressive.akamaized.net'), 'Pexels bundle missing =vod-progressive.akamaized.net');

// Spot-check v2fly-enriched critical services
assert.ok(lookupOfflineBundle('shutterstock.com', extractRootDomain).includes('picdn.net'));
assert.ok(lookupOfflineBundle('artstation.com', extractRootDomain).includes('artstationmedia.com'));
assert.ok(lookupOfflineBundle('deviantart.com', extractRootDomain).includes('da-files.com'));
assert.ok(lookupOfflineBundle('envato.com', extractRootDomain).includes('envato-static.com'));
assert.ok(lookupOfflineBundle('discord.com', extractRootDomain).includes('discordsays.com'));
assert.ok(lookupOfflineBundle('spotify.com', extractRootDomain).includes('=audio-ak-spotify-com.akamaized.net'));
assert.ok(lookupOfflineBundle('primevideo.com', extractRootDomain).includes('=d1v5ir2lpwr8os.cloudfront.net'));
assert.ok(lookupOfflineBundle('kick.com', extractRootDomain).includes('live-video.net'));
assert.ok(lookupOfflineBundle('tiktok.com', extractRootDomain).includes('tiktokcdn-eu.com'));
assert.ok(lookupOfflineBundle('chatgpt.com', extractRootDomain).includes('=chatgpt.livekit.cloud'));
assert.ok(lookupOfflineBundle('claude.ai', extractRootDomain).includes('claudeusercontent.com'));
assert.ok(lookupOfflineBundle('steampowered.com', extractRootDomain).includes('steamcontent.com'));
assert.ok(lookupOfflineBundle('github.com', extractRootDomain).includes('=github-production-release-asset-2e65be.s3.amazonaws.com'));
assert.ok(lookupOfflineBundle('notion.so', extractRootDomain).includes('notionusercontent.com'));
assert.ok(lookupOfflineBundle('telegram.org', extractRootDomain).includes('cdn-telegram.org'));

const sanitized = sanitizeDiscoveredHosts(
  [
    'video-edge-abc.hls.ttvnw.net',
    'd123abc.cloudfront.net',
    'cloudfront.net',
    'www.google-analytics.com',
    'fonts.googleapis.com',
    'mc.yandex.ru',
    'doubleclick.net',
  ],
  'twitch.tv',
  extractRootDomain
);
assert.deepEqual(sanitized.sort(), ['=d123abc.cloudfront.net', 'ttvnw.net']);

const bundleState = {
  enabled: true,
  youtubeEnabled: false,
  socksHost: '127.0.0.1',
  socksPort: 10880,
  customRules: [
    { domain: 'twitch.tv', includeSubdomains: true, enabled: true, relatedDomains: twitchRel },
    { domain: 'pexels.com', includeSubdomains: true, enabled: true, relatedDomains: pexelsRel },
  ],
};
const bundlePac = buildPacScript(bundleState);
const sb4 = {
  isPlainHostName: (h) => !h.includes('.'),
  dnsDomainIs: (h, suffix) => h.endsWith(suffix),
};
vm.createContext(sb4);
vm.runInContext(bundlePac, sb4);
assert.equal(sb4.FindProxyForURL('https://video-edge-123.hls.ttvnw.net/v1/seg.ts', 'video-edge-123.hls.ttvnw.net'), 'SOCKS5 127.0.0.1:10880');
assert.equal(sb4.FindProxyForURL('https://static-cdn.jtvnw.net/a.png', 'static-cdn.jtvnw.net'), 'SOCKS5 127.0.0.1:10880');
assert.equal(sb4.FindProxyForURL('https://d2nvs31859zcd8.cloudfront.net/vod/chunk.ts', 'd2nvs31859zcd8.cloudfront.net'), 'SOCKS5 127.0.0.1:10880');
assert.equal(sb4.FindProxyForURL('https://d3vd9lfkzbru3h.cloudfront.net/vod/chunk.ts', 'd3vd9lfkzbru3h.cloudfront.net'), 'SOCKS5 127.0.0.1:10880');
assert.equal(sb4.FindProxyForURL('https://unrelated-site.cloudfront.net/file.js', 'unrelated-site.cloudfront.net'), 'DIRECT');
assert.equal(sb4.FindProxyForURL('https://pexels.imgix.net/photo.jpg', 'pexels.imgix.net'), 'SOCKS5 127.0.0.1:10880');
assert.equal(sb4.FindProxyForURL('https://other-site.imgix.net/photo.jpg', 'other-site.imgix.net'), 'DIRECT');
assert.equal(sb4.FindProxyForURL('https://imgix.net/', 'imgix.net'), 'DIRECT');

// 7. Default state starts with YouTube OFF; manual youtube.com rule auto-attaches full CDN bundle
assert.equal(DEFAULT_STATE.youtubeEnabled, false);
assert.equal(DEFAULT_STATE.customRules.length, 0);
const ytRel = lookupOfflineBundle('youtube.com', extractRootDomain);
assert.ok(ytRel.includes('googlevideo.com'));
assert.ok(ytRel.includes('ytimg.com'));
assert.ok(ytRel.includes('ggpht.com'));
assert.ok(ytRel.includes('=youtubei.googleapis.com'));
assert.ok(ytRel.includes('=yt3.googleusercontent.com'));
const manualYtPac = buildPacScript({
  ...DEFAULT_STATE,
  customRules: [{ domain: 'youtube.com', includeSubdomains: true, enabled: true, relatedDomains: ytRel }],
});
const sb5 = {
  isPlainHostName: (h) => !h.includes('.'),
  dnsDomainIs: (h, suffix) => h.endsWith(suffix),
};
vm.createContext(sb5);
vm.runInContext(manualYtPac, sb5);
assert.equal(sb5.FindProxyForURL('https://rr1---sn-test.googlevideo.com/v', 'rr1---sn-test.googlevideo.com'), 'SOCKS5 127.0.0.1:10880');
assert.equal(sb5.FindProxyForURL('https://youtubei.googleapis.com/api', 'youtubei.googleapis.com'), 'SOCKS5 127.0.0.1:10880');
assert.equal(sb5.FindProxyForURL('https://fonts.googleapis.com/css', 'fonts.googleapis.com'), 'DIRECT');

// 8. v1.1.8 bundles: Instagram Meta auth domains & Google Flow Music
const igRel = lookupOfflineBundle('instagram.com', extractRootDomain);
assert.ok(igRel.includes('meta.com'), 'Instagram bundle missing meta.com');
assert.ok(igRel.includes('=graph.facebook.com'), 'Instagram bundle missing =graph.facebook.com');
assert.ok(igRel.includes('=connect.facebook.net'), 'Instagram bundle missing =connect.facebook.net');
const flowRel = lookupOfflineBundle('flowmusic.app', extractRootDomain);
assert.ok(flowRel.includes('producer.ai'), 'Flow Music bundle missing producer.ai');
assert.ok(flowRel.includes('flow.google.com'), 'Flow Music bundle missing flow.google.com');
assert.ok(flowRel.includes('labs.google'), 'Flow Music bundle missing labs.google');

console.log(`ALL DOMAIN, BUNDLE (${BUNDLE_SERVICE_COUNT} SERVICES) & PAC UNIT TESTS PASSED`);
