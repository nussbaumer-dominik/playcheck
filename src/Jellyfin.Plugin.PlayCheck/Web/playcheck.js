// PlayCheck: shows on the item detail page whether this client can direct play the selected version/tracks.
(function () {
    'use strict';

    const VIDEO = ['RefFramesNotSupported', 'AnamorphicVideoNotSupported', 'InterlacedVideoNotSupported', 'UnknownVideoStreamInfo'];
    const AUDIO = ['SecondaryAudioNotSupported', 'UnknownAudioStreamInfo'];
    let profilePromise = null;

    // jellyfin-web does not expose its device profile, so find its appHost module in the webpack runtime.
    // That is the exact profile the client sends when it starts playback (including desktop/TV wrapper apps).
    async function getProfile(item) {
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
                    return value.getDeviceProfile(item);
                }
            }
        }
        throw new Error('device profile not found in web client');
    }

    function category(reason) {
        if (reason === 'SubtitleCodecNotSupported') return 'Subtitles';
        if (reason.startsWith('Video') || VIDEO.includes(reason)) return 'Video';
        if (reason.startsWith('Audio') || AUDIO.includes(reason)) return 'Audio';
        return 'Container';
    }

    function label(reason) {
        return reason.replace(/^(Video|Audio|Subtitle)/, '').replace(/NotSupported$/, ' not supported')
            .replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().trim();
    }

    function describe(stream) {
        if (!stream) return '';
        return [stream.Codec && stream.Codec.toUpperCase(), stream.Profile, stream.BitDepth && stream.BitDepth + '-bit',
            stream.Channels && stream.Channels + 'ch', stream.Type === 'Video' && stream.VideoRangeType !== 'SDR' && stream.VideoRangeType,
            stream.Type === 'Subtitle' && stream.DeliveryMethod && '→ ' + stream.DeliveryMethod.toLowerCase()]
            .filter(v => v && v !== 'Unknown').join(' ');
    }

    function analyse(source, audioIndex, subtitleIndex) {
        const reasons = source.TranscodingUrl
            ? (new URLSearchParams(source.TranscodingUrl.split('?')[1]).get('TranscodeReasons') || '').split(',').filter(Boolean)
            : [];
        const streams = source.MediaStreams || [];
        const video = streams.find(s => s.Type === 'Video');
        const audio = streams.find(s => s.Type === 'Audio' && s.Index === audioIndex) || streams.find(s => s.Type === 'Audio');
        const sub = subtitleIndex >= 0 ? streams.find(s => s.Type === 'Subtitle' && s.Index === subtitleIndex) : null;
        const by = c => reasons.filter(r => category(r) === c).map(label);
        const burnIn = sub && sub.DeliveryMethod === 'Encode';

        let method = 'Transcode';
        if (source.SupportsDirectPlay) method = 'Direct Play';
        else if (source.SupportsDirectStream) method = 'Direct Stream';

        const rows = [];
        rows.push({ name: 'Container', what: (source.Container || '').toUpperCase(), issues: by('Container'), bad: method !== 'Direct Play' && by('Container').length > 0 });
        if (video) rows.push({ name: 'Video', what: describe(video), issues: by('Video').concat(burnIn ? ['subtitles burned in'] : []), bad: method === 'Transcode' && (by('Video').length > 0 || burnIn) });
        if (audio) rows.push({ name: 'Audio', what: describe(audio), issues: by('Audio'), bad: method === 'Transcode' && by('Audio').length > 0 });
        if (sub) rows.push({ name: 'Subtitles', what: describe(sub), issues: burnIn ? ['burned into video'] : by('Subtitles'), bad: burnIn });
        if (method !== 'Direct Play' && !reasons.length && !burnIn) rows.push({ name: 'Other', what: '', issues: ['server did not give a reason (e.g. bitrate limit or user policy)'], bad: true });
        return { method, rows, reasons };
    }

    function render(host, result) {
        const box = document.createElement('div');
        box.className = 'playCheck';
        box.style.cssText = 'margin:1em 0;padding:.6em .9em;border-radius:.4em;background:rgba(255,255,255,.06);line-height:1.6';
        const colour = { 'Direct Play': '#4caf50', 'Direct Stream': '#ffb300', Transcode: '#f44336' };

        const head = document.createElement('div');
        const badge = document.createElement('span');
        badge.textContent = result.error ? 'PlayCheck' : result.method;
        badge.style.cssText = `font-weight:600;padding:.1em .5em;border-radius:.3em;color:#000;background:${result.error ? '#9e9e9e' : colour[result.method]}`;
        head.appendChild(badge);
        const note = document.createElement('span');
        note.style.cssText = 'margin-left:.6em;opacity:.8';
        note.textContent = result.error ? result.error
            : result.method === 'Direct Play' ? 'this client plays the file as is'
            : result.method === 'Direct Stream' ? 'streams are copied, only the container is remuxed'
            : 'the server will convert part of this file for this client';
        head.appendChild(note);
        box.appendChild(head);

        for (const row of result.rows || []) {
            const line = document.createElement('div');
            const mark = row.bad ? '✗' : '✓';
            line.textContent = `${mark} ${row.name}${row.what ? ': ' + row.what : ''}${row.issues.length ? ' (' + row.issues.join(', ') + ')' : ''}`;
            line.style.color = row.bad ? '#ff8a80' : '';
            box.appendChild(line);
        }
        if (result.reasons && result.reasons.length) box.title = 'TranscodeReasons: ' + result.reasons.join(', ');

        host.querySelectorAll('.playCheck').forEach(e => e.remove());
        host.querySelector('.trackSelections').after(box);
    }

    async function check(page, itemId, sourceId, audioIndex, subtitleIndex) {
        const api = window.ApiClient;
        const userId = api.getCurrentUserId();
        const item = await api.getItem(userId, itemId);
        if (item.MediaType !== 'Video' && item.MediaType !== 'Audio') return null;
        if (!profilePromise) profilePromise = getProfile(item);
        const profile = await profilePromise;
        const info = await api.ajax({
            type: 'POST',
            url: api.getUrl(`Items/${itemId}/PlaybackInfo`),
            contentType: 'application/json',
            dataType: 'json',
            data: JSON.stringify({
                UserId: userId,
                DeviceProfile: profile,
                MaxStreamingBitrate: profile.MaxStreamingBitrate,
                MediaSourceId: sourceId || undefined,
                AudioStreamIndex: audioIndex,
                SubtitleStreamIndex: subtitleIndex,
                StartTimeTicks: 0,
                IsPlayback: false,
                AutoOpenLiveStream: false
            })
        });
        if (info.ErrorCode) return { error: 'playback not possible: ' + info.ErrorCode };
        const source = info.MediaSources.find(s => s.Id === sourceId) || info.MediaSources[0];
        return analyse(source, audioIndex, subtitleIndex);
    }

    // Unit tests (node) load this file as a module: export the pure logic, skip the browser loop.
    if (typeof module === 'object' && module.exports) {
        module.exports = { analyse, category, label };
        return;
    }

    // shortcut: polls once a second instead of hooking jellyfin-web's router; cheap, and survives web client updates.
    setInterval(async () => {
        const page = document.querySelector('.itemDetailPage:not(.hide)');
        const id = new URLSearchParams(location.hash.split('?')[1] || '').get('id');
        if (!page || !id || !page.querySelector('.trackSelections') || !window.ApiClient) return;
        const val = cls => page.querySelector('select.' + cls)?.value;
        const num = v => (v === undefined || v === '' ? undefined : parseInt(v, 10));
        const sourceId = val('selectSource');
        const audio = num(val('selectAudio'));
        const subtitle = num(val('selectSubtitles'));
        const key = [id, sourceId, audio, subtitle].join('|');
        if (page.dataset.playCheckKey === key) return;
        page.dataset.playCheckKey = key;
        page.querySelectorAll('.playCheck').forEach(e => e.remove());
        let result;
        try {
            result = await check(page, id, sourceId, audio, subtitle);
        } catch (e) {
            result = { error: 'check failed: ' + (e && e.message || e) };
        }
        if (result && page.dataset.playCheckKey === key) render(page, result);
    }, 1000);
})();
