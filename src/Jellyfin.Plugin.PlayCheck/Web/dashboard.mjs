// PlayCheck dashboard: a codec matrix of every known client plus details for the selected one.
import { t, locale, relativeTime, bitrate } from './i18n.mjs';
import { ensureStyles, icon, el } from './theme.mjs';

const list = s => (s || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
// Like the server's ContainerHelper: an empty field covers everything, a leading "-" everything but the list.
const covers = (field, value) => !field || (field.startsWith('-') ? !list(field.slice(1)).includes(value) : list(field).includes(value));
const videoProfiles = p => (p.DirectPlayProfiles || []).filter(d => d.Type === 'Video');

// "Any codec" counts only for these: LG and Samsung TVs send it for asf, wmv, avi and mpg, which says nothing about TrueHD in an mkv.
const CONTAINERS = ['mkv', 'mp4'];
const direct = (profile, field, codec) => videoProfiles(profile)
    .some(d => covers(d[field], codec) && (d[field] || CONTAINERS.some(c => covers(d.Container, c))));

const videoDirect = (profile, codec) => direct(profile, 'VideoCodec', codec);
const audioDirect = (profile, codecs) => codecs.some(c => direct(profile, 'AudioCodec', c));

/** Whether a codec plays with a video range type (SDR, HDR10, DOVI…) in mkv or mp4; no condition on the range = allowed. */
function rangeDirect(profile, codec, range) {
    const plays = container => videoProfiles(profile).some(d => covers(d.VideoCodec, codec) && covers(d.Container, container));
    return CONTAINERS.filter(plays).some(container => (profile.CodecProfiles || [])
        .filter(cp => cp.Type === 'Video' && covers(cp.Codec, codec) && covers(cp.Container, container))
        .flatMap(cp => cp.Conditions || [])
        .filter(c => c.Property === 'VideoRangeType')
        .every(c => {
            const values = (c.Value || '').split('|');
            if (c.Condition === 'EqualsAny' || c.Condition === 'Equals') return values.includes(range);
            if (c.Condition === 'NotEquals') return !values.includes(range);
            return true;
        }));
}

const hdr = (profile, codecs, ranges) => codecs.some(c => ranges.some(r => rangeDirect(profile, c, r)));
// Any Dolby Vision variant counts, including profiles with an HDR10/HLG/SDR base layer (e.g. profile 8).
const DOVI = ['DOVI', 'DOVIWithHDR10', 'DOVIWithHLG', 'DOVIWithSDR'];

function subtitle(profile, formats) {
    const ok = (profile.SubtitleProfiles || []).some(s => formats.includes((s.Format || '').toLowerCase()) && s.Method !== 'Encode');
    return ok ? 'direct' : 'burn';
}

/** Matrix rows: [group, label, note, (profile) => true | false | 'direct' | 'burn' | text]. */
export const ROWS = [
    ['video', 'H.264', '', p => videoDirect(p, 'h264')],
    ['video', 'HEVC', '', p => videoDirect(p, 'hevc')],
    ['video', 'HEVC HDR', 'HDR10', p => hdr(p, ['hevc'], ['HDR10'])],
    ['video', 'Dolby Vision', '', p => hdr(p, ['hevc', 'av1'], DOVI)],
    ['video', 'AV1', '', p => videoDirect(p, 'av1')],
    ['video', 'VP9', '', p => videoDirect(p, 'vp9')],
    ['audio', 'AAC', '', p => audioDirect(p, ['aac'])],
    ['audio', 'AC3', '', p => audioDirect(p, ['ac3'])],
    ['audio', 'E-AC3', '', p => audioDirect(p, ['eac3'])],
    ['audio', 'DTS', '', p => audioDirect(p, ['dts', 'dca'])],
    ['audio', 'TrueHD', '', p => audioDirect(p, ['truehd'])],
    ['audio', 'FLAC', '', p => audioDirect(p, ['flac'])],
    ['audio', 'Opus', '', p => audioDirect(p, ['opus'])],
    ['subtitles', 'SRT · VTT', '', p => subtitle(p, ['srt', 'subrip', 'vtt', 'webvtt'])],
    ['subtitles', 'ASS · SSA', '', p => subtitle(p, ['ass', 'ssa'])],
    ['subtitles', 'PGS', '', p => subtitle(p, ['pgssub', 'pgs'])],
    ['limits', 'containers', '', p => [...new Set(videoProfiles(p).flatMap(d => list(d.Container)))].slice(0, 4).join(' ')],
    ['limits', 'maxBitrate', '', p => bitrate(p.MaxStreamingBitrate)]
];

function level(codec, value) {
    const v = Number(value);
    if (codec === 'h264') return (v / 10).toFixed(1);
    if (codec === 'hevc') return (v / 30).toFixed(1);
    if (codec === 'av1') return `${2 + (v >> 2)}.${v & 3}`;
    return value;
}

/** Codec profile conditions in plain language: [{ codec, text }]. */
export function limits(profile, lang = locale()) {
    const out = [];
    for (const cp of profile.CodecProfiles || []) {
        const codec = (cp.Codec || '').split(',')[0].toLowerCase();
        const parts = [];
        let width;
        for (const c of cp.Conditions || []) {
            const { Property: p, Condition: op, Value: v } = c;
            if (p === 'VideoLevel' && op === 'LessThanEqual') parts.push(t('upToLevel', { level: level(codec, v) }, lang));
            else if ((p === 'VideoBitDepth' || p === 'AudioBitDepth') && op === 'LessThanEqual') parts.push(t('bitDepth', { bits: v }, lang));
            else if (p === 'VideoRangeType' && op === 'EqualsAny') parts.push(v.split('|').join(', '));
            else if (p === 'IsInterlaced' && op === 'NotEquals' && v === 'true') parts.push(t('progressiveOnly', {}, lang));
            else if (p === 'AudioChannels' && op === 'LessThanEqual') parts.push(t('upToChannels', { channels: v }, lang));
            else if (p === 'Width' && op === 'LessThanEqual') width = v;
            else if (p === 'Height' && op === 'LessThanEqual' && width) parts.push(t('upToResolution', { width, height: v }, lang));
            else if (p === 'IsSecondaryAudio' || p === 'VideoProfile' || p === 'AudioProfile') continue; // noise for people
            else parts.push(`${p} ${op} ${v}`);
        }
        if (parts.length) out.push({ codec: cp.Codec ? cp.Codec.toUpperCase().replace(/,/g, ', ') : cp.Type, text: parts.join(' · ') });
    }
    return out;
}

export function transcodeTarget(profile) {
    const tp = (profile.TranscodingProfiles || []).find(p => p.Type === 'Video');
    if (!tp) return '';
    const codecs = s => list(s).map(c => c.toUpperCase()).join(' / ');
    return `${(tp.Protocol || tp.Container || '').toUpperCase()} · ${codecs(tp.VideoCodec)} + ${codecs(tp.AudioCodec)}`;
}

export function deviceIcon(client = '') {
    const c = client.toLowerCase();
    if (/android tv|fire|roku|tizen|webos|kodi|\btv\b/.test(c)) return 'tv';
    if (/ios|iphone|swiftfin|android|mobile/.test(c)) return 'smartphone';
    if (/ipad|tablet/.test(c)) return 'tablet';
    if (/web|chrome|firefox|safari|edge|media player|desktop|theater/.test(c)) return 'laptop';
    return 'devices';
}

function cell(value) {
    if (value === true) return icon('check_circle', 'ok');
    if (value === false) return icon('sync', 'warn');
    if (value === 'direct') return icon('check_circle', 'ok');
    if (value === 'burn') return el('span', { class: 'pc-burn pc-warn' }, icon('sync', 'warn'), t('burnIn'));
    return el('span', { class: 'pc-muted' }, value);
}

function matrix(clients, selected, onSelect) {
    const sel = i => (i === selected ? 'pc-sel' : undefined);
    const head = el('tr', {}, el('th', {}),
        clients.map((c, i) => el('th', { class: sel(i), scope: 'col', tabindex: '0', onclick: () => onSelect(i), onkeydown: e => e.key === 'Enter' && onSelect(i) },
            el('div', { class: 'pc-client' }, icon(deviceIcon(c.Client)), el('b', {}, c.DeviceName || c.DeviceId),
                el('small', { class: 'pc-muted' }, `${c.Client || ''} · ${relativeTime(c.LastSeen)}`)))));
    const body = [];
    let group;
    for (const [g, label, note, fn] of ROWS) {
        if (g !== group) {
            group = g;
            body.push(el('tr', { class: 'pc-group' }, el('td', {}, el('span', { class: 'pc-label' }, t('group.' + g))),
                clients.map((_, i) => el('td', { class: sel(i) }))));
        }
        body.push(el('tr', {},
            el('td', {}, g === 'limits' ? t(label) : label, note && el('span', { class: 'pc-sub pc-muted' }, note)),
            clients.map((c, i) => el('td', { class: sel(i) }, cell(fn(c.Profile || {}))))));
    }
    return el('div', { class: 'pc-matrix-wrap' }, el('table', { class: 'pc-matrix' }, el('thead', {}, head), el('tbody', {}, body)));
}

function panel(client) {
    const p = client.Profile || {};
    const rows = limits(p);
    const raw = el('pre', { hidden: true }, JSON.stringify(p, null, 2));
    const toggle = el('button', { class: 'pc-link pc-ok', type: 'button' }, icon('data_object', 'ok'), el('span', {}, t('viewRaw')));
    toggle.addEventListener('click', () => {
        raw.hidden = !raw.hidden;
        toggle.lastChild.textContent = t(raw.hidden ? 'viewRaw' : 'hideRaw');
    });
    return el('aside', { class: 'pc-panel' },
        el('div', {},
            el('h3', {}, icon(deviceIcon(client.Client)), client.DeviceName || client.DeviceId),
            el('div', { class: 'pc-muted', style: 'font-size:.87em; line-height:1.6; margin-top:.4em' },
                [client.Client, client.AppVersion].filter(Boolean).join(' ') + (client.UserName ? ' · ' + client.UserName : ''), el('br'),
                t('lastSeen', { time: relativeTime(client.LastSeen) }) + ', ' + t('source.' + client.Source))),
        el('div', {}, el('span', { class: 'pc-label' }, t('codecLimits')),
            rows.length
                ? el('dl', {}, rows.map(r => el('div', {}, el('dt', {}, r.codec), el('dd', { class: 'pc-muted' }, r.text))))
                : el('p', { class: 'pc-muted' }, t('noCodecLimits'))),
        transcodeTarget(p) && el('div', { style: 'display:flex; flex-direction:column; gap:.5em' }, el('span', { class: 'pc-label' }, t('whenConverted')), el('span', {}, transcodeTarget(p))),
        el('div', {}, toggle, raw));
}

export function render(host, clients, note) {
    ensureStyles();
    let selected = 0;
    const draw = () => {
        host.replaceChildren(el('div', { class: 'pc-root pc-dashboard' },
            el('div', { class: 'pc-head' },
                el('div', {}, el('h2', {}, t('title')), el('p', { class: 'pc-muted' }, t('intro'))),
                el('div', { class: 'pc-legend pc-muted' },
                    el('span', {}, icon('check_circle', 'ok'), t('legendDirect')),
                    el('span', {}, icon('sync', 'warn'), t('legendConverted')))),
            note && el('p', { class: 'pc-error' }, note),
            clients.length
                ? el('div', { class: 'pc-body' }, matrix(clients, selected, i => { selected = i; draw(); }), panel(clients[selected]))
                : el('p', { class: 'pc-muted' }, t('noClients'))));
    };
    draw();
}

// This page sends no device profile by itself, so run one direct-play check against any library item:
// the server then records this browser like any other client.
export async function registerSelf() {
    const api = window.ApiClient;
    // Imported here, not at the top: a tab still holding an older playcheck.mjs must not break the whole page.
    const { check } = await import('./playcheck.mjs');
    const { Items } = await api.getItems(api.getCurrentUserId(),
        { Recursive: true, IncludeItemTypes: 'Movie,Episode,Video,MusicVideo,Audio', Limit: 1, EnableTotalRecordCount: false });
    if (Items[0]) await check(Items[0].Id);
}

// show is a parameter so tests can run this without a DOM.
export async function load(host, show = render) {
    const api = window.ApiClient;
    const fetchClients = () => api.getJSON(api.getUrl('PlayCheck/Clients'));
    try {
        const clients = await fetchClients();
        show(host, clients);
        try {
            // Only while this browser is missing, so opening the page doesn't count as activity for it.
            if (clients.some(c => c.DeviceId === api.deviceId())) return;
            await registerSelf();
            show(host, await fetchClients());
        } catch (e) {
            console.warn('PlayCheck: could not register this browser', e);
            show(host, clients, t('selfFailed', { message: (e && (e.status || e.message)) || e }));
        }
    } catch (e) {
        ensureStyles();
        host.replaceChildren(el('p', { class: 'pc-root pc-error' }, t('loadFailed', { message: (e && (e.status || e.message)) || e })));
    }
}
