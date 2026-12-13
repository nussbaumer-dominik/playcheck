// Run with: node --test tests/js
const test = require('node:test');
const assert = require('node:assert');
const { analyse, category } = require('../../src/Jellyfin.Plugin.PlayCheck/Web/playcheck.js');

const streams = [
    { Type: 'Video', Index: 0, Codec: 'hevc', Profile: 'Main 10', BitDepth: 10, VideoRangeType: 'SDR' },
    { Type: 'Audio', Index: 1, Codec: 'ac3', Channels: 6 },
    { Type: 'Subtitle', Index: 2, Codec: 'pgssub', DeliveryMethod: 'Encode' }
];
const transcoding = reasons => `/videos/x/master.m3u8?VideoCodec=h264&TranscodeReasons=${reasons}`;
const row = (result, name) => result.rows.find(r => r.name === name);

test('direct play has no problem rows', () => {
    const r = analyse({ SupportsDirectPlay: true, Container: 'mkv', MediaStreams: streams.slice(0, 2) }, 1, -1);
    assert.strictEqual(r.method, 'Direct Play');
    assert.ok(r.rows.every(x => !x.bad));
});

test('audio codec transcode flags only audio', () => {
    const r = analyse({ Container: 'mkv', MediaStreams: streams.slice(0, 2), TranscodingUrl: transcoding('AudioCodecNotSupported') }, 1, -1);
    assert.strictEqual(r.method, 'Transcode');
    assert.deepStrictEqual(row(r, 'Audio').issues, ['codec not supported']);
    assert.ok(row(r, 'Audio').bad);
    assert.ok(!row(r, 'Video').bad);
    assert.strictEqual(row(r, 'Video').what, 'HEVC Main 10 10-bit');
});

test('container-only problem is a direct stream', () => {
    const r = analyse({ SupportsDirectStream: true, Container: 'avi', MediaStreams: streams.slice(0, 2), TranscodingUrl: transcoding('ContainerNotSupported') }, 1, -1);
    assert.strictEqual(r.method, 'Direct Stream');
    assert.ok(row(r, 'Container').bad);
    assert.ok(!row(r, 'Video').bad && !row(r, 'Audio').bad);
});

test('burned-in subtitles mark video and subtitles', () => {
    const r = analyse({ Container: 'mkv', MediaStreams: streams, TranscodingUrl: transcoding('SubtitleCodecNotSupported') }, 1, 2);
    assert.ok(row(r, 'Subtitles').bad);
    assert.ok(row(r, 'Video').issues.includes('subtitles burned in'));
});

test('transcode without reasons says so', () => {
    const r = analyse({ Container: 'mkv', MediaStreams: streams.slice(0, 2), TranscodingUrl: '/videos/x/master.m3u8?VideoCodec=h264' }, 1, -1);
    assert.ok(row(r, 'Other'));
});

test('reason categories', () => {
    assert.strictEqual(category('VideoLevelNotSupported'), 'Video');
    assert.strictEqual(category('RefFramesNotSupported'), 'Video');
    assert.strictEqual(category('AudioChannelsNotSupported'), 'Audio');
    assert.strictEqual(category('SecondaryAudioNotSupported'), 'Audio');
    assert.strictEqual(category('SubtitleCodecNotSupported'), 'Subtitles');
    assert.strictEqual(category('ContainerBitrateExceedsLimit'), 'Container');
});
