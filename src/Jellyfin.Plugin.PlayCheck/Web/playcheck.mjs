// PlayCheck detail page: shows whether this client can direct play the selected version and tracks.
import { t } from './i18n.mjs';
import { ensureStyles, icon, el } from './theme.mjs';

const VIDEO = ['RefFramesNotSupported', 'AnamorphicVideoNotSupported', 'InterlacedVideoNotSupported', 'UnknownVideoStreamInfo'];
const AUDIO = ['SecondaryAudioNotSupported', 'UnknownAudioStreamInfo'];

export function category(reason) {
    if (reason === 'SubtitleCodecNotSupported') return 'subtitle';
    if (reason.startsWith('Video') || VIDEO.includes(reason)) return 'video';
    if (reason.startsWith('Audio') || AUDIO.includes(reason)) return 'audio';
    return 'container';
}

export function describe(stream) {
    if (!stream) return '';
    return [stream.Codec && stream.Codec.toUpperCase(), stream.Profile, stream.BitDepth && t('bitDepth', { bits: stream.BitDepth }),
        stream.Channels && stream.Channels + 'ch',
        stream.Type === 'Video' && stream.VideoRangeType !== 'SDR' && stream.VideoRangeType]
        .filter(v => v && v !== 'Unknown').join(' ');
}

/**
 * Turns one media source from the server's PlaybackInfo answer into what the strip shows.
 * Each part has a state: direct | copied | remuxed | converted | external | burned | blocked.
 * blocked: would need transcoding, but the user's policy doesn't allow it, so the server sends the stream as it is.
 */
export function analyse(source, audioIndex, subtitleIndex, policy = {}) {
    const query = new URLSearchParams((source.TranscodingUrl || '').split('?')[1] || '');
    const reasons = (query.get('TranscodeReasons') || '').split(',').filter(Boolean);
    const target = name => (query.get(name) || '').split(',')[0].toUpperCase() || undefined;
    const streams = source.MediaStreams || [];
    const video = streams.find(s => s.Type === 'Video');
    const audio = streams.find(s => s.Type === 'Audio' && s.Index === audioIndex) || streams.find(s => s.Type === 'Audio');
    const sub = subtitleIndex >= 0 ? streams.find(s => s.Type === 'Subtitle' && s.Index === subtitleIndex) : null;
    const of = c => reasons.filter(r => category(r) === c);
    const burnIn = !!sub && sub.DeliveryMethod === 'Encode';

    const method = source.SupportsDirectPlay ? 'DirectPlay' : source.SupportsDirectStream ? 'DirectStream' : 'Transcode';
    const transcoding = method === 'Transcode';
    const passState = method === 'DirectPlay' ? 'direct' : 'copied';
    // The server re-encodes streams above these limits without giving a reason for the stream itself.
    const over = (value, name) => query.has(name) && value > Number(query.get(name));
    // It also never copies video of unknown bitrate, except from live streams (opened only when playback starts).
    const videoOverLimit = !!video && (over(video.BitRate ?? (source.RequiresOpening ? 0 : Infinity), 'VideoBitrate') || over(video.Width, 'MaxWidth'));
    const needsVideo = transcoding && (of('video').length > 0 || burnIn || videoOverLimit);
    const needsAudio = transcoding && (of('audio').length > 0 || over(audio?.BitRate, 'AudioBitrate'));
    const noVideo = policy.EnableVideoPlaybackTranscoding === false;
    const noAudio = policy.EnableAudioPlaybackTranscoding === false;
    // With everything turned off the server offers no URL at all: nothing plays.
    const refused = transcoding && !source.TranscodingUrl && noAudio && (noVideo || !video);
    const videoBlocked = refused || (needsVideo && noVideo);
    const audioBlocked = refused || (needsAudio && noAudio);
    const videoConverted = needsVideo && !videoBlocked;
    const audioConverted = needsAudio && !audioBlocked;

    const parts = {
        container: { value: (source.Container || '').toUpperCase(), state: refused ? 'blocked' : method === 'DirectPlay' ? 'direct' : 'remuxed', reasons: of('container') }
    };
    if (video) parts.video = { value: describe(video), state: videoBlocked ? 'blocked' : videoConverted ? 'converted' : passState, reasons: of('video'), target: videoConverted ? target('VideoCodec') : undefined };
    if (audio) parts.audio = { value: describe(audio), state: audioBlocked ? 'blocked' : audioConverted ? 'converted' : passState, reasons: of('audio'), target: audioConverted ? target('AudioCodec') : undefined };
    if (sub) parts.subtitle = { value: describe(sub), state: refused || (burnIn && videoBlocked) ? 'blocked' : burnIn ? 'burned' : sub.DeliveryMethod === 'Embed' ? passState : 'external', reasons: of('subtitle') };

    let summary = 'playsAsIs';
    if (method === 'DirectStream') summary = 'remuxOnly';
    else if (transcoding) {
        if (videoBlocked || audioBlocked) summary = 'notAllowed';
        else if (burnIn) summary = 'burnIn';
        else if (videoConverted && audioConverted) summary = 'bothConverted';
        else if (videoConverted) summary = 'videoConverted';
        else if (audioConverted) summary = 'audioOnly';
        else summary = reasons.length ? 'remuxOnly' : 'unknownReason';
    }
    return { method, summary, parts, reasons };
}

