(function () {
  'use strict';
  var C = window.LarpCore;
  var starter = window.LarpCatalog;
  var main = document.getElementById('main');
  var modalRoot = document.getElementById('modal-root');
  var player = document.getElementById('player');
  var state = { page: 'home', generation: 0, dialogGeneration: 0, credential: null, modal: null, modalReturn: null, selected: null, season: 1, episode: 1, frame: null, provider: null, timeout: null, search: '', live: false, myList: [], history: [], playbackStarted: false, playbackPosition: 0, playbackDuration: 0 };
  var cache = {};
  var catalogSnapshot = null;
  var requestCount = 0;
  var searchTimer;
  var toastTimer;
  var imageTimer;
  var backdropTimer;
  function validItem(item) {
    return item && (item.type === 'movie' || item.type === 'tv') && /^\d+$/.test(String(item.id)) && item.title;
  }
  function readItems(key, limit) {
    try {
      var value = JSON.parse(read(key) || '[]');
      return Array.isArray(value) ? value.filter(validItem).slice(0, limit) : [];
    } catch (ignore) { return []; }
  }
  function readHistory() {
    try {
      var value = JSON.parse(read('history') || '[]');
      if (!Array.isArray(value)) return [];
      return value.map(function (entry) {
        if (validItem(entry)) return { item: entry, provider: '', season: 1, episode: 1, position: 0, duration: 0, updatedAt: 0 };
        if (!entry || !validItem(entry.item)) return null;
        return { item: entry.item, provider: String(entry.provider || ''), season: Number(entry.season) || 1, episode: Number(entry.episode) || 1, position: Number(entry.position) || 0, duration: Number(entry.duration) || 0, updatedAt: Number(entry.updatedAt) || 0 };
      }).filter(Boolean).slice(0, 20);
    } catch (ignore) { return []; }
  }
  state.myList = readItems('mylist', 60);
  state.history = readHistory();
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function add(parent, child) { parent.appendChild(child); return child; }
  function button(text, className, action) {
    var node = el('button', className || 'button', text);
    node.type = 'button';
    if (action) node.addEventListener('click', action);
    return node;
  }
  function read(key) { try { return localStorage.getItem('larpflix.' + key); } catch (ignore) { return null; } }
  function save(key, value) {
    try { if (value === null) localStorage.removeItem('larpflix.' + key); else localStorage.setItem('larpflix.' + key, value); return true; }
    catch (ignore) { return false; }
  }
  try { if (read('credential')) state.credential = C.credential(read('credential')); } catch (ignore) { save('credential', null); }
  try {
    var savedCatalog = JSON.parse(read('catalog'));
    if (state.credential && savedCatalog && Date.now() - savedCatalog.time < 21600000 && Array.isArray(savedCatalog.movies) && Array.isArray(savedCatalog.series) && savedCatalog.movies.length && savedCatalog.series.length) {
      catalogSnapshot = { movies: savedCatalog.movies.slice(0, 40), series: savedCatalog.series.slice(0, 40) };
    }
  } catch (ignore) { save('catalog', null); }
  function toast(message) {
    var node = document.getElementById('toast');
    node.textContent = message; node.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { node.hidden = true; }, 4200);
  }
  function api(path, callback, credential, fresh) {
    var auth = credential || state.credential;
    if (!auth) { callback(new Error('Connect TMDB in Settings to load this information.')); return; }
    if (!fresh && cache[path]) { callback(null, cache[path]); return; }
    var xhr = new XMLHttpRequest();
    var separator = path.indexOf('?') < 0 ? '?' : '&';
    var url = 'https://api.themoviedb.org/3' + path + separator + 'language=en-US';
    if (auth.kind === 'key') url += '&api_key=' + encodeURIComponent(auth.value);
    xhr.open('GET', url, true);
    if (auth.kind === 'bearer') xhr.setRequestHeader('Authorization', 'Bearer ' + auth.value);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.timeout = 12000;
    xhr.onload = function () {
      if (xhr.status < 200 || xhr.status >= 300) {
        callback(new Error(xhr.status === 401 ? 'TMDB rejected this credential. Check that you copied the complete value.' : xhr.status === 429 ? 'TMDB is busy. Try again shortly.' : 'TMDB could not load this request. Try again.')); return;
      }
      var data;
      try { data = JSON.parse(xhr.responseText); }
      catch (ignore) { callback(new Error('TMDB returned an unreadable response.')); return; }
      if (!fresh) {
        if (++requestCount > 35) { cache = {}; requestCount = 0; }
        cache[path] = data;
      }
      callback(null, data);
    };
    xhr.onerror = function () { callback(new Error('Cannot reach TMDB. Check the TV internet connection.')); };
    xhr.ontimeout = function () { callback(new Error('TMDB took too long to respond. Please try again.')); };
    xhr.send();
    return xhr;
  }
  function imageURL(item, kind) {
    if (!item[kind]) return '';
    var known = starter.filter(function (entry) { return entry.id === item.id && entry.type === item.type && entry[kind] === item[kind]; })[0];
    if (known && (kind === 'poster' || item.id === 693134)) return 'assets/' + item.type + '-' + item.id + '-' + kind + '.jpg';
    return 'https://image.tmdb.org/t/p/' + (kind === 'poster' ? 'w342' : 'w1280') + item[kind];
  }
  function picture(item, className, kind, lazy) {
    var img = el('img', className);
    img.alt = kind === 'poster' ? item.title : '';
    img.width = kind === 'poster' ? 342 : 1280;
    img.height = kind === 'poster' ? 513 : 720;
    var known = starter.filter(function (entry) { return entry.id === item.id && entry.type === item.type && entry[kind] === item[kind]; })[0];
    var local = !!(known && (kind === 'poster' || item.id === 693134));
    var eager = !lazy || local;
    img.loading = eager ? 'eager' : 'lazy';
    img.decoding = 'async';
    var src = imageURL(item, kind);
    img.onload = function () {
      var fallback = img.parentNode && img.parentNode.querySelector('.poster-fallback');
      if (fallback) fallback.hidden = true;
    };
    img.onerror = function () {
      img.style.display = 'none';
      var fallback = img.parentNode && img.parentNode.querySelector('.poster-fallback');
      if (fallback) fallback.hidden = false;
    };
    if (src) { if (eager) img.src = src; else img.setAttribute('data-src', src); }
    else img.style.display = 'none';
    return img;
  }
  function loadImages() {
    var images = document.querySelectorAll('img[data-src]');
    for (var i = 0; i < images.length; i++) {
      var box = images[i].getBoundingClientRect();
      if (box.top < window.innerHeight + 250 && box.bottom > -250 && box.left < window.innerWidth + 220 && box.right > -220) {
        images[i].src = images[i].getAttribute('data-src'); images[i].removeAttribute('data-src');
      }
    }
  }
  document.addEventListener('scroll', function () { clearTimeout(imageTimer); imageTimer = setTimeout(loadImages, 60); }, true);
  function metadata(item) {
    var node = el('div', 'meta');
    if (item.rating) add(node, el('span', 'rating', '\u2605 ' + Number(item.rating).toFixed(1)));
    if (item.year) add(node, el('span', '', item.year));
    add(node, el('span', '', item.type === 'tv' ? 'Series' : 'Movie'));
    if (item.runtime) add(node, el('span', '', item.runtime));
    if (item.genre) add(node, el('span', '', item.genre));
    return node;
  }
  function itemKey(item) { return item.type + ':' + item.id; }
  function historyItem(record) {
    var item = record.item || record;
    var copy = {};
    Object.keys(item).forEach(function (key) { copy[key] = item[key]; });
    copy._resume = record;
    return copy;
  }
  function inMyList(item) { return state.myList.some(function (entry) { return itemKey(entry) === itemKey(item); }); }
  function saveList(item) {
    var saved = inMyList(item);
    state.myList = saved ? state.myList.filter(function (entry) { return itemKey(entry) !== itemKey(item); }) : [item].concat(state.myList).slice(0, 60);
    save('mylist', JSON.stringify(state.myList));
    toast(saved ? 'Removed from My List.' : 'Added to My List.');
  }
  function remember(item, provider, season, episode, position, duration) {
    var clean = {};
    Object.keys(item).forEach(function (key) { if (key !== '_resume') clean[key] = item[key]; });
    var record = { item: clean, provider: provider ? provider.id || provider : '', season: Number(season) || 1, episode: Number(episode) || 1, position: Number(position) || 0, duration: Number(duration) || 0, updatedAt: Date.now() };
    state.history = [record].concat(state.history.filter(function (entry) { return itemKey(entry.item || entry) !== itemKey(clean); })).slice(0, 20);
    save('history', JSON.stringify(state.history));
  }
  function listButton(item) {
    var control = button('', 'button list-toggle', function () {
      saveList(item);
      control.textContent = inMyList(item) ? '\u2713' : '+';
      control.setAttribute('aria-label', inMyList(item) ? 'Remove from My List' : 'Add to My List');
      if (state.page === 'mylist' && !inMyList(item)) {
        navigate('mylist');
        focusFirst(main);
      }
    });
    control.textContent = inMyList(item) ? '\u2713' : '+';
    control.setAttribute('aria-label', inMyList(item) ? 'Remove from My List' : 'Add to My List');
    control.setAttribute('data-item-key', itemKey(item));
    return control;
  }
  function card(item) {
    var node = button('', 'card', function () {
      if (item._resume && item._resume.provider && C.providers.some(function (entry) { return entry.id === item._resume.provider; })) {
        state.selected = item;
        state.season = item._resume.season;
        state.episode = item._resume.episode;
        startPlayer(C.providers.filter(function (entry) { return entry.id === item._resume.provider; })[0]);
      } else details(item);
    });
    node.setAttribute('aria-label', item.title + (item.year ? ', ' + item.year : '') + ', ' + (item.type === 'tv' ? 'series' : 'movie'));
    var wrap = add(node, el('div', 'poster-wrap'));
    var fallback = add(wrap, el('span', 'poster-fallback', item.title));
    fallback.hidden = !!item.poster;
    add(wrap, picture(item, '', 'poster', true));
    add(node, el('span', 'card-title', item.title));
    add(node, el('span', 'card-year', item._resume && item.type === 'tv' ? 'S' + item._resume.season + ' E' + item._resume.episode + '  \u00b7  Continue' : item.year + '  \u00b7  ' + (item.type === 'tv' ? 'Series' : 'Movie')));
    return node;
  }
  function preferredProvider() {
    return C.providers[0];
  }
  function shelf(parent, title, items) {
    if (!items.length) return;
    var section = add(parent, el('section', 'shelf'));
    var heading = add(section, el('div', 'section-heading'));
    add(heading, el('h2', '', title));
    var rail = add(section, el('div', 'rail'));
    rail.setAttribute('aria-label', title);
    items.slice(0, 16).forEach(function (item) { add(rail, card(item)); });
  }
  function hero(item) {
    var section = el('section', 'hero');
    add(section, picture(item, 'hero-art', 'backdrop', false));
    var copy = add(section, el('div', 'hero-copy'));
    var title = add(copy, el('h1', 'hero-title-text', item.title)); title.title = item.title;
    var logo = add(copy, el('img', 'hero-title-art')); logo.alt = item.title; logo.hidden = true;
    loadTitleArt(item, logo, title, state.generation);
    add(copy, metadata(item));
    add(copy, el('p', 'synopsis', item.overview));
    var actions = add(copy, el('div', 'actions'));
    var play = add(actions, button('', 'button light', function () { if (item.type === 'tv') details(item); else { state.selected = item; providerPicker(); } }));
    add(play, el('span', 'symbol', '\u25b6')); add(play, el('span', '', 'Play ' + (item.type === 'tv' ? 'series' : 'movie')));
    var info = add(actions, button('', 'button', function () { details(item); }));
    add(info, el('span', 'symbol', '\u24d8')); add(info, el('span', '', 'View details'));
    add(actions, listButton(item));
    return section;
  }
  function loadTitleArt(item, logo, fallback, generation) {
    var local = '';
    function use(src) {
      if (!src || generation !== state.generation) return;
      logo.onload = function () { if (generation !== state.generation) return; logo.hidden = false; fallback.className += ' fallback-hidden'; };
      logo.onerror = function () { logo.hidden = true; };
      logo.src = src;
    }
    if (local) { use(local); return; }
    if (!state.credential) return;
    api('/' + item.type + '/' + item.id + '/images?include_image_language=en-US,en,null', function (error, data) {
      if (error || generation !== state.generation) return;
      var logos = (data.logos || []).filter(function (entry) { return entry.file_path; }).sort(function (a, b) {
        var language = function (entry) { return entry.iso_639_1 === 'en' ? 3 : entry.iso_639_1 === null ? 1 : 0; };
        return language(b) - language(a) || (b.vote_average || 0) - (a.vote_average || 0);
      });
      if (logos[0]) use('https://image.tmdb.org/t/p/w500' + logos[0].file_path);
    });
  }
  function setActive(page) {
    var links = document.querySelectorAll('[data-page]');
    for (var i = 0; i < links.length; i++) {
      var active = links[i].getAttribute('data-page') === page;
      links[i].className = (links[i].getAttribute('data-page') === 'search' ? 'nav-search' : 'nav-item') + (active ? ' active' : '');
      if (active) links[i].setAttribute('aria-current', 'page'); else links[i].removeAttribute('aria-current');
    }
  }
  function catalogNote(parent, live, failed) {
    if (live && !failed) return;
    var note = add(parent, el('div', 'connection-note'));
    add(note, el('span', '', failed ? 'TMDB is unavailable. Showing ' + (live ? 'your saved catalog. ' : 'the starter library. ') : 'Starter library. '));
    add(note, button(failed ? 'Try TMDB again' : 'Connect TMDB in Settings', '', function () { if (failed) navigate(state.page); else settings(); }));
  }
  function renderCatalog(movies, series, live, failed) {
    main.textContent = ''; state.live = live;
    if (state.page === 'home') {
      add(main, hero(movies[0] || starter[0]));
      var shelves = add(main, el('div', 'shelves'));
      if (state.history.length) shelf(shelves, 'Continue watching', state.history.map(historyItem));
      if (state.myList.length) shelf(shelves, 'My List', state.myList);
      shelf(shelves, live ? 'Popular movies' : 'Movie night', movies);
      shelf(shelves, live ? 'Popular series' : 'One more episode', series);
      catalogNote(shelves, live, failed);
    } else {
      var page = add(main, el('div', 'page'));
      add(page, el('h1', '', state.page === 'movies' ? 'Movies' : 'Series'));
      var grid = add(page, el('div', 'grid'));
      (state.page === 'movies' ? movies : series).slice(0, 40).forEach(function (item) { add(grid, card(item)); });
      catalogNote(page, live, failed);
    }
    loadImages();
  }
  function validResults(data, type) {
    return (data.results || []).filter(function (item) { return item.id && item.adult !== true && (type || item.media_type === 'movie' || item.media_type === 'tv'); }).map(function (item) { return C.normalize(item, type); });
  }
  function navigate(page) {
    if (['home', 'search', 'movies', 'series', 'mylist', 'tv'].indexOf(page) < 0) page = 'home';
    state.page = page; state.generation++;
    clearTimeout(searchTimer); setActive(page); main.textContent = ''; window.scrollTo(0, 0);
    if (page === 'search') { searchPage(); return; }
    if (page === 'mylist') {
      var listPage = add(main, el('div', 'page'));
      add(listPage, el('h1', '', 'My List'));
      if (!state.myList.length) {
        var listEmpty = add(listPage, el('div', 'empty'));
        add(listEmpty, el('p', 'eyebrow', 'Your picks'));
        add(listEmpty, el('h1', '', 'Nothing saved yet'));
        add(listEmpty, el('p', '', 'Use the plus button on a title to keep it here.'));
      } else {
        var listGrid = add(listPage, el('div', 'grid'));
        state.myList.forEach(function (item) { add(listGrid, card(item)); });
      }
      loadImages();
      return;
    }
    if (page === 'tv') {
      var tv = add(main, el('div', 'page'));
      var empty = add(tv, el('div', 'empty'));
      add(empty, el('div', 'broadcast', '\u25c9'));
      add(empty, el('p', 'eyebrow', 'Live TV'));
      add(empty, el('h1', '', 'Coming soon'));
      add(empty, el('p', '', 'A place for your live channels. More to come.'));
      add(empty, button('Browse movies', 'button primary', function () { navigate('movies'); focusFirst(main); }));
      return;
    }
    var movies = starter.filter(function (item) { return item.type === 'movie'; });
    var series = starter.filter(function (item) { return item.type === 'tv'; });
    if (catalogSnapshot) { movies = catalogSnapshot.movies; series = catalogSnapshot.series; }
    renderCatalog(movies, series, !!catalogSnapshot);
    if (!state.credential) return;
    var generation = state.generation;
    var pending = 2; var failed = false;
    function finish() {
      if (--pending || state.generation !== generation) return;
      if (!failed) {
        catalogSnapshot = { movies: movies, series: series };
        save('catalog', JSON.stringify({ movies: movies, series: series, time: Date.now() }));
      }
      // Wait while a viewer is interacting with a card or dialog to avoid replacing their focus.
      if (main.contains(document.activeElement) || state.modal || state.frame) {
        toast('TMDB is ready. Reopen this tab to see the updated catalog.'); return;
      }
      renderCatalog(movies, series, !failed || !!catalogSnapshot, failed);
    }
    api('/movie/popular', function (error, data) { if (!error) { var list = validResults(data, 'movie'); if (list.length) movies = list; else failed = true; } else failed = true; finish(); });
    api('/tv/popular', function (error, data) { if (!error) { var list = validResults(data, 'tv'); if (list.length) series = list; else failed = true; } else failed = true; finish(); });
  }
  function searchPage() {
    var page = add(main, el('div', 'page'));
    add(page, el('h1', '', 'Find your next watch'));
    var form = add(page, el('form', 'search-form'));
    var input = add(form, el('input', 'field'));
    input.type = 'search'; input.placeholder = 'Search movies and series'; input.setAttribute('aria-label', 'Search movies and series'); input.autocomplete = 'off'; input.value = state.search;
    add(form, button('Search titles', 'button primary', run));
    var status = add(page, el('p', 'hint search-status')); status.setAttribute('role', 'status');
    var results = add(page, el('div', 'grid'));
    var searchVersion = 0;
    function show(items, message) {
      results.textContent = ''; items.slice(0, 40).forEach(function (item) { add(results, card(item)); });
      status.textContent = message; loadImages();
    }
    function run(event) {
      if (event) event.preventDefault();
      clearTimeout(searchTimer);
      state.search = input.value.replace(/^\s+|\s+$/g, '').slice(0, 150);
      var query = state.search; var version = ++searchVersion; var generation = state.generation;
      if (!query) { show([], state.credential ? 'Search the TMDB movie and series catalog.' : 'Search the starter library or connect TMDB in Settings for more titles.'); return; }
      if (!state.credential) {
        var found = starter.filter(function (item) { return item.title.toLowerCase().indexOf(query.toLowerCase()) >= 0; });
        show(found, found.length ? found.length + ' titles in the starter library.' : 'No matches in the starter library. Connect TMDB in Settings to search more titles.'); return;
      }
      status.textContent = 'Searching\u2026';
      api('/search/multi?include_adult=false&query=' + encodeURIComponent(query), function (error, data) {
        if (generation !== state.generation || version !== searchVersion) return;
        if (error) { show([], error.message); return; }
        var list = validResults(data);
        show(list, list.length ? list.length + ' titles found.' : 'No titles found. Try another name.');
      });
    }
    form.addEventListener('submit', run);
    input.addEventListener('input', function () { searchVersion++; clearTimeout(searchTimer); searchTimer = setTimeout(run, 400); });
    run();
    input.focus();
  }
  function focusable(root) {
    return Array.prototype.filter.call(root.querySelectorAll('button,input,select,a[href],iframe'), function (node) { return !node.disabled && node.getClientRects().length && !node.hidden; });
  }
  function focusFirst(root) { var nodes = focusable(root); if (nodes[0]) nodes[0].focus(); }
  function openDialog(title, kind, preserveReturn) {
    state.dialogGeneration++;
    if (!preserveReturn || !state.modalReturn) state.modalReturn = document.activeElement;
    modalRoot.textContent = ''; state.modal = kind; document.body.classList.add('modal-open');
    var backdrop = add(modalRoot, el('div', 'dialog-backdrop'));
    var dialog = add(backdrop, el('section', 'dialog'));
    dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'dialog-title');
    add(dialog, button('\u00d7', 'close', closeDialog)).setAttribute('aria-label', 'Close dialog');
    var heading = add(dialog, el('h2', '', title)); heading.id = 'dialog-title';
    backdrop.addEventListener('click', function (event) { if (event.target === backdrop) closeDialog(); });
    return dialog;
  }
  function closeDialog() {
    state.dialogGeneration++; state.modal = null; modalRoot.textContent = ''; document.body.classList.remove('modal-open');
    var previous = state.modalReturn; state.modalReturn = null;
    if (previous && document.documentElement.contains(previous)) previous.focus();
    else focusFirst(document.getElementById('nav'));
  }
  function details(item) {
    state.selected = item; state.season = 1; state.episode = 1;
    var dialog = openDialog(item.title, 'details');
    var generation = state.dialogGeneration;
    var layout = add(dialog, el('div', 'detail-layout'));
    add(layout, picture(item, 'detail-poster', 'poster', false));
    var copy = add(layout, el('div', 'detail-copy'));
    var meta = add(copy, metadata(item));
    var description = add(copy, el('p', 'description', item.overview || 'Choose a provider to start watching.'));
    var seasonSelect; var episodeSelect; var episodeNote; var episodeVersion = 0;
    if (item.type === 'tv') {
      var fields = add(copy, el('div', 'episode-fields'));
      var seasonLabel = add(fields, el('label', '', 'Season'));
      var episodeLabel = add(fields, el('label', '', 'Episode'));
      // Without TMDB, numeric inputs let the owner choose an episode without invented episode counts.
      seasonSelect = add(seasonLabel, el(state.credential ? 'select' : 'input', 'field'));
      episodeSelect = add(episodeLabel, el(state.credential ? 'select' : 'input', 'field'));
      seasonSelect.id = 'season'; episodeSelect.id = 'episode';
      episodeNote = add(copy, el('p', 'hint'));
      if (!state.credential) {
        [seasonSelect, episodeSelect].forEach(function (input) { input.type = 'number'; input.min = '1'; input.max = '9999'; input.step = '1'; input.value = '1'; });
        seasonSelect.setAttribute('aria-label', 'Season number'); episodeSelect.setAttribute('aria-label', 'Episode number');
        episodeNote.textContent = 'Enter season and episode numbers. Connect TMDB for episode names.';
      } else {
        seasonSelect.disabled = true; episodeSelect.disabled = true; episodeNote.textContent = 'Loading seasons\u2026';
      }
    }
    var errorNode = add(copy, el('p', 'error')); errorNode.setAttribute('role', 'alert');
    var play = add(copy, button(item.type === 'tv' ? 'Play episode' : 'Choose provider & play movie', 'button primary', function () {
      if (item.type === 'tv') {
        state.season = Number(seasonSelect.value); state.episode = Number(episodeSelect.value);
        if (!/^\d+$/.test(seasonSelect.value) || !/^\d+$/.test(episodeSelect.value) || state.season < 1 || state.episode < 1 || state.season > 9999 || state.episode > 9999) { errorNode.textContent = 'Choose valid season and episode numbers.'; return; }
      }
      if (item.type === 'tv') startPlayer(preferredProvider()); else providerPicker(true);
    }));
    add(copy, listButton(item));
    if (state.credential && item.type === 'tv') play.disabled = true;
    function option(parent, value, name) { var node = add(parent, el('option', '', name)); node.value = String(value); }
    function manualEpisodes(message) {
      [seasonSelect, episodeSelect].forEach(function (select) {
        var input = el('input', 'field'); input.type = 'number'; input.min = '1'; input.max = '9999'; input.value = '1'; input.id = select.id;
        select.parentNode.replaceChild(input, select);
        if (select === seasonSelect) seasonSelect = input; else episodeSelect = input;
      });
      play.disabled = false; episodeNote.textContent = message + ' Enter the season and episode numbers to continue.';
    }
    function loadSeason() {
      var version = ++episodeVersion;
      episodeSelect.textContent = ''; episodeSelect.disabled = true; play.disabled = true;
      episodeNote.textContent = 'Loading episodes\u2026';
      api('/tv/' + item.id + '/season/' + Number(seasonSelect.value), function (error, data) {
        if (state.dialogGeneration !== generation || episodeVersion !== version) return;
        if (error) { manualEpisodes(error.message); return; }
        (data.episodes || []).filter(function (entry) { return entry.episode_number > 0; }).forEach(function (entry) { option(episodeSelect, entry.episode_number, entry.episode_number + '. ' + entry.name); });
        episodeSelect.disabled = !episodeSelect.options.length; play.disabled = episodeSelect.disabled;
        episodeNote.textContent = episodeSelect.options.length ? '' : 'No episodes listed for this season yet.';
      });
    }
    if (state.credential) api('/' + item.type + '/' + item.id, function (error, data) {
      if (state.dialogGeneration !== generation) return;
      if (error) { if (item.type === 'tv') manualEpisodes(error.message); return; }
      if (data.overview) description.textContent = data.overview;
      if (data.runtime) { item.runtime = Math.floor(data.runtime / 60) + 'h ' + data.runtime % 60 + 'm'; meta.textContent = ''; var updated = metadata(item); while (updated.firstChild) meta.appendChild(updated.firstChild); }
      if (item.type === 'tv') {
        (data.seasons || []).filter(function (entry) { return entry.season_number > 0; }).forEach(function (entry) { option(seasonSelect, entry.season_number, entry.name || 'Season ' + entry.season_number); });
        if (!seasonSelect.options.length) { manualEpisodes('Season information is unavailable.'); return; }
        seasonSelect.disabled = false; seasonSelect.addEventListener('change', loadSeason); loadSeason();
      }
    });
    play.focus(); if (play.disabled) dialog.querySelector('.close').focus();
  }
  function providerPicker(preserveReturn) {
    var item = state.selected;
    var dialog = openDialog('Choose your player', 'provider', preserveReturn);
    add(dialog, el('p', 'description', item.title + (item.type === 'tv' ? ' \u00b7 Season ' + state.season + ', Episode ' + state.episode : '')));
    C.providers.forEach(function (provider) {
      var choice = add(dialog, button('', 'provider', function () { startPlayer(provider); }));
      add(choice, el('span', 'provider-badge' + (provider.id === 'vidmario' ? ' mario' : ''), provider.badge));
      var label = add(choice, el('span'));
      add(label, el('strong', '', provider.name)); add(label, el('small', '', 'Open embedded player'));
      add(choice, el('span', 'arrow', '\u2192'));
    });
    add(dialog, el('p', 'hint', 'Each player loads on demand. You can switch players during playback.'));
    dialog.querySelector('.provider').focus();
  }
  function settings() {
    var dialog = openDialog('Settings', 'settings');
    var generation = state.dialogGeneration;
    var form = add(dialog, el('form', 'settings-form'));
    var label = add(form, el('label', '', 'TMDB API Read Access Token or API key')); label.htmlFor = 'tmdb-token';
    var input = add(form, el('input', 'field')); input.type = 'password'; input.id = 'tmdb-token'; input.autocomplete = 'off'; input.spellcheck = false;
    input.placeholder = state.credential ? 'Connected. Paste a new credential to replace it.' : 'Paste the complete token or API key';
    add(form, el('p', 'hint', 'Saved on this device. TMDB supplies title details and artwork. A complete Read Access Token contains three sections separated by two dots.'));
    var errorNode = add(form, el('p', 'error')); errorNode.setAttribute('role', 'alert');
    var actions = add(form, el('div', 'actions'));
    var connect = add(actions, button('Save & connect TMDB', 'button primary', connectTMDB));
    add(actions, button('Show token', 'button', function (event) { var show = input.type === 'password'; input.type = show ? 'text' : 'password'; event.currentTarget.textContent = show ? 'Hide token' : 'Show token'; }));
    var remove = add(actions, button('Remove saved credential', 'button', function () {
      state.credential = null; cache = {}; catalogSnapshot = null; requestCount = 0; save('credential', null); save('catalog', null);
      closeDialog(); navigate(state.page); toast('TMDB credential removed.');
    })); remove.disabled = !state.credential;
    function connectTMDB(event) {
      if (event) event.preventDefault();
      var auth;
      try { auth = C.credential(input.value); } catch (error) { errorNode.textContent = error.message; input.focus(); return; }
      connect.disabled = true; remove.disabled = true; errorNode.textContent = 'Checking TMDB connection\u2026';
      api('/configuration', function (error) {
        if (generation !== state.dialogGeneration) return;
        connect.disabled = false; remove.disabled = !state.credential;
        if (error) { errorNode.textContent = error.message; return; }
        state.credential = auth; cache = {}; catalogSnapshot = null; requestCount = 0; save('catalog', null);
        var persisted = save('credential', auth.value);
        closeDialog(); navigate(state.page);
        toast(persisted ? 'TMDB connected.' : 'TMDB connected for this session. Device storage is unavailable.');
      }, auth, true);
    }
    form.addEventListener('submit', connectTMDB);
    var info = add(dialog, el('div', 'settings-info hint'));
    add(info, el('p', '', 'LARPFLIX 0.1 \u00b7 Made for the big screen'));
    add(info, el('p', '', 'Remote controls use arrows and Enter. Back closes a dialog. In the player, use the top bar to return or switch providers. Red opens the player controls when the app receives the key.'));
    add(info, el('p', '', 'This product uses the TMDB API but is not endorsed or certified by TMDB.'));
    var tmdb = add(info, el('a')); tmdb.href = 'https://www.themoviedb.org'; tmdb.target = '_blank'; tmdb.rel = 'noopener noreferrer';
    var logo = add(tmdb, el('img', 'tmdb-logo')); logo.src = 'assets/tmdb.svg'; logo.alt = 'The Movie Database';
    input.focus();
  }
  function stopPlayer(restoreFocus) {
    clearTimeout(state.timeout); clearTimeout(backdropTimer);
    if (state.playbackStarted && state.selected && state.provider) remember(state.selected, state.provider, state.season, state.episode, state.playbackPosition, state.playbackDuration);
    if (document.fullscreenElement && document.exitFullscreen) { var exit = document.exitFullscreen(); if (exit && exit.catch) exit.catch(function () {}); }
    if (state.frame) state.frame.src = 'about:blank';
    player.textContent = ''; player.hidden = true; state.frame = null; state.provider = null;
    document.body.classList.remove('modal-open');
    if (restoreFocus) {
      var previous = state.modalReturn; state.modalReturn = null;
      if (previous && document.documentElement.contains(previous)) previous.focus(); else focusFirst(document.getElementById('nav'));
    }
  }
  function startPlayer(provider) {
    var url;
    try { url = C.embed(provider.id, state.selected, state.season, state.episode); } catch (error) { toast(error.message); return; }
    stopPlayer(false); modalRoot.textContent = ''; state.modal = null; state.dialogGeneration++;
    document.body.classList.add('modal-open'); player.hidden = false; state.provider = provider; state.playbackStarted = false; state.playbackPosition = 0; state.playbackDuration = 0;
    var bar = add(player, el('div', 'player-bar'));
    var back = add(bar, button('\u2190 Back', 'button', function () { stopPlayer(true); }));
    add(bar, button('Switch player', 'button', function () { stopPlayer(false); providerPicker(true); }));
    add(bar, button('Focus player', 'button', function () { if (state.frame) state.frame.focus(); }));
    add(bar, el('span', 'player-title', state.selected.title + (state.selected.type === 'tv' ? ' \u00b7 S' + state.season + ' E' + state.episode : '') + ' \u2014 ' + provider.name));
    var frame = add(player, el('iframe', 'player-frame')); state.frame = frame;
    frame.title = provider.name + ' player for ' + state.selected.title;
    frame.setAttribute('allow', 'encrypted-media; autoplay *; fullscreen *');
    frame.setAttribute('allowfullscreen', '');
    if (provider.sandbox) frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation');
    frame.src = url;
    // A frame load only confirms a document loaded. Wait for a provider playback event.
    state.timeout = setTimeout(function () {
      if (state.frame !== frame) return;
      var notice = add(player, el('div', 'player-status'));
      add(notice, el('p', '', 'Playback taking a while? This player may need a click, or you can try the other provider.'));
      add(notice, button('Continue to player', 'button primary', function () { notice.parentNode.removeChild(notice); frame.focus(); }));
      add(notice, button('Switch player', 'button', function () { stopPlayer(false); providerPicker(true); }));
      focusFirst(notice);
    }, 25000);
    back.focus();
  }
  window.addEventListener('message', function (event) {
    if (!state.provider) return;
    var data = C.trustedEvent(event, state.frame, state.provider.origin);
    if (!data) return;
    if (data.event === 'play' || data.event === 'timeupdate') {
      state.playbackStarted = true;
      if (isFinite(Number(data.currentTime))) state.playbackPosition = Number(data.currentTime);
      if (isFinite(Number(data.duration))) state.playbackDuration = Number(data.duration);
      remember(state.selected, state.provider, state.season, state.episode, state.playbackPosition, state.playbackDuration);
      clearTimeout(state.timeout); var notice = player.querySelector('.player-status'); if (notice) notice.parentNode.removeChild(notice);
    }
    if (data.event === 'unavailable' || data.event === 'error') { clearTimeout(state.timeout); toast('This player could not load the title. Try Switch player.'); focusFirst(player); }
  });
  function scope() { return state.modal ? modalRoot : state.frame ? player : document.body; }
  function moveFocus(key) {
    var active = document.activeElement;
    var nodes = focusable(scope()).filter(function (node) { return node.className !== 'skip' && node.tagName !== 'IFRAME'; });
    if (!nodes.length) return;
    if (nodes.indexOf(active) < 0) { nodes[0].focus(); return; }
    var rect = active.getBoundingClientRect();
    var ax = rect.left + rect.width / 2; var ay = rect.top + rect.height / 2;
    var next = null; var best = Infinity;
    nodes.forEach(function (node) {
      if (node === active) return;
      var box = node.getBoundingClientRect(); var dx = box.left + box.width / 2 - ax; var dy = box.top + box.height / 2 - ay;
      var primary = key === 37 ? -dx : key === 39 ? dx : key === 38 ? -dy : dy;
      var secondary = key === 37 || key === 39 ? Math.abs(dy) : Math.abs(dx);
      if (primary < 5) return;
      // Strongly prefer a control in the same row/column, then the nearest candidate.
      var score = primary + secondary * 4 + (secondary > (key === 37 || key === 39 ? rect.height : rect.width) ? 2000 : 0);
      if (score < best) { best = score; next = node; }
    });
    if (next) {
      next.focus();
      try { next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' }); } catch (ignore) { next.scrollIntoView(false); }
      loadImages();
    }
  }
  function goBack() {
    if (state.modal) { closeDialog(); return; }
    if (state.frame) { stopPlayer(true); return; }
    if (state.page !== 'home') { navigate('home'); focusFirst(document.getElementById('nav')); return; }
    var dialog = openDialog('Leave LARPFLIX?', 'exit');
    add(dialog, button('Keep watching', 'button primary', closeDialog));
    add(dialog, button('Return to TizenBrew', 'button', function () { closeDialog(); if (document.referrer && document.referrer.indexOf(location.origin + '/') === 0) location.href = document.referrer; else history.back(); }));
    dialog.querySelector('.primary').focus();
  }
  document.addEventListener('keydown', function (event) {
    var key = event.keyCode;
    var tag = document.activeElement.tagName;
    var editing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (key === 10009 || key === 27 || (key === 8 && !editing)) { event.preventDefault(); goBack(); return; }
    if (key === 403 && state.frame) { event.preventDefault(); focusFirst(player); return; }
    if (key === 413 && state.frame) { event.preventDefault(); stopPlayer(true); return; }
    if (key === 9 && (state.modal || state.frame)) {
      var controls = focusable(scope()); var index = controls.indexOf(document.activeElement);
      if (event.shiftKey && index <= 0) { event.preventDefault(); controls[controls.length - 1].focus(); }
      else if (!event.shiftKey && index === controls.length - 1) { event.preventDefault(); controls[0].focus(); }
    }
    if (key >= 37 && key <= 40) {
      if (editing) {
        if ((tag === 'INPUT' && key !== 40) || tag === 'SELECT') return;
      }
      event.preventDefault(); moveFocus(key);
    }
    // Native buttons already activate on Enter. Synthetic activation would fire twice.
  });
  var nav = document.querySelectorAll('[data-page]');
  for (var i = 0; i < nav.length; i++) nav[i].addEventListener('click', function (event) { navigate(event.currentTarget.getAttribute('data-page')); });
  document.querySelector('.brand').addEventListener('click', function (event) { event.preventDefault(); navigate('home'); });
  document.getElementById('settings').addEventListener('click', settings);
  window.addEventListener('resize', loadImages);
  try {
    if (window.tizen && tizen.tvinputdevice) ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'ColorF0Red'].forEach(function (key) { try { tizen.tvinputdevice.registerKey(key); } catch (ignore) {} });
  } catch (ignore) {}
  navigate('home');
  document.querySelector('[data-page="home"]').focus();
}());
