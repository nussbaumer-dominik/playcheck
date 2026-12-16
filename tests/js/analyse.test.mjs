// Run with: node --test tests/js/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, category, playable, savedMaxBitrate } from '../../src/Jellyfin.Plugin.PlayCheck/Web/playcheck.mjs';

test('only playable items get a strip', () => {
    assert.deepEqual(['Video', 'Audio', 'Unknown', 'Photo', undefined].map(MediaType => playable({ MediaType })), [true, true, false, false, false]);
});

const streams = [
    { Type: 'Video', Index: 0, Codec: 'hevc', Profile: 'Main 10', BitDepth: 10, VideoRangeType: 'HDR10' },
    { Type: 'Audio', Index: 1, Codec: 'truehd', Channels: 8 },
    { Type: 'Subtitle', Index: 2, Codec: 'pgssub', DeliveryMethod: 'Encode' },
    { Type: 'Subtitle', Index: 3, Codec: 'subrip', DeliveryMethod: 'External' }
];
const url = query => `/videos/x/master.m3u8?VideoCodec=h264,hevc&AudioCodec=aac&${query}`;

test('direct play: everything plays directly', () => {
    const r = analyse({ SupportsDirectPlay: true, Container: 'mkv', MediaStreams: streams }, 1, 3);
    assert.equal(r.method, 'DirectPlay');
    assert.equal(r.summary, 'playsAsIs');
    assert.deepEqual([r.parts.container.state, r.parts.video.state, r.parts.audio.state, r.parts.subtitle.state], ['direct', 'direct', 'direct', 'external']);
});

test('audio transcode: audio converted to the target codec, video copied', () => {
    const r = analyse({ Container: 'mkv', MediaStreams: streams, TranscodingUrl: url('TranscodeReasons=AudioCodecNotSupported') }, 1, -1);
    assert.equal(r.method, 'Transcode');
    assert.equal(r.summary, 'audioOnly');
    assert.equal(r.parts.audio.state, 'converted');
    assert.equal(r.parts.audio.target, 'AAC');
    assert.deepEqual(r.parts.audio.reasons, ['AudioCodecNotSupported']);
    assert.equal(r.parts.video.state, 'copied');
    assert.equal(r.parts.video.value, 'HEVC Main 10 10-bit HDR10');
    assert.equal(r.parts.subtitle, undefined);
});

test('container problem only: direct stream remux', () => {
    const r = analyse({ SupportsDirectStream: true, Container: 'avi', MediaStreams: streams.slice(0, 2), TranscodingUrl: url('TranscodeReasons=ContainerNotSupported') }, 1, -1);
    assert.equal(r.method, 'DirectStream');
    assert.equal(r.summary, 'remuxOnly');
    assert.equal(r.parts.container.state, 'remuxed');
    assert.deepEqual(r.parts.container.reasons, ['ContainerNotSupported']);
    assert.equal(r.parts.video.state, 'copied');
});

test('burned-in subtitles convert the video', () => {
    const r = analyse({ Container: 'mkv', MediaStreams: streams, TranscodingUrl: url('TranscodeReasons=SubtitleCodecNotSupported') }, 1, 2);
    assert.equal(r.summary, 'burnIn');
    assert.equal(r.parts.subtitle.state, 'burned');
    assert.equal(r.parts.video.state, 'converted');
    assert.equal(r.parts.video.target, 'H264');
});

test('video and audio converted', () => {
    const r = analyse({ Container: 'mkv', MediaStreams: streams, TranscodingUrl: url('TranscodeReasons=VideoRangeTypeNotSupported,AudioChannelsNotSupported') }, 1, -1);
    assert.equal(r.summary, 'bothConverted');
});

test('bitrate limit: video is converted only when it does not fit', () => {
    const run = (BitRate, limit, source) => analyse({
        ...source, Container: 'mkv', MediaStreams: [{ ...streams[0], BitRate }, streams[1]],
        TranscodingUrl: url(`VideoBitrate=${limit}&TranscodeReasons=ContainerBitrateExceedsLimit,AudioCodecNotSupported`)
    }, 1, -1);
    const over = run(24e6, 7360000);
    assert.equal(over.summary, 'bothConverted');
    assert.equal(over.parts.video.state, 'converted');
    assert.equal(over.parts.video.target, 'H264');
    assert.deepEqual(over.parts.container.reasons, ['ContainerBitrateExceedsLimit']);
    assert.equal(run(24e6, 27e6).summary, 'audioOnly'); // only the audio pushed the file over the limit
    assert.equal(run(undefined, 27e6).summary, 'bothConverted'); // the server never copies video of unknown bitrate
    assert.equal(run(undefined, 27e6, { RequiresOpening: true }).summary, 'audioOnly'); // except from live TV
});