const TONE = { DirectPlay: 'ok', DirectStream: 'ok', Transcode: 'warn' };
const CHANNEL = { ok: '--pc-ok', warn: '--pc-warn', error: '--pc-error' };

function statusLine(part) {
    const bad = ['converted', 'burned', 'blocked'].includes(part.state) || part.reasons.length > 0;
    const text = part.reasons.length ? part.reasons.map(r => t('reason.' + r)).join(', ') : t('state.' + part.state);
    return el('div', { class: 'pc-status ' + (bad ? 'pc-warn' : 'pc-muted') }, icon(bad ? 'sync' : 'check_circle', bad ? 'warn' : 'ok'), text);
}

function strip(result) {
    const tone = result.error ? 'error' : result.loading ? null : TONE[result.method];
    const methodText = result.error ? 'PlayCheck' : result.loading ? t('checking') : t('method.' + result.method);
    const summaryText = result.error || (result.loading ? '' : t('summary.' + result.summary));
    const box = el('div', { class: 'pc-root pc-strip' },
        el('div', { class: 'pc-verdict' },
            el('span', { class: 'pc-label' }, t('onDevice')),
            el('span', { class: 'pc-method' + (tone ? ' pc-' + tone : ' pc-muted') }, methodText),
            el('span', { class: 'pc-summary pc-muted' }, summaryText)));
    for (const [name, part] of Object.entries(result.parts || {})) {
        box.append(el('div', { class: 'pc-cell' },
            el('span', { class: 'pc-label' }, t('part.' + name)),
            el('span', {}, part.value + (part.target ? ' → ' + part.target : '')),
            statusLine(part)));
    }
    if (result.reasons && result.reasons.length) box.title = 'TranscodeReasons: ' + result.reasons.join(', ');
    return box;
}

function pill(result) {
    if (!result.method && !result.error) return null;
    const tone = result.error ? 'error' : TONE[result.method];
    const node = el('span', { class: 'mediaInfoItem pc-root pc-pill playCheckPill' }, result.error ? 'PlayCheck' : t('method.' + result.method));
    node.style.setProperty('--pc-tone', `var(${CHANNEL[tone]})`);
    return node;
}

function render(page, result) {
    ensureStyles();
    const old = page.querySelector('.pc-strip');
    if (result.loading && old) {
        old.classList.add('pc-loading'); // keep the last answer visible while the new one loads
        return;
    }
    const next = strip(result);
    if (old) old.replaceWith(next);
    else page.querySelector('.trackSelections')?.after(next);

    page.querySelectorAll('.playCheckPill').forEach(e => e.remove());
    const p = !result.loading && pill(result);
    if (p) page.querySelector('.itemMiscInfo-primary')?.append(p);
}

