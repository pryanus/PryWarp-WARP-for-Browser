/**
 * Offline smart domain-bundle database (~215 mainstream services) + shared-CDN/analytics guard.
 *
 * When a user adds a primary site (e.g. twitch.tv, pexels.com, discord.com, figma.com),
 * PryWarp automatically links its companion video/media/CDN/API domains into one clean rule.
 *
 * Prefix convention for related entries:
 *  - "ttvnw.net"              -> matches root + all subdomains (*.ttvnw.net)
 *  - "=pexels.imgix.net"      -> exact host ONLY (never wildcards shared infrastructure like *.imgix.net)
 */

// Giant shared infrastructure & cloud CDN roots: NEVER auto-add as wildcards (*.root).
export const GIANT_SHARED_ROOTS = new Set([
  'cloudfront.net',
  'amazonaws.com',
  'akamaized.net',
  'akamaihd.net',
  'akamai.net',
  'edgekey.net',
  'edgesuite.net',
  'fastly.net',
  'fastlylb.net',
  'workers.dev',
  'pages.dev',
  'azureedge.net',
  'azurefd.net',
  'azure.com',
  'msecnd.net',
  'windows.net',
  'googleapis.com',
  'gstatic.com',
  'googleusercontent.com',
  'gvt1.com',
  'gvt2.com',
  'google.com',
  'jsdelivr.net',
  'unpkg.com',
  'cdnjs.com',
  'bootstrapcdn.com',
  'stackpathcdn.com',
  'bunnycdn.com',
  'b-cdn.net',
  'imgix.net',
  'cloudinary.com',
  'shopifycdn.com',
  'wixstatic.com',
  'squarespace-cdn.com',
  'wp.com',
  'gravatar.com',
  'typekit.net',
  'fontawesome.com',
  'hcaptcha.com',
  'recaptcha.net',
  'stripe.com',
  'paypal.com',
  'sentry.io',
  'datadoghq.com',
  'newrelic.com',
  'intercom.io',
  'intercomcdn.com',
  'zendesk.com',
  'zdassets.com',
  'crisp.chat',
  'onesignal.com',
  'pusher.com',
  'ably.io',
  'segment.io',
  'segment.com',
  'mixpanel.com',
  'amplitude.com',
  'hotjar.com',
  'clarity.ms',
  'yandex.ru',
  'yandex.net',
  'yastatic.net',
  'vk.com',
  'mail.ru',
  'live.com',
  'microsoft.com',
  'apple.com',
]);

// Hosts on these roots may be added strictly as exact subdomains (=sub.root), never as wildcards.
export const EXACT_SUBDOMAIN_ONLY_CDNS = new Set([
  'cloudfront.net',
  'amazonaws.com',
  'akamaized.net',
  'akamaihd.net',
  'fastly.net',
  'azureedge.net',
  'azurefd.net',
  'azure.com',
  'b-cdn.net',
  'bunnycdn.com',
  'imgix.net',
  'cloudinary.com',
  'squarespace-cdn.com',
  'wixstatic.com',
]);

// Analytics, ads, trackers, consent banners: always dropped by auto-discovery.
export const ANALYTICS_AND_AD_ROOTS = new Set([
  'google-analytics.com',
  'googletagmanager.com',
  'googlesyndication.com',
  'googleadservices.com',
  'doubleclick.net',
  'facebook.net',
  'criteo.com',
  'criteo.net',
  'taboola.com',
  'outbrain.com',
  'pubmatic.com',
  'rubiconproject.com',
  'openx.net',
  'adnxs.com',
  'scorecardresearch.com',
  'quantserve.com',
  'amazon-adsystem.com',
  'moatads.com',
  'adsrvr.org',
  'branch.io',
  'appsflyer.com',
  'adjust.com',
  'bugsnag.com',
  'rollbar.com',
  'cookielaw.org',
  'onetrust.com',
  'cookiebot.com',
  'trustarc.com',
  'qualtrics.com',
  'optimizely.com',
  'fullstory.com',
  'logrocket.io',
  'heapanalytics.com',
  'pendo.io',
  'hubspot.com',
  'hsforms.net',
  'hs-scripts.com',
  'marketo.net',
  'adfox.ru',
  'adriver.ru',
  'ramblermedia.com',
  'top100.ru',
]);

