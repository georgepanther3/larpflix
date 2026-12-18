import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../app/core.js';

test('all provider movie and episode URLs preserve TMDB identity', () => {
  const expected = {
    vidgold: ['https://player.vidgold.net/embed/movie/155', 'https://player.vidgold.net/embed/tv/1396/2/7'],
    vidmario: ['https://player.vidmario.net/embed/movie/155', 'https://player.vidmario.net/embed/tv/1396/2/7'],
    vidy: ['https://vidy.st/movie/155?color=E50914&autoplay=true', 'https://vidy.st/tv/1396/2/7?color=E50914&autoplay=true'],
    cinelite: ['https://embed.cinelite.st/movie/155', 'https://embed.cinelite.st/tv/1396/2/7'],
    embedbandit: ['https://embedbandit.com/embed/movie?tmdb=155', 'https://embedbandit.com/embed/tv?tmdb=1396&season=2&episode=7'],
    vidrift: ['https://embed.vidrift.net/embed/movie/155', 'https://embed.vidrift.net/embed/tv/1396/2/7'],
    vidcine: ['https://player.vidcine.net/embed/movie/155', 'https://player.vidcine.net/embed/tv/1396/2/7'],
    vidbolt: ['https://vidbolt.xyz/movie/155', 'https://vidbolt.xyz/tv/1396/2/7'],
    vidora: ['https://vidora.ac/movie/155', 'https://vidora.ac/tv/1396/2/7'],
    vidlink: ['https://vidlink.pro/movie/155', 'https://vidlink.pro/tv/1396/2/7']
  };
  for (const provider of core.providers) {
    assert.deepEqual([core.embed(provider.id, { id: 155, type: 'movie' }), core.embed(provider.id, { id: 1396, type: 'tv' }, 2, 7)], expected[provider.id]);
    assert.throws(() => core.embed(provider.id, { id: 1396, type: 'tv' }, 0, 7));
  }
  assert.equal(core.providers.length, 10);
  assert.throws(() => core.embed('vidgold', { id: '../bad', type: 'movie' }));
  assert.throws(() => core.embed('unknown', { id: 1, type: 'movie' }));
  assert.throws(() => core.embed('vidgold', { id: 1, type: 'tv' }, 0, 1));
});
test('credential input rejects partial tokens and accepts either TMDB auth format', () => {
  assert.equal(core.credential('a'.repeat(32)).kind, 'key');
  assert.equal(core.credential(' Bearer aaa.bbb.ccc ').value, 'aaa.bbb.ccc');
  assert.throws(() => core.credential('aaa.bbb'));
  assert.throws(() => core.credential(''));
});
test('player messages require the active frame and exact provider origin', () => {
  const source = {}; const frame = { contentWindow: source }; const origin = 'https://player.vidmario.net';
  const event = { source, origin, data: { type: 'PLAYER_EVENT', data: { event: 'play' } } };
  assert.equal(core.trustedEvent(event, frame, origin).event, 'play');
  assert.equal(core.trustedEvent({ ...event, source: {} }, frame, origin), null);
  assert.equal(core.trustedEvent({ ...event, origin: origin + '.example' }, frame, origin), null);
  assert.equal(core.trustedEvent({ ...event, data: '{invalid' }, frame, origin), null);
  const vidyOrigin = 'https://vidy.st';
  const vidyEvent = { source, origin: vidyOrigin, data: JSON.stringify({ event: 'timeupdate', currentTime: 4 }) };
  assert.equal(core.trustedEvent(vidyEvent, frame, vidyOrigin).event, 'timeupdate');
  assert.equal(core.trustedEvent({ ...vidyEvent, source: {} }, frame, vidyOrigin), null);
  assert.equal(core.trustedEvent({ ...vidyEvent, origin: vidyOrigin + '.example' }, frame, vidyOrigin), null);
});
