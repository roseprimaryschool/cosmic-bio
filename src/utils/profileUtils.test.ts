import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_PROFILE } from '../data/defaultProfile';
import {
  calculatePollPercentages,
  clamp,
  formatAudioTime,
  formatCountdown,
  getNextPlaylistIndex,
  hexToRgba,
  isCopyOnlySocial,
  mergeProfile,
  parseBioPhrases,
  reorderItems,
  sanitizeHexColor,
  sanitizeLinkUrl,
  sanitizeMediaUrl,
} from './profileUtils';
import { confineUploadPath, resolveSafeUploadExt } from './uploadUtils';

test('formatAudioTime formats seconds as m:ss cleanly', () => {
  assert.equal(formatAudioTime(0), '0:00');
  assert.equal(formatAudioTime(9), '0:09');
  assert.equal(formatAudioTime(75), '1:15');
  assert.equal(formatAudioTime(-5), '0:00');
  assert.equal(formatAudioTime(Number.NaN), '0:00');
});

test('formatCountdown calculates days, hours, minutes, seconds and expiration', () => {
  const base = Date.UTC(2026, 0, 1, 0, 0, 0);
  const target = new Date(base + 2 * 86400_000 + 3 * 3600_000 + 4 * 60_000 + 5_000).toISOString();
  assert.deepEqual(formatCountdown(target, base), {
    days: 2,
    hours: 3,
    minutes: 4,
    seconds: 5,
    expired: false,
  });
  assert.deepEqual(formatCountdown(target, base + 999 * 86400_000), {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    expired: true,
  });
  assert.equal(formatCountdown('invalid-date', base), null);
});

test('parseBioPhrases splits pipe and newline delimited bio phrases', () => {
  assert.deepEqual(parseBioPhrases('visuals | nocturnal mixes\ncode'), [
    'visuals',
    'nocturnal mixes',
    'code',
  ]);
  assert.deepEqual(parseBioPhrases('single line bio'), ['single line bio']);
  assert.deepEqual(parseBioPhrases(''), []);
});

test('getNextPlaylistIndex handles cycle and shuffle without repeating current track', () => {
  assert.equal(getNextPlaylistIndex(3, 0, 1, 'cycle'), 1);
  assert.equal(getNextPlaylistIndex(3, 2, 1, 'cycle'), 0);
  assert.equal(getNextPlaylistIndex(3, 0, -1, 'cycle'), 2);
  assert.equal(getNextPlaylistIndex(3, 1, 1, 'shuffle', 0), 2);
  assert.equal(getNextPlaylistIndex(3, 1, 1, 'shuffle', 0.99), 0);
  assert.equal(getNextPlaylistIndex(1, 0, 1, 'shuffle', 0.5), 0);
});

test('calculatePollPercentages computes integer percentages accurately', () => {
  const res = calculatePollPercentages([
    { id: 'a', text: 'Synth', votes: 3 },
    { id: 'b', text: 'Ambient', votes: 1 },
  ]);
  assert.equal(res.total, 4);
  assert.equal(res.percentages.a, 75);
  assert.equal(res.percentages.b, 25);

  const empty = calculatePollPercentages([{ id: 'a', text: 'Synth', votes: 0 }]);
  assert.equal(empty.total, 0);
  assert.equal(empty.percentages.a, 0);
});

test('sanitizeLinkUrl blocks dangerous schemes and upgrades bare domains', () => {
  assert.equal(sanitizeLinkUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeLinkUrl('data:text/html,<script>'), null);
  assert.equal(sanitizeLinkUrl('vbscript:msgbox'), null);
  assert.equal(sanitizeLinkUrl('github.com/kuro'), 'https://github.com/kuro');
  assert.equal(sanitizeLinkUrl('me@kuro.sh', 'email'), 'mailto:me@kuro.sh');
  assert.equal(sanitizeLinkUrl('kuro#0001', 'discord'), 'kuro#0001');
});