/**
 * Compact catalog of ~215 services.
 * Each group is an array of domains belonging to one service; adding ANY primary domain
 * from the group automatically links the rest of the group's domains as relatedDomains.
 * Entries starting with "=" are matched as exact hostnames (no wildcard).
 */
export const SERVICE_BUNDLES = [
  // === 1. Video, Streaming, Cinema & Anime ===
  [
    'twitch.tv',
    'ttvnw.net',
    'jtvnw.net',
    'twitchcdn.net',
    'ext-twitch.tv',
    'twitchsvc.net',
    'live-video.net',
    // Exact Twitch VOD CloudFront distribution hosts (never wildcards *.cloudfront.net)
    '=d1g1f25tn8m2e6.cloudfront.net',
    '=d1m7jfoe9zdc1j.cloudfront.net',
    '=d1mhjrowxxagfy.cloudfront.net',
    '=d1ndex63qxojbr.cloudfront.net',
    '=d1oca24q5dwo6d.cloudfront.net',
    '=d1w2poirtb3as9.cloudfront.net',
    '=d1xhnb4ptk05mw.cloudfront.net',
    '=d1ymi26ma8va5x.cloudfront.net',
    '=d2aba1wr3818hz.cloudfront.net',
    '=d2dylwb3shzel1.cloudfront.net',
    '=d2e2de1etea730.cloudfront.net',
    '=d2nvs31859zcd8.cloudfront.net',
    '=d2um2qdswy1tb0.cloudfront.net',
    '=d2vjef5jvl6bfs.cloudfront.net',
    '=d2xmjdvx03ij56.cloudfront.net',
    '=d36nr0u3xmc4mm.cloudfront.net',
    '=d3aqoihi2n8ty8.cloudfront.net',
    '=d3c27h4odz752x.cloudfront.net',
    '=d3stzm2eumvgb4.cloudfront.net',
    '=d3vd9lfkzbru3h.cloudfront.net',
    '=d6d4ismr40iw.cloudfront.net',
    '=d6tizftlrpuof.cloudfront.net',
    '=ddacn6pr5v0tl.cloudfront.net',
    '=dgeft87wbj63p.cloudfront.net',
    '=dqrpb9wgowsf5.cloudfront.net',
    '=ds0h3roq6wcgc.cloudfront.net',
    '=dykkng5hnh52u.cloudfront.net',
  ],
  ['netflix.com', 'nflxvideo.net', 'nflxso.net', 'nflximg.net', 'nflxext.com', 'nflximg.com'],
  ['vimeo.com', 'vimeocdn.com', 'vimeo.tv'],
  ['dailymotion.com', 'dmcdn.net', 'dai.ly'],
  ['kick.com', '=kick-files-prod.s3.us-west-2.amazonaws.com'],
  ['crunchyroll.com', 'crunchyrollcdn.com', 'vrv.co'],
  ['bilibili.com', 'hdslb.com', 'bilivideo.com', 'b23.tv'],
  ['rumble.com', 'rmbl.ws'],
  ['odysee.com', 'odycdn.com', 'lbry.tv'],
  ['hulu.com', 'huluim.com', 'hulustream.com'],
  ['disneyplus.com', 'bamgrid.com', 'dssott.com', 'disney-plus.net'],
  ['max.com', 'hbomax.com', 'hbomaxcdn.com', 'warnermediacdn.com'],
  ['primevideo.com', 'aiv-cdn.net', 'aiv-delivery.net', 'pv-cdn.net'],
  ['peacocktv.com', 'nbcuni.com'],
  ['paramountplus.com', 'cbsivideo.com', 'cbsaavideo.com'],
  ['plex.tv', 'plex.direct'],
  ['letterboxd.com', 'ltrbxd.com', 'boxd.it'],
  ['imdb.com', 'media-imdb.com', 'media-amazon.com'],
  ['rottentomatoes.com', 'fandango.com'],
  ['myanimelist.net', 'myanimelist.cdn-dena.com'],
  ['anilist.co', 'anilistcdn.com'],
  ['shikimori.one', 'shikimori.me', 'nyaa.si'],
  ['nicovideo.jp', 'nimg.jp', 'dmc.nico'],
  ['coub.com', '=coub-anubis-a.akamaized.net'],
  ['loom.com', 'useloom.com', '=cdn.loom.com'],
  ['wistia.com', 'wistia.net', 'wi.st'],
  ['streamable.com', 'cdn-cf-east.streamable.com'],
  ['medal.tv', 'medaltv.com'],
  ['trovo.live', 'trovocdn.com'],
  ['pluto.tv', 'plutotv.net'],
  ['tubitv.com', 'tubi.io'],
  ['mubi.com', 'mubicdn.net'],
  ['ted.com', 'tedcdn.com'],
  ['nebula.tv', 'watchnebula.com'],
  ['curiositystream.com', 'curiositystream.net'],

  // === 2. Photo & Video Stocks, Design, UI/UX, Fonts & 3D ===
  ['pexels.com', '=images.pexels.com', '=videos.pexels.com', '=pexels.imgix.net'],
  ['unsplash.com', '=images.unsplash.com', '=plus.unsplash.com', '=unsplash-assets.imgix.net'],
  ['pixabay.com', '=cdn.pixabay.com'],
  ['freepik.com', 'freepik.es', 'cdnpk.net', 'flaticon.com', 'slidesgo.com', 'wepik.com', 'videvo.net'],
  ['shutterstock.com', 'sstk.co', 'shutterstockcdn.com'],
  ['gettyimages.com', 'gettyimages.co.uk', 'gettyimages.ca', 'istockphoto.com'],
  ['istockphoto.com', 'gettyimages.com'],
  ['depositphotos.com', 'depositphotos.net'],
  ['dreamstime.com', 'dreamstime.net'],
  ['123rf.com', '123rf.net'],
  ['alamy.com', 'alamyimages.fr', 'alamy.de'],
  ['pond5.com', 'pond5cdn.com'],
  ['storyblocks.com', 'videoblocks.com', 'audioblocks.com', 'graphicstock.com'],
  ['motionarray.com', '=motionarray.imgix.net'],
  ['artlist.io', 'artgrid.io', 'artlist.co'],
  ['epidemicsound.com', 'epidemicsound.net'],
  ['mixkit.co', 'envatousercontent.com'],
  ['coverr.co', '=cdn.coverr.co'],
  ['vecteezy.com', 'eezy.com', 'brusheezy.com', 'videezy.com'],
  ['envato.com', 'envatousercontent.com', 'themeforest.net', 'codecanyon.net', 'videohive.net', 'audiojungle.net', 'graphicriver.net', 'photodune.net'],
  ['themeforest.net', 'envato.com', 'envatousercontent.com'],
  ['adobe.com', 'adobelogin.com', 'adobe.io', 'behance.net', 'adobesc.com', 'ftcdn.net'],
  ['behance.net', 'adobe.com', 'adobelogin.com', '=mir-s3-cdn-cf.behance.net'],
  ['dribbble.com', '=cdn.dribbble.com'],
  ['figma.com', 'figma.site', 'fig.ma'],
  ['canva.com', 'canva.site', 'canvastatic.com'],
  ['framer.com', 'framer.website', 'framerusercontent.com', 'framerstatic.com'],
  ['webflow.com', 'webflow.io', 'website-files.com'],
  ['artstation.com', 'artstn.co'],
  ['deviantart.com', 'wixmp.com', 'deviantart.net', 'sta.sh'],
  ['pinterest.com', 'pinimg.com', 'pin.it', 'pinterest.co.uk'],
  ['500px.com', '500px.org', '=drscdn.500px.org'],
  ['flickr.com', 'staticflickr.com', 'flic.kr', 'yimg.com'],
  ['icons8.com', 'icons8.ru', 'ouch-cdn2.icons8.com'],
  ['iconfinder.com', 'iconfinder.net'],
  ['thenounproject.com', 'nounproject.com'],
  ['lottiefiles.com', 'lottie.host'],
  ['rive.app', '=cdn.rive.app'],
  ['spline.design', 'spline.community'],
  ['sketchfab.com', '=sketchfab-prod-media.s3.amazonaws.com'],
  ['polyhaven.com', 'polyhaven.org'],
  ['turbosquid.com', 'turbosquid.net'],
  ['cgtrader.com', 'cgtrader.net'],
  ['gumroad.com', 'gum.co', '=public-files.gumroad.com'],
  ['creativemarket.com', 'crmrkt.com'],
  ['myfonts.com', 'monotype.com', 'fonts.com'],
  ['fontshare.com', 'indian-type-foundry.com'],
  ['dafont.com', 'dafont.net'],
  ['coolors.co', '=cdn.coolors.co'],
  ['mobbin.com', 'mobbin.design'],
  ['awwwards.com', '=assets.awwwards.com'],
  ['readymag.com', 'readymag.website'],
  ['miro.com', 'realtimeboard.com', 'mirostatic.com'],
  ['whimsical.com', 'whimsical.co'],
  ['excalidraw.com', 'excalidraw.io'],
  ['blendermarket.com', 'superhivemarket.com'],
  ['fab.com', 'quixel.com', 'epicgames.com'],
  ['quixel.com', 'fab.com', 'megascans.se'],
  ['rawpixel.com', '=images.rawpixel.com'],
  ['kaboompics.com', 'stocksnap.io'],
  ['burst.shopify.com', 'shopify.com'],
  ['ui8.net', '=ui8-assets.s3.amazonaws.com'],
  ['layers.to', 'layers.design'],
  ['cosmos.so', '=cdn.cosmos.so'],
  ['are.na', '=d2w9rnfcy7mm78.cloudfront.net'],
  ['savee.it', '=dr.savee-cdn.com'],
  ['behance.com', 'behance.net'],
  ['photopea.com', 'vecpea.com'],
  ['remove.bg', 'kaleido.ai'],
  ['photoroom.com', 'photoroom.app'],

  // === 3. Social Media, Communities & Messengers ===
  ['discord.com', 'discord.gg', 'discordapp.com', 'discordapp.net', 'discord.media', 'discordcdn.com', 'discord.co', 'discord.new', 'discordstatus.com'],
  ['instagram.com', 'cdninstagram.com', 'ig.me', 'fbcdn.net'],
  ['facebook.com', 'fb.com', 'fbcdn.net', 'fbsbx.com', 'messenger.com', 'meta.com', 'fb.me'],
  ['threads.net', 'threads.com', 'cdninstagram.com', 'fbcdn.net'],
  ['x.com', 'twitter.com', 'twimg.com', 't.co', 'twitpic.com'],
  ['twitter.com', 'x.com', 'twimg.com', 't.co'],
  ['tiktok.com', 'tiktokcdn.com', 'tiktokcdn-us.com', 'tiktokv.com', 'ibytedtos.com', 'muscdn.com', 'musical.ly', 'ttwstatic.com'],
  ['reddit.com', 'redd.it', 'redditmedia.com', 'redditstatic.com', 'redditinc.com'],
  ['telegram.org', 't.me', 'telegra.ph', 'telesco.pe', 'tdesktop.com', 'telegram.me'],
  ['whatsapp.com', 'whatsapp.net', 'wa.me'],
  ['linkedin.com', 'licdn.com', 'lnkd.in'],
  ['snapchat.com', 'sc-cdn.net', 'snap.com'],
  ['tumblr.com', 'txmblr.com'],
  ['bsky.app', 'bsky.social', 'bsky.network'],
  ['mastodon.social', 'joinmastodon.org'],
  ['quora.com', 'quoracdn.net'],
  ['medium.com', '=miro.medium.com', '=cdn-images-1.medium.com'],
  ['substack.com', 'substackcdn.com', '=substack-post-media.s3.amazonaws.com'],
  ['patreon.com', 'patreonusercontent.com'],
  ['ko-fi.com', '=storage.ko-fi.com'],
  ['buymeacoffee.com', '=cdn.buymeacoffee.com'],
  ['slack.com', 'slack-edge.com', 'slack-imgs.com', 'slackb.com'],
  ['zoom.us', 'zoom.com', 'zoomgov.com', 'zoomcdn.com'],
  ['signal.org', 'whispersystems.org'],
  ['viber.com', 'viber.co'],
  ['element.io', 'matrix.org'],
  ['clubhouse.com', 'joinclubhouse.com'],
  ['goodreads.com', 'gr-assets.com'],
  ['producthunt.com', '=ph-files.imgix.net'],
  ['news.ycombinator.com', 'ycombinator.com'],

  // === 4. AI, LLMs & Creative AI Platforms ===
  ['chatgpt.com', 'openai.com', 'oaistatic.com', 'oaiusercontent.com', 'sora.com', 'auth0.openai.com'],
  ['openai.com', 'chatgpt.com', 'oaistatic.com', 'oaiusercontent.com', 'sora.com'],
  ['claude.ai', 'anthropic.com', 'claude.com'],
  ['anthropic.com', 'claude.ai', 'claude.com'],
  ['gemini.google.com', 'aistudio.google.com', 'labs.google', 'deepmind.google', '=generativelanguage.googleapis.com'],
  ['aistudio.google.com', 'gemini.google.com', '=generativelanguage.googleapis.com', 'makersuite.google.com'],
  ['notebooklm.google.com', 'labs.google', 'gemini.google.com'],
  ['perplexity.ai', 'pplx.ai'],
  ['midjourney.com', '=cdn.midjourney.com'],
  ['elevenlabs.io', 'elevenlabs.com'],
  ['suno.com', 'suno.ai', '=cdn1.suno.ai', '=cdn2.suno.ai'],
  ['udio.com', '=cdn.udio.com'],
  ['runwayml.com', 'runway.com'],
  ['pika.art', 'pika.ai'],
  ['klingai.com', 'kuaishou.com'],
  ['lumalabs.ai', '=cdn-luma.com'],
  ['leonardo.ai', '=cdn.leonardo.ai'],
  ['ideogram.ai', '=ideogram.ai'],
  ['civitai.com', '=image.civitai.com'],
  ['huggingface.co', 'hf.co', '=cdn-lfs.hf.co', '=cdn-lfs-us-1.hf.co'],
  ['replicate.com', 'replicate.delivery'],
  ['cursor.com', 'cursor.sh', 'anysphere.inc'],
  ['codeium.com', 'windsurf.com'],
  ['v0.dev', 'v0.app', 'vercel.com'],
  ['bolt.new', 'stackblitz.com', 'webcontainer.io'],
  ['lovable.dev', 'gptengineer.app'],
  ['grok.com', 'x.ai'],
  ['deepseek.com', 'deepseek.ai'],
  ['mistral.ai', 'chat.mistral.ai'],
  ['poe.com', 'poecdn.net', 'quoracdn.net'],
  ['character.ai', 'characterai.io'],
  ['heygen.com', 'movio.la'],
  ['krea.ai', '=cdn.krea.ai'],
  ['magnific.ai', 'freepik.com'],
  ['recraft.ai', '=img.recraft.ai'],
  ['gamma.app', 'gamma.site'],
  ['openrouter.ai', 'openrouter.dev'],
  ['together.ai', 'together.xyz'],
  ['groq.com', 'groq.ai'],
  ['fireworks.ai', 'fireworks.dev'],
  ['fal.ai', 'fal.media', 'fal.run'],
  ['stability.ai', 'dreamstudio.ai'],
  ['deepl.com', 'deepl.de'],
  ['grammarly.com', 'grammarly.io', 'grammarly.net'],

  // === 5. Music & Audio ===
  ['spotify.com', 'scdn.co', 'spotifycdn.com', 'spoti.fi', '=audio-ak-spotify-com.akamaized.net'],
  ['soundcloud.com', 'sndcdn.com'],
  ['deezer.com', 'dzcdn.net'],
  ['bandcamp.com', 'bcbits.com'],
  ['tidal.com', 'wimpmusic.com'],
  ['music.apple.com', 'mzstatic.com', 'cdn-apple.com'],
  ['last.fm', '=lastfm.freetls.fastly.net'],
  ['genius.com', 'rapgenius.com', '=images.genius.com'],
  ['mixcloud.com', 'mixcloud.net'],
  ['tunein.com', 'radiotime.com'],
  ['shazam.com', 'mzstatic.com'],
  ['freesound.org', '=cdn.freesound.org'],
  ['splice.com', 'splice.net'],

  // === 6. Gaming, Mods & Esports ===
  ['steampowered.com', 'steamcommunity.com', 'steamstatic.com', 'steamusercontent.com', 'steam-chat.com', 's.team'],
  ['steamcommunity.com', 'steampowered.com', 'steamstatic.com', 'steamusercontent.com'],
  ['steamdb.info', 'steamstatic.com'],
  ['epicgames.com', 'unrealengine.com', 'fab.com'],
  ['roblox.com', 'rbxcdn.com', 'rbx.com'],
  ['ea.com', 'origin.com', '=eaassets-a.akamaihd.net'],
  ['ubisoft.com', 'ubi.com', 'ubisoftconnect.com'],
  ['battle.net', 'blizzard.com', '=bnetcmsus-a.akamaihd.net'],
  ['riotgames.com', 'riotcdn.net', 'playvalorant.com', 'leagueoflegends.com'],
  ['gog.com', 'gog-statics.com'],
  ['itch.io', 'itch.zone'],
  ['nexusmods.com', 'nexus-cdn.com'],
  ['curseforge.com', 'forgecdn.net'],
  ['modrinth.com', '=cdn.modrinth.com'],
  ['faceit.com', 'faceit-cdn.net'],
  ['chess.com', 'chesscomfiles.com'],
  ['lichess.org', 'lichess1.org'],
  ['ign.com', 'ziffstatic.com'],
  ['pcgamer.com', 'futurecdn.net'],
  ['metacritic.com', 'fandom.com'],
  ['howlongtobeat.com', 'hltb.io'],
  ['fandom.com', 'nocookie.net', 'wikia.com'],
  ['wiki.gg', 'wikigg.com'],
  ['speedrun.com', 'speedrunslive.com'],
  ['twitchtracker.com', 'jtvnw.net'],
  ['hltv.org', '=img-cdn.hltv.org'],
  ['liquipedia.net', 'teamliquid.net'],
  ['dotabuff.com', 'steamstatic.com'],
  ['op.gg', '=opgg-static.akamaized.net'],
  ['tracker.gg', 'trackercdn.com'],
  ['playstation.com', 'sonyentertainmentnetwork.com'],
  ['xbox.com', 'xboxlive.com'],
  ['nintendo.com', 'nintendo.net'],

  // === 7. Developer, Cloud, Docs, Storage, Productivity & Reference ===
  ['github.com', 'githubusercontent.com', 'githubassets.com', 'github.io', 'github.dev', 'ghcr.io', 'git.io'],
  ['gitlab.com', 'gitlab-static.net', 'gitlab.io'],
  ['bitbucket.org', 'atlassian.com', 'atlassian.net'],
  ['stackoverflow.com', 'stackexchange.com', 'sstatic.net', 'askubuntu.com', 'superuser.com', 'serverfault.com'],
  ['npmjs.com', 'npmjs.org', 'npm.im'],
  ['pypi.org', 'pythonhosted.org'],
  ['docker.com', 'docker.io', 'hub.docker.com'],
  ['vercel.com', 'vercel.app', 'vercel-dns.com', 'vercel.sh'],
  ['netlify.com', 'netlify.app', 'netlify.live'],
  ['supabase.com', 'supabase.co', 'supabase.io'],
  ['firebase.google.com', 'firebaseapp.com', 'firebaseio.com', 'web.app'],
  ['railway.app', 'railway.com', 'up.railway.app'],
  ['render.com', 'onrender.com'],
  ['fly.io', 'fly.dev'],
  ['digitalocean.com', 'digitaloceanspaces.com'],
  ['hetzner.com', 'hetzner.de', 'hetzner.cloud'],
  ['codepen.io', 'cdpn.io'],
  ['codesandbox.io', 'csb.app'],
  ['stackblitz.com', 'webcontainer.io'],
  ['replit.com', 'repl.co', 'replit.dev'],
  ['developer.mozilla.org', 'mozilla.org', 'mdnplay.dev'],
  ['dev.to', 'forem.com'],
  ['hashnode.com', 'hashnode.dev', '=cdn.hashnode.com'],
  ['notion.so', 'notion.site', 'notion-static.com', 'notion.com'],
  ['linear.app', 'linear.dev'],
  ['atlassian.com', 'atlassian.net', 'atl-paas.net', 'trello.com', 'trellocdn.com'],
  ['trello.com', 'trellocdn.com', 'atlassian.com'],
  ['asana.com', 'asanastatic.com'],
  ['clickup.com', 'clickup-attachments.com'],
  ['airtable.com', 'airtableusercontent.com'],
  ['obsidian.md', 'obsidian.publish'],
  ['dropbox.com', 'dropboxstatic.com', 'dropboxusercontent.com', 'db.tt'],
  ['mega.nz', 'mega.io', 'mega.co.nz'],
  ['wetransfer.com', 'we.tl'],
  ['imgur.com', 'imgur.io'],
  ['imgbb.com', 'ibb.co'],
  ['catbox.moe', 'litterbox.catbox.moe'],
  ['giphy.com', 'gph.is'],
  ['tenor.com', 'media.tenor.com'],
  ['1password.com', '1password.eu', '1password.ca'],
  ['bitwarden.com', 'bitwarden.net'],
  ['proton.me', 'protonmail.com', 'protonmail.ch', 'protonvpn.com'],
  ['archive.org', 'openlibrary.org'],
  ['wikipedia.org', 'wikimedia.org', 'wiktionary.org', 'wikiquote.org'],
  ['coursera.org', '=coursera-course-photos.s3.amazonaws.com'],
  ['udemy.com', 'udemycdn.com'],
  ['edx.org', 'edx-cdn.org'],
  ['khanacademy.org', 'kastatic.org'],
  ['duolingo.com', 'duolingo.cn', '=d35aaqx5ub95lt.cloudfront.net'],
  ['speedtest.net', 'ooklaserver.net', 'ookla.com'],
  ['ebay.com', 'ebayimg.com', 'ebaystatic.com'],
  ['amazon.com', 'media-amazon.com', 'ssl-images-amazon.com', 'images-amazon.com'],
  ['booking.com', 'bstatic.com'],
  ['airbnb.com', 'muscache.com'],
  ['flightradar24.com', 'fr24.com'],
  ['windy.com', 'windyty.com'],
  ['tradingview.com', 'tradingview-widget.com'],
  ['coinmarketcap.com', 's2.coinmarketcap.com'],
  ['coingecko.com', '=assets.coingecko.com'],
  ['binance.com', 'bnbstatic.com', 'binance.me'],
  ['bybit.com', 'bycsi.com'],
  ['okx.com', 'okex.com'],
  ['wise.com', 'transferwise.com'],
  ['upwork.com', 'upworkstatic.com'],
  ['fiverr.com', 'fiverrcdn.com'],
  ['bbc.com', 'bbc.co.uk', 'bbci.co.uk'],
  ['cnn.com', 'turner.com'],
  ['nytimes.com', 'nyt.com', 'nytco.com'],
  ['theguardian.com', 'guim.co.uk', 'guardianapis.com'],
  ['reuters.com', 'reutersmedia.net'],
  ['bloomberg.com', 'bwbx.io'],
  ['forbes.com', 'forbesimg.com'],
  ['techcrunch.com', 'oath.com'],
  ['theverge.com', 'vox-cdn.com', 'voxmedia.com'],
  ['wired.com', 'condenast.com'],
  ['arstechnica.com', 'arstechnica.net'],
  ['nature.com', 'springernature.com'],
  ['sciencedirect.com', 'elsevier.com', 'els-cdn.com'],
  ['arxiv.org', 'export.arxiv.org'],
  ['researchgate.net', 'rgstatic.net'],
  ['academia.edu', 'academia-assets.com'],
  ['scribd.com', 'scribdassets.com'],
  ['issuu.com', 'isu.pub'],
  ['slideshare.net', 'slidesharecdn.com'],
  ['kickstarter.com', '=ksr-ugc.imgix.net'],
  ['indiegogo.com', 'igg.me'],
  ['etsy.com', 'etsystatic.com'],
  ['ikea.com', 'ikea.net'],
  ['nike.com', 'nikecdn.com'],
  ['adidas.com', 'adidas.co.uk'],
];

