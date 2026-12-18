(function (root) {
  'use strict';
  var providers = [
    { id: 'vidgold', name: 'VidGold', badge: 'G', origin: 'https://player.vidgold.net', sandbox: true },
    { id: 'vidmario', name: 'VidMario', badge: 'M', origin: 'https://player.vidmario.net', sandbox: true },
    { id: 'cinelite', name: 'CineLite', badge: 'C', origin: 'https://embed.cinelite.st', sandbox: false },
    { id: 'embedbandit', name: 'EmbedBandit', badge: 'E', origin: 'https://embedbandit.com', sandbox: false },
    { id: 'vidrift', name: 'VidRift', badge: 'R', origin: 'https://embed.vidrift.net', sandbox: false },
    { id: 'vidcine', name: 'VidCine', badge: 'C', origin: 'https://player.vidcine.net', sandbox: false },
    { id: 'vidbolt', name: 'VidBolt', badge: 'B', origin: 'https://vidbolt.xyz', sandbox: false },
    { id: 'vidora', name: 'Vidora', badge: 'O', origin: 'https://vidora.ac', sandbox: false },
    { id: 'vidlink', name: 'VidLink', badge: 'L', origin: 'https://vidlink.pro', sandbox: false },
    { id: 'vidy', name: 'Vidy', badge: 'V', origin: 'https://vidy.st', sandbox: false }
  ];
  function positive(value) { return /^\d+$/.test(String(value)) && Number(value) > 0; }
  function embed(providerId, item, season, episode) {
    var provider = providers.filter(function (entry) { return entry.id === providerId; })[0];
    if (!provider || !positive(item.id) || ['movie', 'tv'].indexOf(item.type) < 0) throw new Error('Invalid title or provider.');
    var url;
    if (provider.id === 'embedbandit') {
      url = provider.origin + '/embed/' + item.type + '?tmdb=' + item.id;
      if (item.type === 'tv') {
        if (!positive(season) || !positive(episode)) throw new Error('Choose a season and episode.');
        url += '&season=' + season + '&episode=' + episode;
      }
      return url;
    }
    var direct = ['vidy', 'cinelite', 'vidbolt', 'vidora', 'vidlink'].indexOf(provider.id) >= 0;
    url = provider.origin + (direct ? '/' : '/embed/') + item.type + '/' + item.id;
    if (item.type === 'tv') {
      if (!positive(season) || !positive(episode)) throw new Error('Choose a season and episode.');
      url += '/' + season + '/' + episode;
    }
    if (provider.id === 'vidy') url += '?color=E50914&autoplay=true';
    return url;
  }
  function credential(value) {
    var token = String(value || '').replace(/^\s+|\s+$/g, '').replace(/^Bearer\s+/i, '');
    if (/^[a-f0-9]{32}$/i.test(token)) return { kind: 'key', value: token };
    if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return { kind: 'bearer', value: token };
    throw new Error('Paste the complete API Read Access Token or 32-character API key.');
  }
  function normalize(item, type) {
    return {
      id: Number(item.id), type: type || item.media_type || (item.title ? 'movie' : 'tv'),
      title: item.title || item.name || 'Untitled', overview: item.overview || '',
      year: (item.release_date || item.first_air_date || '').slice(0, 4),
      rating: Number(item.vote_average || 0), poster: item.poster_path || '', backdrop: item.backdrop_path || ''
    };
  }
  function trustedEvent(event, frame, origin) {
    if (!frame || event.source !== frame.contentWindow || event.origin !== origin) return null;
    var message = event.data;
    if (typeof message === 'string') { try { message = JSON.parse(message); } catch (ignore) { return null; } }
    if (message && message.type === 'PLAYER_EVENT' && message.data && typeof message.data === 'object') return message.data;
    return message && typeof message.event === 'string' ? message : null;
  }
  var core = { providers: providers, embed: embed, credential: credential, normalize: normalize, trustedEvent: trustedEvent };
  root.LarpCore = core;
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
}(typeof window !== 'undefined' ? window : this));