/**
 * The bitrate jellyfin-web plays with: the quality picked in Settings → Playback.
 * Mirrors jellyfin-web's appSettings, which reads these localStorage keys.
 * Jellyfin Media Player's profile has no maximum, and without one the server assumes 8 Mbps: use jellyfin-web's 120 Mbps.
 */
export function savedMaxBitrate(storage, isInNetwork, mediaType, profileMax = 120000000) {
    if (isInNetwork && mediaType === 'Audio') return 150000000;
    // Auto (the default): playback measures the connection first, and the saved value may be an old fixed choice.
    if (storage.getItem(`enableautobitratebitrate-${mediaType}-${isInNetwork}`) !== 'false') return profileMax;
    return parseInt(storage.getItem(`maxbitrate-${mediaType}-${isInNetwork}`) || '0', 10) || 1500000;
}

// Changes when the user edits the quality settings, so a cached verdict is re-checked.
const bitrateSettings = () => Object.keys(localStorage).filter(k => /^(maxbitrate|enableautobitratebitrate)-/.test(k)).sort()
    .map(k => k + '=' + localStorage.getItem(k)).join();

// jellyfin-web does not expose its device profile, so find its appHost module in the webpack runtime.
// That is the exact profile the client sends when it starts playback (including desktop/TV wrapper apps).
// Only the lookup is cached: the profile itself depends on the item.
let appHostPromise = null;
function getProfile(item) {
    appHostPromise ||= (async () => {
        const chunk = window.webpackChunk || Object.keys(window).filter(k => k.startsWith('webpackChunk')).map(k => window[k])[0];
        if (!chunk) throw new Error('web client internals not found');
        let req;
        chunk.push([[Symbol('playcheck')], {}, r => { req = r; }]);
        for (const id of Object.keys(req.m)) {
            if (!req.m[id].toString().includes('getDeviceProfile')) continue;
            let exp;
            try { exp = req(id); } catch { continue; }
            for (const value of Object.values(exp || {})) {
                if (value && typeof value === 'object' && typeof value.getDeviceProfile === 'function') {
                    return value;
                }
            }
        }
        throw new Error('device profile not found in web client');
    })();
    appHostPromise.catch(() => { appHostPromise = null; });
    return appHostPromise.then(appHost => appHost.getDeviceProfile(item));
}

/** Only items with something to play get a strip (not series, seasons, people ...). */
export const playable = item => item.MediaType === 'Video' || item.MediaType === 'Audio';

/** For callers without the item at hand (the clients page). Null when the item has nothing to play. */
export async function check(itemId, sourceId, audioIndex, subtitleIndex) {
    const item = await window.ApiClient.getItem(window.ApiClient.getCurrentUserId(), itemId);
    return playable(item) ? checkItem(item, sourceId, audioIndex, subtitleIndex) : null;
}

async function checkItem(item, sourceId, audioIndex, subtitleIndex) {
    const api = window.ApiClient;
    const userId = api.getCurrentUserId();
    const profile = await getProfile(item);
    // Only filled after jellyfin-web first plays something; fetch it (cached) like playback does.
    const endpoint = await api.getEndpointInfo().catch(() => ({}));
    const user = await api.getCurrentUser().catch(() => ({}));
    const info = await api.ajax({
        type: 'POST',
        url: api.getUrl(`Items/${item.Id}/PlaybackInfo`),
        contentType: 'application/json',
        dataType: 'json',
        data: JSON.stringify({
            UserId: userId,
            DeviceProfile: profile,
            MaxStreamingBitrate: savedMaxBitrate(localStorage, endpoint.IsInNetwork, item.MediaType, profile.MaxStreamingBitrate),
            MediaSourceId: sourceId || undefined,
            AudioStreamIndex: audioIndex,
            SubtitleStreamIndex: subtitleIndex,
            StartTimeTicks: 0,
            IsPlayback: false,
            AutoOpenLiveStream: false
        })
    });
    // No sources at all (e.g. a missing episode) is the same answer as the server's NoCompatibleStream
    const errorCode = info.ErrorCode || (info.MediaSources.length ? null : 'NoCompatibleStream');
    if (errorCode) return { error: t('notPlayable', { code: errorCode }) };
    const source = info.MediaSources.find(s => s.Id === sourceId) || info.MediaSources[0];
    return analyse(source, audioIndex, subtitleIndex, user.Policy);
}