// Build fast root-domain -> related entries index once at module load
const BUNDLE_INDEX = new Map();

function _stripExactPrefix(entry) {
  return entry.startsWith('=') ? entry.slice(1) : entry;
}

for (const group of SERVICE_BUNDLES) {
  // Primary triggers are non-exact entries (and the first entry even if it's a subdomain)
  const triggers = [];
  group.forEach((raw, idx) => {
    if (idx === 0 || !raw.startsWith('=')) {
      triggers.push(_stripExactPrefix(raw).toLowerCase());
    }
  });
  for (const trigger of triggers) {
    let acc = BUNDLE_INDEX.get(trigger);
    if (!acc) {
      acc = new Set();
      BUNDLE_INDEX.set(trigger, acc);
    }
    for (const raw of group) {
      const clean = raw.toLowerCase();
      if (_stripExactPrefix(clean) !== trigger) {
        acc.add(clean);
      }
    }
  }
}

export const BUNDLE_SERVICE_COUNT = SERVICE_BUNDLES.length;

/**
 * Looks up offline related CDN/companion domains for a given domain or root domain.
 * Returns an array of domain entries ("ttvnw.net" or "=exact.host"), excluding primary itself.
 */
export function lookupOfflineBundle(domainOrRoot, extractRootFn) {
  const host = String(domainOrRoot || '').trim().toLowerCase().replace(/^\.+|\.+$/g, '');
  if (!host) return [];
  const root = typeof extractRootFn === 'function' ? extractRootFn(host) : host;
  const direct = BUNDLE_INDEX.get(host);
  const byRoot = root && root !== host ? BUNDLE_INDEX.get(root) : null;
  const merged = new Set();
  if (direct) {
    for (const d of direct) merged.add(d);
  }
  if (byRoot) {
    for (const d of byRoot) merged.add(d);
  }
  // Remove primary host/root from related list
  merged.delete(host);
  merged.delete(root);
  merged.delete(`=${host}`);
  return Array.from(merged);
}

