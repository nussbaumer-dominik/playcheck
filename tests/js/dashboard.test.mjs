import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROWS, limits, transcodeTarget, deviceIcon, registerSelf, load } from '../../src/Jellyfin.Plugin.PlayCheck/Web/dashboard.mjs';
import { check } from '../../src/Jellyfin.Plugin.PlayCheck/Web/playcheck.mjs';

// A real device profile sent by Jellyfin Web 12.4 in Chrome on macOS.
const chrome = JSON.parse(readFileSync(new URL('./fixtures/chrome-web-profile.json', import.meta.url)));
// The direct play, codec and subtitle parts of a real profile sent by Jellyfin Web on an LG TV (webOS).
const lg = JSON.parse(readFileSync(new URL('./fixtures/lg-webos-profile.json', import.meta.url)));
const row = (label, profile) => ROWS.find(r => r[1] === label)[3](profile);

test('matrix rows from the Chrome profile', () => {
    assert.equal(row('H.264', chrome), true);
    assert.equal(row('HEVC', chrome), true);
    assert.equal(row('HEVC HDR', chrome), true);
    assert.equal(row('Dolby Vision', chrome), false);
    assert.equal(row('AV1', chrome), true);
    assert.equal(row('AAC', chrome), true);
    assert.equal(row('AC3', chrome), false);
    assert.equal(row('TrueHD', chrome), false);
    assert.equal(row('FLAC', chrome), true);
    assert.equal(row('SRT · VTT', chrome), 'direct');
    assert.equal(row('ASS · SSA', chrome), 'direct');
    assert.equal(row('PGS', chrome), 'burn');
    assert.match(row('containers', chrome), /mp4/);
});

test('empty codec fields mean any codec', () => {
    const tv = { DirectPlayProfiles: [{ Type: 'Video', Container: 'mkv' }], SubtitleProfiles: [{ Format: 'pgssub', Method: 'Embed' }] };
    assert.equal(row('TrueHD', tv), true);
    assert.equal(row('AV1', tv), true);
    assert.equal(row('PGS', tv), 'direct');
    assert.equal(row('ASS · SSA', tv), 'burn');
});

test('matrix rows from the LG TV profile', () => {
    // "Any codec" for wmv, asf, avi and mpg must not tick codecs the TV doesn't list for mkv and mp4.
    const labels = ['HEVC', 'HEVC HDR', 'Dolby Vision', 'AV1', 'AC3', 'E-AC3', 'DTS', 'TrueHD', 'FLAC'];
    assert.deepEqual(labels.map(l => row(l, lg)), [true, true, true, true, true, true, false, false, true]);

    // Without AV1 the Dolby Vision answer comes from HEVC, whose stricter limit is for all containers but "-mp4,ts,mkv".
    const noAv1 = JSON.parse(JSON.stringify(lg).replaceAll(',av1', ''));
    assert.equal(row('AV1', noAv1), false);
    assert.equal(row('Dolby Vision', noAv1), true);
});

test('HDR counts only in a container the codec plays in', () => {
    const tv = {
        DirectPlayProfiles: [{ Type: 'Video', Container: 'mkv', VideoCodec: 'hevc' }, { Type: 'Video', Container: 'mp4', VideoCodec: 'h264' }],
        CodecProfiles: [{ Type: 'Video', Codec: 'hevc', Container: 'mkv', Conditions: [{ Condition: 'EqualsAny', Property: 'VideoRangeType', Value: 'SDR' }] }]
    };
    assert.deepEqual(['HEVC', 'HEVC HDR', 'Dolby Vision'].map(l => row(l, tv)), [true, false, false]);
});

test('codec limits in plain language', () => {
    const rows = limits(chrome, 'en');
    const h264 = rows.find(r => r.codec === 'H264');
    assert.match(h264.text, /up to level 5\.2/);
    assert.match(h264.text, /progressive only/);
    assert.ok(!rows.some(r => /IsSecondaryAudio/.test(r.text)), 'noise conditions are hidden');
    assert.match(limits(chrome, 'de').find(r => r.codec === 'H264').text, /bis Level 5,2|bis Level 5\.2/);
});

test('transcode target and device icons', () => {
    assert.match(transcodeTarget(chrome), /^HLS · .*\+ /);
    assert.equal(deviceIcon('Jellyfin Android TV'), 'tv');
    assert.equal(deviceIcon('Swiftfin iOS'), 'smartphone');
    assert.equal(deviceIcon('Jellyfin Web'), 'laptop');
    assert.equal(deviceIcon('Something else'), 'devices');
});

