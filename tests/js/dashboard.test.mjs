import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROWS, limits, transcodeTarget, deviceIcon } from '../../src/Jellyfin.Plugin.PlayCheck/Web/dashboard.mjs';

// A real device profile sent by Jellyfin Web 12.4 in Chrome on macOS.
const chrome = JSON.parse(readFileSync(new URL('./fixtures/chrome-web-profile.json', import.meta.url)));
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