/**
 * Checks whether a root domain is forbidden from being auto-added as a wildcard.
 */
export function isGiantOrAnalyticsRoot(rootDomain) {
  const r = String(rootDomain || '').trim().toLowerCase();
  return GIANT_SHARED_ROOTS.has(r) || ANALYTICS_AND_AD_ROOTS.has(r);
}

/**
 * Sanitizes a candidate list of discovered hosts against the giant-CDN and analytics blocklists.
 * - Drops analytics/trackers completely.
 * - Converts hosts on EXACT_SUBDOMAIN_ONLY_CDNS to "=exact.host" (never wildcarding *.cloudfront.net).
 * - Drops pure giant shared roots (googleapis.com, gstatic.com, jsdelivr.net, yandex.ru, etc.).
 * - Promotes dedicated service CDN hosts to their root domain (e.g. edge12.hls.ttvnw.net -> ttvnw.net).
 */
export function sanitizeDiscoveredHosts(hosts, primaryRoot, extractRootFn) {
  const result = new Set();
  const primary = String(primaryRoot || '').toLowerCase();
  for (const raw of hosts || []) {
    const isExactInput = String(raw || '').startsWith('=');
    const host = String(raw || '')
      .replace(/^=/, '')
      .trim()
      .toLowerCase()
      .replace(/^\.+|\.+$/g, '');
    if (!host || !host.includes('.')) continue;
    const root = typeof extractRootFn === 'function' ? extractRootFn(host) : host;
    if (!root || root === primary) continue;
    if (ANALYTICS_AND_AD_ROOTS.has(root)) continue;
    if (GIANT_SHARED_ROOTS.has(root)) {
      if (EXACT_SUBDOMAIN_ONLY_CDNS.has(root) && host !== root) {
        result.add(`=${host}`);
      }
      continue;
    }
    result.add(isExactInput ? `=${host}` : root);
  }
  return Array.from(result);
}