test('range conditions honour their operator', () => {
    const base = { DirectPlayProfiles: [{ Type: 'Video', Container: 'mkv', VideoCodec: 'hevc' }] };
    const withRange = (Condition, Value) => ({ ...base, CodecProfiles: [{ Type: 'Video', Codec: 'hevc', Conditions: [{ Property: 'VideoRangeType', Condition, Value }] }] });
    assert.equal(row('Dolby Vision', base), true, 'no condition = any range');
    assert.equal(row('HEVC HDR', base), true);
    assert.equal(row('Dolby Vision', withRange('NotEquals', 'DOVI')), true, 'profile 8 (DOVIWithHDR10) still direct');
    assert.equal(row('Dolby Vision', withRange('EqualsAny', 'SDR|HDR10|HLG')), false);
    assert.equal(row('Dolby Vision', withRange('EqualsAny', 'SDR|DOVIWithHDR10')), true);
    assert.equal(row('HEVC HDR', withRange('NotEquals', 'DOVI')), true);
    assert.equal(row('Dolby Vision', withRange('EqualsAny', 'SDR|HDR10|DOVI')), true);
    assert.equal(row('HEVC HDR', withRange('EqualsAny', 'SDR|HLG')), false);
});

// A stand-in for jellyfin-web: its webpack runtime (one module exporting an appHost) and its ApiClient.
function fakeWeb(t, { items = [{ Id: 'i1' }], clients = [], getItems } = {}) {
    const calls = { posts: [], lists: 0, shown: [], profile: { MaxStreamingBitrate: 1 } };
    const req = Object.assign(() => ({ appHost: { getDeviceProfile: async () => calls.profile } }), { m: { 1: () => 'getDeviceProfile' } });
    globalThis.window = {
        webpackChunk: { push: ([, , cb]) => cb(req) },
        ApiClient: {
            getCurrentUserId: () => 'u',
            deviceId: () => 'd1',
            getUrl: p => p,
            getJSON: async () => { calls.lists++; return clients; },
            getItems: getItems || (async () => ({ Items: items })),
            getItem: async (userId, id) => ({ Id: id, MediaType: 'Video' }),
            getEndpointInfo: async () => ({ IsInNetwork: true }),
            getCurrentUser: async () => ({ Policy: {} }),
            ajax: async o => { calls.posts.push(o); return { ErrorCode: 'NoCompatibleStream' }; }
        }
    };
    globalThis.localStorage = { getItem: () => null }; // playback quality on Auto
    t.after(() => { delete globalThis.window; delete globalThis.localStorage; });
    calls.show = (host, list, note) => calls.shown.push({ list, note });
    return calls;
}

test('registerSelf sends this browser\'s profile through PlaybackInfo', async t => {
    const calls = fakeWeb(t);
    calls.profile = { Name: 'Jellyfin Media Player' }; // sends no MaxStreamingBitrate
    await registerSelf();
    assert.equal(calls.posts[0].url, 'Items/i1/PlaybackInfo');
    const body = JSON.parse(calls.posts[0].data);
    assert.deepEqual(body.DeviceProfile, calls.profile);
    assert.equal(body.MaxStreamingBitrate, 120e6); // not left to the server's 8 Mbps default
});

test('the check uses the transcoding permission of the signed-in user', async t => {
    fakeWeb(t);
    window.ApiClient.getCurrentUser = async () => ({ Policy: { EnableVideoPlaybackTranscoding: false } });
    window.ApiClient.ajax = async () => ({ MediaSources: [{ Id: 's', MediaStreams: [{ Type: 'Video', Index: 0 }], TranscodingUrl: '/x?TranscodeReasons=VideoCodecNotSupported' }] });
    assert.equal((await check('i1')).summary, 'notAllowed');
});

test('registerSelf sends nothing for an empty library', async t => {
    const calls = fakeWeb(t, { items: [] });
    await registerSelf();
    assert.equal(calls.posts.length, 0);
});

test('load shows the stored list first, then registers and reloads', async t => {
    const calls = fakeWeb(t);
    await load(null, calls.show);
    assert.equal(calls.posts.length, 1);
    assert.equal(calls.lists, 2);
    assert.equal(calls.shown.length, 2);
});

test('load keeps the list and says why when registering fails', async t => {
    const calls = fakeWeb(t, { clients: [{ DeviceId: 'tv' }], getItems: async () => { throw new Error('boom'); } });
    t.mock.method(console, 'warn', () => {});
    await load(null, calls.show);
    assert.equal(calls.lists, 1);
    assert.deepEqual(calls.shown[1].list, [{ DeviceId: 'tv' }]);
    assert.match(calls.shown[1].note, /boom/);
});

test('load does not register a browser that is already listed', async t => {
    const calls = fakeWeb(t, { clients: [{ DeviceId: 'd1' }] });
    await load(null, calls.show);
    assert.equal(calls.posts.length, 0);
    assert.equal(calls.shown.length, 1);
});
