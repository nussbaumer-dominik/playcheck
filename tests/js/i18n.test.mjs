import test from 'node:test';
import assert from 'node:assert/strict';
import { t, languages, keys, table, relativeTime } from '../../src/Jellyfin.Plugin.PlayCheck/Web/i18n.mjs';

test('every language has every key', () => {
    for (const lang of languages) {
        assert.deepEqual(keys.filter(k => !(k in table(lang))), [], `missing in ${lang}`);
    }
});

test('placeholders, region codes and fallback', () => {
    assert.equal(t('checkFailed', { message: 'x' }, 'en'), 'Check failed: x');
    assert.equal(t('method.Transcode', {}, 'de-AT'), 'Transkodierung');
    assert.equal(t('method.Transcode', {}, 'xx'), 'Transcode');
});

test('relative time follows the locale', () => {
    const now = Date.parse('2026-12-13T12:00:00Z');
    assert.equal(relativeTime('2026-12-13T10:00:00Z', 'en', now), '2 hours ago');
    assert.equal(relativeTime('2026-12-13T10:00:00Z', 'de', now), 'vor 2 Stunden');
});