test('streams above the limits in the transcoding URL are converted', () => {
    const run = query => analyse({
        Container: 'mkv', MediaStreams: [{ ...streams[0], BitRate: 5e6, Width: 3840 }, { Type: 'Audio', Index: 1, Codec: 'aac', BitRate: 640000 }],
        TranscodingUrl: url(query + '&TranscodeReasons=ContainerBitrateExceedsLimit')
    }, 1, -1).summary;
    assert.equal(run('VideoBitrate=616000&AudioBitrate=384000'), 'bothConverted');
    assert.equal(run('VideoBitrate=616000&AudioBitrate=640000'), 'videoConverted');
    assert.equal(run('VideoBitrate=5000000&AudioBitrate=640000&MaxWidth=1920'), 'videoConverted');
    assert.equal(run('VideoBitrate=5000000&AudioBitrate=640000&MaxWidth=3840'), 'remuxOnly'); // both streams fit
});

test('container problem reported as transcode: still only a remux', () => {
    const r = analyse({ Container: 'avi', MediaStreams: streams.slice(0, 2), TranscodingUrl: url('TranscodeReasons=ContainerNotSupported') }, 1, -1);
    assert.equal(r.summary, 'remuxOnly');
    assert.equal(r.parts.container.state, 'remuxed');
});

test('transcoding turned off for the user: streams are sent as they are', () => {
    const noVideo = { EnableVideoPlaybackTranscoding: false, EnableAudioPlaybackTranscoding: true };
    const none = { EnableVideoPlaybackTranscoding: false, EnableAudioPlaybackTranscoding: false };
    const run = (reasons, sub, policy) => analyse({ Container: 'mkv', MediaStreams: streams, TranscodingUrl: url('TranscodeReasons=' + reasons) }, 1, sub, policy);

    const mixed = run('VideoCodecNotSupported,AudioCodecNotSupported', -1, noVideo);
    assert.equal(mixed.summary, 'notAllowed');
    assert.deepEqual([mixed.parts.video.state, mixed.parts.video.target], ['blocked', undefined]);
    assert.deepEqual([mixed.parts.audio.state, mixed.parts.audio.target], ['converted', 'AAC']);

    const burn = run('SubtitleCodecNotSupported', 2, noVideo);
    assert.deepEqual([burn.summary, burn.parts.video.state, burn.parts.subtitle.state], ['notAllowed', 'blocked', 'blocked']);

    assert.equal(run('AudioCodecNotSupported', -1, noVideo).summary, 'audioOnly'); // the audio may still be converted
    assert.equal(run('ContainerNotSupported', -1, none).summary, 'remuxOnly'); // repackaging needs no transcoding

    const refused = analyse({ Container: 'mkv', MediaStreams: streams }, 1, -1, none); // no TranscodingUrl
    assert.equal(refused.summary, 'notAllowed');
    assert.deepEqual(Object.values(refused.parts).map(p => p.state), ['blocked', 'blocked', 'blocked']);

    assert.equal(analyse({ SupportsDirectPlay: true, Container: 'mkv', MediaStreams: streams }, 1, -1, none).summary, 'playsAsIs');
});

test('transcode without reasons', () => {
    const r = analyse({ Container: 'mkv', MediaStreams: streams, TranscodingUrl: '/videos/x/master.m3u8?VideoCodec=h264' }, 1, -1);
    assert.equal(r.summary, 'unknownReason');
});

test('reason categories', () => {
    assert.equal(category('VideoLevelNotSupported'), 'video');
    assert.equal(category('RefFramesNotSupported'), 'video');
    assert.equal(category('AudioChannelsNotSupported'), 'audio');
    assert.equal(category('SecondaryAudioNotSupported'), 'audio');
    assert.equal(category('SubtitleCodecNotSupported'), 'subtitle');
    assert.equal(category('ContainerBitrateExceedsLimit'), 'container');
});

test('savedMaxBitrate mirrors jellyfin-web playback settings', () => {
    const store = items => ({ getItem: k => items[k] ?? null });
    const fixed = (net, value) => ({ [`enableautobitratebitrate-Video-${net}`]: 'false', [`maxbitrate-Video-${net}`]: value });
    assert.equal(savedMaxBitrate(store(fixed(false, '8000000')), false, 'Video', 120e6), 8e6);
    assert.equal(savedMaxBitrate(store(fixed(true, '40000000')), true, 'Video', 120e6), 40e6);
    assert.equal(savedMaxBitrate(store(fixed(true, '40000000')), false, 'Video', 120e6), 120e6); // other network is still auto
    assert.equal(savedMaxBitrate(store({}), false, 'Video', 120e6), 120e6); // auto is the default
    assert.equal(savedMaxBitrate(store({}), true, 'Video', undefined), 120e6); // Jellyfin Media Player's profile has no maximum
    assert.equal(savedMaxBitrate(store({ 'maxbitrate-Video-false': '4000000' }), false, 'Video', 120e6), 120e6); // auto ignores an old fixed value
    assert.equal(savedMaxBitrate(store({ 'enableautobitratebitrate-Video-true': 'false' }), true, 'Video', 120e6), 1.5e6); // jellyfin-web default
    assert.equal(savedMaxBitrate(store({ 'maxbitrate-Audio-true': '1' }), true, 'Audio', 120e6), 150e6);
});