test('isCopyOnlySocial identifies Discord handles vs invite URLs', () => {
  assert.equal(isCopyOnlySocial('discord', 'kuro.sh'), true);
  assert.equal(isCopyOnlySocial('discord', 'https://discord.gg/abc'), false);
  assert.equal(isCopyOnlySocial('github', 'https://github.com/kuro'), false);
});

test('sanitizeMediaUrl allows local uploads, assets, https, blob, and audio/image data URLs', () => {
  assert.equal(sanitizeMediaUrl('/uploads/song-123.mp3'), '/uploads/song-123.mp3');
  assert.equal(sanitizeMediaUrl('data:audio/mpeg;base64,BBB'), 'data:audio/mpeg;base64,BBB');
  assert.equal(sanitizeMediaUrl('data:text/html;base64,AAA'), '');
  assert.equal(sanitizeMediaUrl('javascript:void(0)'), '');
});

test('resolveSafeUploadExt and confineUploadPath enforce strict MIME allowlist and directory confinement', () => {
  assert.equal(resolveSafeUploadExt('audio/mpeg', 'audio'), '.mp3');
  assert.equal(resolveSafeUploadExt('audio/wav; codecs=1', 'audio'), '.wav');
  assert.equal(resolveSafeUploadExt('text/html', 'audio'), null);
  assert.equal(resolveSafeUploadExt('image/svg+xml', 'image'), null);
  assert.equal(resolveSafeUploadExt('image/webp', 'image'), '.webp');

  assert.ok(confineUploadPath('/tmp/uploads', 'abc.mp3'));
  assert.equal(confineUploadPath('/tmp/uploads', '../etc/passwd'), null);
  assert.equal(confineUploadPath('/tmp/uploads', 'sub/file.mp3'), null);
});

test('hexToRgba converts hex colors cleanly', () => {
  assert.equal(hexToRgba('#0c0c0f', 0.5), 'rgba(12, 12, 15, 0.5)');
  assert.equal(hexToRgba('#ff0000', 1), 'rgba(255, 0, 0, 1)');
});

test('reorderItems moves elements immutably', () => {
  const original = ['a', 'b', 'c'];
  assert.deepEqual(reorderItems(original, 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(original, ['a', 'b', 'c']);
});

test('mergeProfile preserves colors, playlist, cycleMode, copyTags, poll, reactions, and 0% transparent cardOpacity', () => {
  const merged = mergeProfile(
    {
      effects: {
        ...DEFAULT_PROFILE.effects,
        weather: 'frost',
        cardOpacity: 0,
        cardSpotlight: true,
        titleColor: '#38BDF8',
        cardColor: '#09111F',
      },
      music: {
        ...DEFAULT_PROFILE.music,
        cycleMode: 'shuffle',
        playlist: [
          { id: 't1', title: 'My Song', artist: 'Me', url: '/uploads/test.mp3' },
        ],
      },
      reactionsEnabled: true,
      poll: {
        enabled: true,
        question: 'Next vibe?',
        options: [
          { id: 'o1', text: 'Ambient', votes: 2 },
          { id: 'o2', text: 'Phonk', votes: 5 },
        ],
      },
      copyTags: [{ id: 'c1', label: 'CashApp', value: '$demo' }],
    },
    DEFAULT_PROFILE,
  );
  assert.equal(merged.effects.weather, 'frost');
  assert.equal(merged.effects.cardOpacity, 0);
  assert.equal(merged.effects.cardSpotlight, true);
  assert.equal(merged.effects.titleColor, '#38bdf8');
  assert.equal(merged.effects.cardColor, '#09111f');
  assert.equal(merged.music.cycleMode, 'shuffle');
  assert.equal(merged.music.playlist.length, 1);
  assert.equal(merged.reactionsEnabled, true);
  assert.equal(merged.poll.options.length, 2);
  assert.equal(merged.copyTags.length, 1);
  assert.equal(sanitizeHexColor('bad', '#e4e4e7'), '#e4e4e7');
  assert.equal(clamp(10, 0, 5), 5);
});