const clear = page => page.querySelectorAll('.pc-strip, .playCheckPill').forEach(e => e.remove());
const hashId = () => new URLSearchParams(location.hash.split('?')[1] || '').get('id');

async function tick() {
    const page = document.querySelector('.itemDetailPage:not(.hide)');
    const id = hashId();
    if (!page || !id || !page.querySelector('.trackSelections') || !window.ApiClient) return;
    const val = cls => page.querySelector('select.' + cls)?.value;
    const num = v => (v === undefined || v === '' ? undefined : parseInt(v, 10));
    const sourceId = val('selectSource');
    const audio = num(val('selectAudio'));
    const subtitle = num(val('selectSubtitles'));
    const key = [id, sourceId, audio, subtitle, bitrateSettings()].join('|');
    const state = page.playCheck;

    if (state && state.key === key && !(state.result?.retryAt < Date.now())) {
        state.pending = null;
        // jellyfin-web re-renders parts of the page; put the last answer back if it was removed
        const missing = sel => !page.querySelector(sel);
        if (state.result && (missing('.pc-strip') || (missing('.playCheckPill') && !missing('.itemMiscInfo-primary')))) render(page, state.result);
        return;
    }
    // jellyfin-web changes the hash before it swaps the page, so a new id on a known page is most likely
    // the outgoing page: act only if it is still there on the next tick.
    if (state && state.id !== id && state.pending !== id) {
        state.pending = id;
        return;
    }
    page.playCheck = { key, id };
    if (state && state.id !== id) clear(page);
    // Dim the last answer, or reserve the space at once where jellyfin-web already shows track selectors.
    if (page.querySelector('.pc-strip, .trackSelections:not(.hide)')) render(page, { loading: true });

    const stale = () => {
        if (page.playCheck?.key !== key) return true; // a newer selection is already being checked
        if (!page.classList.contains('hide') && hashId() === id) return false;
        page.playCheck = undefined; // navigated away meanwhile: start over when this page is shown again
        clear(page);
        return true;
    };
    let result = null;
    try {
        const item = await window.ApiClient.getItem(window.ApiClient.getCurrentUserId(), id);
        if (stale()) return;
        // Series, seasons, people etc. have nothing to play: show no strip, not even the placeholder
        if (playable(item)) {
            render(page, { loading: true });
            result = await checkItem(item, sourceId, audio, subtitle);
        }
    } catch (e) {
        // retryAt: a failed request is tried again instead of staying on the page for good
        result = { error: t('checkFailed', { message: (e && (e.status || e.message)) || e }), retryAt: Date.now() + 15000 };
    }
    if (stale()) return;
    page.playCheck.result = result;
    if (result) render(page, result);
    else clear(page);
}

// The flag keeps a second copy of this module (loaded under another URL) from polling too.
if (typeof document !== 'undefined' && !window.playCheckStarted) {
    window.playCheckStarted = true;
    // Track changes re-check at once; the interval catches navigation between items.
    document.addEventListener('change', e => {
        if (e.target instanceof HTMLSelectElement && e.target.closest('.itemDetailPage')) tick();
    });
    // shortcut: polls once a second instead of hooking jellyfin-web's router; cheap, and survives web client updates.
    setInterval(tick, 1000);
}
