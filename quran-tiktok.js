/* «تيك توك» — the third tab of the library page.
   It opens on one mixed feed: the newest clips across every person in the list,
   newest first, each card carrying its cover, length, caption and the person it
   belongs to. «شوف المزيد» pages deeper into the same feed. «كل الشيوخ» opens
   the photo + name grid, and a tap there shows one person's clips.
   Clips play inside the page with TikTok's own player.

   Nothing is fetched until the tab is opened, and then only one file
   (/tiktok/feed.json). A person's own list (/tiktok/<slug>.json) is fetched
   only when that person is opened. Both are written by tools/refresh_tiktok.py. */
(function () {
  'use strict';

  var MOUNT = document.getElementById('tiktok-mount');
  if (!MOUNT) return;

  /* slug, Arabic name, English name, TikTok handle (each person's own account) */
  var PEOPLE = [
    ['islam-sobhi',         'إسلام صبحي',          'Islam Sobhi',         'islamsobhi.25'],
    ['mustafa-hosny',       'مصطفى حسني',          'Mustafa Hosny',       'mustafahosnyofficial_'],
    ['hazem-shouman',       'حازم شومان',          'Hazem Shouman',       'drhazemshoman'],
    ['gaber-baghdadi',      'جابر بغدادي',         'Gaber Baghdadi',      'gaber_baghdadi_official'],
    ['amr-khaled',          'عمرو خالد',           'Amr Khaled',          'dr.amrkhaled'],
    ['abdullah-rushdy',     'عبد الله رشدي',       'Abdullah Rushdy',     'abdullahrushdy'],
    ['mahmoud-alhasanat',   'محمود الحسنات',       'Mahmoud Al Hasanat',  'mahmoudalhasanat'],
    ['waleed-ismail',       'وليد إسماعيل',        'Waleed Ismail',       'w.ismail.1975'],
    ['ahmed-elazab',        'أحمد العزب',          'Ahmed Elazab',        'ahalazab'],
    ['amir-mounir',         'أمير منير',           'Amir Mounir',         'amirmounirofficial'],
    ['mohamed-abu-rayhana', 'محمد أبو ريحانة',     'Mohamed Abu Rayhana', 'muhammadaboraihana'],
    ['mohamed-elghaleez',   'محمد الغليظ',         'Mohamed Elghaleez',   'moh_elghaleez'],
    ['mohamed-hassan',      'محمد حسان',           'Mohamed Hassan',      'shiekh.mohamed.hassaan'],
    ['amjad-samir',         'أمجد سمير',           'Amjad Samir',         'amgadsamirofficiall'],
    ['alaa-hamed',          'علاء حامد',           'Alaa Hamed',          'alaa.hamed034'],
    ['mansour-al-salmi',    'منصور السالمي',       'Mansour Al Salmi',    'mn99y2'],
    ['yasser-mamdouh',      'ياسر ممدوح',          'Yasser Mamdouh',      'yasser.mamdouh.official'],
    ['ibrahim-emam',        'إبراهيم إمام (الساخر الهادف)', 'Ibrahim Emam', 'eipo0o'],
    ['sharif-ali',          'شريف علي',            'Sharif Ali',          'shariifalii'],
    ['tawheed',             'Tawheed',             'Tawheed',             'tawhe00'],
    ['ahmad-aa',            '𝑨𝑯𝑴𝑨𝑫 | أحمد',        'Ahmad',               'aa_h7qu'],
    ['youssef',             'يُوسُف | Youssef',     'Youssef',             'youss16ef'],
    ['awab',                '١٤٢٢ هــ أَوَّابٌ',     'Awwab',               'mvhamedshehata']
  ];

  var PAGE = 24;                    /* cards added per «شوف المزيد» */
  var state = {
    view: 'feed',                   /* feed | people | person */
    feed: null,                     /* loaded feed rows */
    feedShown: 0,
    items: [], shown: 0,
    slug: null, who: null, open: null, full: null, cache: {}
  };

  function lang() { return document.documentElement.getAttribute('lang') === 'en' ? 'en' : 'ar'; }
  function arNum(n) {
    var s = String(n);
    return lang() === 'en' ? s : s.replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; });
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function attr(n, ar, en) {
    n.setAttribute('data-ar', ar);
    n.setAttribute('data-en', en);
    n.textContent = lang() === 'en' ? en : ar;
    return n;
  }
  function person(slug) {
    for (var i = 0; i < PEOPLE.length; i++) if (PEOPLE[i][0] === slug) return PEOPLE[i];
    return null;
  }
  function avatar(slug, size) {
    var p = person(slug);
    var av = el('span', 'av');
    var img = el('img');
    img.src = '/img/people/' + slug + '.jpg';
    img.alt = p ? p[1] : '';
    img.width = size; img.height = size;
    img.loading = 'lazy'; img.decoding = 'async';
    var ini = el('span', 'ini', p ? p[1].charAt(0) : '');
    av.appendChild(ini); av.appendChild(img);
    img.addEventListener('load', function () { if (ini.parentNode) ini.remove(); });
    img.addEventListener('error', function () { img.remove(); });
    return av;
  }
  function dur(sec) {
    if (!sec) return '';
    sec = Math.round(sec);
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m >= 60) return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2) + ':' + ('0' + s).slice(-2);
    return m + ':' + ('0' + s).slice(-2);
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function head(titleAr, titleEn, hintAr, hintEn) {
    var h = el('div', 'tt-head');
    var box = el('div', 'tt-headtext');
    box.appendChild(attr(el('h2'), titleAr, titleEn));
    if (hintAr) box.appendChild(attr(el('span'), hintAr, hintEn));
    h.appendChild(box);
    return h;
  }
  function backButton(ar, en, onclick) {
    var b = el('button', 'tt-back');
    b.type = 'button';
    b.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" ' +
      'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    b.appendChild(attr(el('span'), ar, en));
    b.addEventListener('click', onclick);
    return b;
  }
  function countLine(n) {
    var p = el('p', 'tt-count');
    p.setAttribute('data-ar', arNum(n) + ' مقطع');
    p.setAttribute('data-en', n + (n === 1 ? ' clip' : ' clips'));
    p.textContent = p.getAttribute('data-' + lang());
    return p;
  }

  /* ---------- the mixed feed ---------- */
  function renderFeed() {
    state.view = 'feed'; state.slug = null; state.who = null; state.open = null;
    MOUNT.textContent = '';

    var h = head('أحدث المقاطع', 'Latest clips',
      'مقاطع الشيوخ كلها مع بعض، الأحدث الأول', 'Everyone\'s clips together, newest first');
    var all = el('button', 'tt-back tt-all');
    all.type = 'button';
    all.appendChild(attr(el('span'), 'كل الشيوخ', 'All sheikhs'));
    all.addEventListener('click', function () { renderPeople(); });
    h.appendChild(all);
    MOUNT.appendChild(h);

    if (!state.feed) {
      MOUNT.appendChild(el('div', 'tt-skel', '<i></i><i></i><i></i><i></i>'));
      fillText();
      loadFeed();
      return;
    }

    MOUNT.appendChild(countLine(state.feed.length));
    var grid = el('div', 'tt-grid');
    var host = el('div', 'tt-host');
    host.appendChild(grid);
    MOUNT.appendChild(host);
    state.feedShown = 0;
    moreFeed(grid, host);
    fillText();
  }

  function loadFeed() {
    var req = new XMLHttpRequest();
    req.open('GET', '/tiktok/feed.json', true);
    req.onreadystatechange = function () {
      if (req.readyState !== 4) return;
      var data = null;
      if (req.status >= 200 && req.status < 300) {
        try { data = JSON.parse(req.responseText); } catch (e) { data = null; }
      }
      if (data && data.items && data.items.length) {
        state.feed = data.items;
        renderFeed();
      } else {
        /* no feed yet: the grid still works, each person opens on TikTok */
        state.feed = [];
        renderPeople(true);
      }
    };
    req.send();
  }

  function moreFeed(grid, host) {
    var from = state.feedShown;
    var to = Math.min(from + PAGE, state.feed.length);
    for (var i = from; i < to; i++) grid.appendChild(feedCard(state.feed[i]));
    state.feedShown = to;
    var old = host.querySelector('.tt-more');
    if (old) old.parentNode.removeChild(old);
    if (state.feedShown < state.feed.length) {
      var b = el('button', 'tt-more');
      b.type = 'button';
      b.appendChild(attr(el('span'), 'شوف المزيد', 'See more'));
      b.addEventListener('click', function () { moreFeed(grid, host); });
      host.appendChild(b);
      fillText();
    } else if (state.feed.length) {
      var tail = el('div', 'tt-note');
      var go = el('a', '', '');
      go.href = '#';
      attr(go, 'شوف مقاطع كل شيخ على حدة', 'See one sheikh\'s clips at a time');
      go.addEventListener('click', function (e) { e.preventDefault(); renderPeople(); });
      tail.appendChild(go);
      host.appendChild(tail);
      fillText();
    }
  }

  /* one card of the mixed feed: [id, title, duration, cover, slug] */
  function feedCard(row) {
    var p = person(row[4]);
    var card = clipCard([row[0], row[1], row[2], row[3]]);
    card.classList.add('tt-feeditem');
    var top = el('span', 'tt-who-row');
    top.appendChild(avatar(row[4], 26));
    top.appendChild(attr(el('span', 'tt-who-name'), p ? p[1] : '', p ? p[2] : ''));
    card.insertBefore(top, card.firstChild);
    return card;
  }

  /* ---------- the grid of people ---------- */
  function renderPeople(noFeed) {
    state.view = 'people'; state.slug = null; state.who = null; state.open = null;
    MOUNT.textContent = '';

    var h = head('تيك توك', 'TikTok', 'اضغط على الاسم تشوف مقاطعه', 'Tap a name to see their clips');
    if (!noFeed && state.feed && state.feed.length) {
      var back = el('button', 'tt-back');
      back.type = 'button';
      back.appendChild(attr(el('span'), 'أحدث المقاطع', 'Latest clips'));
      back.addEventListener('click', renderFeed);
      h.appendChild(back);
    }
    MOUNT.appendChild(h);

    if (noFeed) {
      var note = el('div', 'tt-note');
      note.appendChild(attr(el('span'),
        'قائمة المقاطع مش متاحة دلوقتي. اضغط على أي اسم تشوف مقاطعه على تيك توك.',
        'The clip list is unavailable right now. Tap a name to see their clips on TikTok.'));
      MOUNT.appendChild(note);
    }

    var grid = el('div', 'tt-people');
    PEOPLE.forEach(function (p) {
      var b = el('button', 'tt-person');
      b.type = 'button';
      var av = avatar(p[0], 64);
      av.className = 'av';
      b.appendChild(av);
      b.appendChild(attr(el('span', 'nm'), p[1], p[2]));
      b.addEventListener('click', function () { openPerson(p); });
      grid.appendChild(b);
    });
    MOUNT.appendChild(grid);
    fillText();
  }

  /* ---------- one person ---------- */
  function openPerson(p) {
    state.view = 'person'; state.slug = p[0]; state.who = p; state.shown = 0; state.open = null;
    MOUNT.textContent = '';

    MOUNT.appendChild(backButton('كل الشيوخ', 'All sheikhs', function () { renderPeople(); }));

    var who = el('div', 'tt-who');
    who.appendChild(avatar(p[0], 52));
    var t = el('div', 't');
    t.appendChild(attr(el('h3'), p[1], p[2]));
    t.appendChild(attr(el('p'), 'حسابه الرسمي على تيك توك', 'His own TikTok account'));
    who.appendChild(t);
    MOUNT.appendChild(who);

    var open = el('a', 'tt-profile');
    open.href = 'https://www.tiktok.com/@' + p[3];
    open.target = '_blank';
    open.rel = 'noopener';
    open.appendChild(attr(el('span'), 'افتح حسابه على تيك توك', 'Open the account on TikTok'));
    open.appendChild(el('span', 'tt-arrow', '\u2197'));
    MOUNT.appendChild(open);

    var host = el('div', 'tt-host');
    MOUNT.appendChild(host);

    if (state.cache[p[0]]) { state.items = state.cache[p[0]]; drawClips(host); return; }

    host.appendChild(el('div', 'tt-skel', '<i></i><i></i><i></i><i></i>'));
    var req = new XMLHttpRequest();
    req.open('GET', '/tiktok/' + p[0] + '.json', true);
    req.onreadystatechange = function () {
      if (req.readyState !== 4 || state.slug !== p[0]) return;
      var items = null;
      if (req.status >= 200 && req.status < 300) {
        try { items = JSON.parse(req.responseText); } catch (e) { items = null; }
      }
      if (items && items.items && items.items.length) {
        state.cache[p[0]] = items.items;
        state.items = items.items;
        host.textContent = '';
        drawClips(host);
      } else {
        host.textContent = '';
        var note = el('div', 'tt-note');
        note.appendChild(attr(el('span'),
          'قائمة المقاطع مش متاحة دلوقتي. تقدر تشوف كل حاجة على حسابه في تيك توك.',
          'The clip list is unavailable right now. You can see everything on his TikTok account.'));
        host.appendChild(note);
      }
      fillText();
    };
    req.send();
  }

  function drawClips(host) {
    var grid = el('div', 'tt-grid');
    host.textContent = '';
    host.appendChild(countLine(state.items.length));
    host.appendChild(grid);
    state.shown = 0;
    moreClips(grid, host);
    fillText();
  }

  function moreClips(grid, host) {
    var from = state.shown;
    var to = Math.min(from + PAGE, state.items.length);
    for (var i = from; i < to; i++) grid.appendChild(clipCard(state.items[i]));
    state.shown = to;
    var old = host.querySelector('.tt-more');
    if (old) old.parentNode.removeChild(old);
    if (state.shown < state.items.length) {
      var b = el('button', 'tt-more');
      b.type = 'button';
      b.appendChild(attr(el('span'), 'شوف المزيد', 'See more'));
      b.addEventListener('click', function () { moreClips(grid, host); });
      host.appendChild(b);
      fillText();
    }
  }

  /* one clip: [id, title, duration, cover] */
  function clipCard(row) {
    var id = row[0], title = row[1] || '', secs = row[2] || 0, cover = row[3] || '';
    var card = el('div', 'tt-item');
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.__id = id;
    card.__title = title;
    card.__cover = cover;
    var thumb = el('span', 'tt-thumb');
    if (cover) {
      var img = el('img');
      img.src = cover;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', function () { if (img.parentNode) img.remove(); });
      thumb.appendChild(img);
    }
    if (secs) thumb.appendChild(el('span', 'tt-dur', dur(secs)));
    thumb.appendChild(el('span', 'tt-play', '<svg viewBox="0 0 24 24" width="16" height="16" ' +
      'aria-hidden="true"><path d="M8.4 5.2v13.6L19 12 8.4 5.2Z" fill="currentColor"/></svg>'));
    thumb.appendChild(expandButton(card, id, title, cover));
    card.appendChild(thumb);
    if (title) card.appendChild(el('span', 'tt-title', esc(title)));
    card.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.tt-expand,.tt-fsbtn')) return;
      play(card, id, title, cover);
    });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        play(card, id, title, cover);
      }
    });
    return card;
  }

  function play(card, id, title, cover) {
    if (card.classList.contains('is-open')) return;
    if (state.open && state.open !== card) close(state.open);
    state.open = card;
    card.classList.add('is-open');
    var frame = el('span', 'tt-frame');
    var veil = el('span', 'tt-veil');
    if (cover) {
      var vimg = el('img');
      vimg.src = cover;
      vimg.alt = '';
      vimg.referrerPolicy = 'no-referrer';
      veil.appendChild(vimg);
    }
    veil.appendChild(el('span', 'tt-spin'));
    var iframe = document.createElement('iframe');
    iframe.src = ttSrc(id);
    iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('referrerpolicy', 'origin');
    iframe.title = title || 'TikTok';
    iframe.loading = 'lazy';
    wirePlayer(iframe);
    iframe.addEventListener('load', function () {
      setTimeout(function () { if (veil.parentNode) veil.remove(); }, 350);
    });
    frame.appendChild(iframe);
    frame.appendChild(veil);
    var x = el('span', 'tt-close', '\u00d7');
    x.setAttribute('role', 'button');
    x.setAttribute('tabindex', '0');
    x.setAttribute('aria-label', lang() === 'en' ? 'Close' : 'اقفل');
    x.addEventListener('click', function (e) { e.stopPropagation(); close(card); });
    x.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(card); }
    });
    frame.appendChild(x);
    /* the icon on the cover goes with the cover, so the player gets its own */
    frame.appendChild(expandButton(card, id, title, cover));
    var thumb = card.querySelector('.tt-thumb');
    if (thumb) thumb.parentNode.replaceChild(frame, thumb);
    /* if the player never answers, drop the veil anyway: the close button stays */
    setTimeout(function () { if (veil.parentNode) veil.remove(); }, 4000);
  }

  /* ---------- the clip filling the screen ---------- */
  function expandButton(card, id, title, cover) {
    var b = el('button', 'tt-expand',
      '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">' +
      '<path d="M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5" fill="none" ' +
      'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" ' +
      'stroke-linejoin="round"/></svg>');
    b.type = 'button';
    b.setAttribute('data-ar-label', 'ملء الشاشة');
    b.setAttribute('data-en-label', 'Full screen');
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      expand(card, id, title, cover);
    });
    return b;
  }

  /* ---------- the run of clips that fills the screen ---------- */
  var CLOSE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' +
    '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" ' +
    'stroke-width="2.2" stroke-linecap="round"/></svg>';

  /* ---------- the player ---------- */
  /* TikTok's own player, embedded as an iframe. Two things decide whether it
     has sound: force_muted=0, without which the player locks the volume and
     ignores every command we send it, and the unMute command itself, which the
     player answers with onMute. So we ask on ready and read the answer. */
  var TT_ORIGIN = 'https://www.tiktok.com';
  var TT_PARAMS = '?autoplay=1&loop=1&rel=0&music_info=0&description=0' +
    '&native_context_menu=0&force_muted=0';

  function ttSrc(id) {
    return TT_ORIGIN + '/player/v1/' + encodeURIComponent(id) + TT_PARAMS;
  }

  function ttPost(frame, msg) {
    try {
      if (!frame || !frame.contentWindow) return;
      msg['x-tiktok-player'] = true;
      frame.contentWindow.postMessage(msg, TT_ORIGIN);
    } catch (err) {}
  }

  /* One command only, and only until it lands. play and changeVolume are
     deliberately absent: the player is already playing at volume 100 by the
     time it answers, and poking it mid-start is what made the sound jolt. */
  function askSound(frame) {
    if (frame.__soundOk) return;
    ttPost(frame, { type: 'unMute' });
  }

  /* Only messages the player itself sends count: right origin, right window,
     and the marker that says it came from the embed. */
  function wirePlayer(frame) {
    var retried = 0;
    function onMsg(e) {
      if (!frame.__wired) return;
      if (e.origin !== TT_ORIGIN) return;
      if (e.source !== frame.contentWindow) return;
      var d = e.data;
      if (!d || d['x-tiktok-player'] !== true) return;
      if (d.type === 'onPlayerReady') { askSound(frame); return; }
      if (d.type === 'onMute') {
        if (d.value === false) { frame.__soundOk = true; return; }
        if (retried < 1 && !frame.__soundOk) {
          retried++;
          setTimeout(function () { askSound(frame); }, 600);
        }
        return;
      }
      if (d.type === 'onPlayerError') {
        var v = d.value || {};
        frame.setAttribute('data-tt-error',
          String(v.errorCode || v.code || v.errorType || JSON.stringify(v)));
      }
    }
    frame.__wired = true;
    window.addEventListener('message', onMsg);
    frame.__unwire = function () {
      frame.__wired = false;
      window.removeEventListener('message', onMsg);
    };
    return frame;
  }

  /* Full screen is a vertical run of clips, one per screen: swipe on a phone or
     scroll the wheel on a desktop and the next clip arrives. The clip that
     leaves the screen stops, the one that arrives starts. The X, Escape and the
     browser back gesture all close it. */
  function expand(card, id, title, cover) {
    if (state.full) return;
    if (card.classList.contains('is-open')) close(card);
    var list = siblings(card);
    var at = Math.max(0, list.indexOf(card));

    var box = el('div', 'tt-fs');
    var slides = el('div', 'tt-fsslides');
    slides.tabIndex = -1;
    box.appendChild(slides);
    var shut = el('button', 'tt-fsbtn tt-fsclose', CLOSE_ICON);
    shut.type = 'button';
    shut.setAttribute('data-ar-label', 'رجوع');
    shut.setAttribute('data-en-label', 'Back');
    shut.addEventListener('click', function (e) {
      e.stopPropagation();
      collapse(true);
    });
    box.appendChild(shut);

    state.full = { box: box, slides: slides, grid: card.parentNode, index: at };
    for (var i = 0; i < list.length; i++) {
      slides.appendChild(slideFor(list[i], i === at));
    }
    MOUNT.appendChild(box);
    document.documentElement.classList.add('tt-locked');
    try { history.pushState({ ttfs: 1 }, ''); } catch (err) {}
    slides.scrollTop = at * slides.clientHeight;
    slides.addEventListener('scroll', onFullScroll);
    slides.focus({ preventScroll: true });
    fillText(box);
  }

  function slideFor(card, active) {
    var s = el('section', 'tt-fsslide');
    s.setAttribute('data-id', card.__id || '');
    var head = el('div', 'tt-fshead');
    var who = card.querySelector('.tt-who-row');
    if (who) head.appendChild(who.cloneNode(true));
    if (card.__title) {
      var t = el('p', 'tt-fstitle', esc(card.__title));
      t.setAttribute('dir', 'auto');
      head.appendChild(t);
    }
    s.appendChild(head);
    s.appendChild(el('div', 'tt-fsplayer'));
    if (active) startSlide(s);
    return s;
  }

  function startSlide(s) {
    if (!s || s.__frame) return;
    var holder = s.querySelector('.tt-fsplayer');
    if (!holder) return;
    var id = s.getAttribute('data-id');
    if (!id) return;
    var f = document.createElement('iframe');
    f.src = ttSrc(id);
    f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('referrerpolicy', 'origin');
    f.title = '';
    wirePlayer(f);
    s.__frame = f;
    holder.appendChild(f);
  }

  function stopSlide(s) {
    if (!s || !s.__frame) return;
    if (s.__frame.__unwire) s.__frame.__unwire();
    if (s.__frame.parentNode) s.__frame.parentNode.removeChild(s.__frame);
    s.__frame = null;
  }

  var fullTimer = null;
  function onFullScroll() {
    if (!state.full || fullTimer) return;
    fullTimer = setTimeout(function () {
      fullTimer = null;
      var f = state.full;
      if (!f) return;
      var h = Math.max(1, f.slides.clientHeight);
      var n = f.slides.children.length;
      var i = Math.max(0, Math.min(n - 1, Math.round(f.slides.scrollTop / h)));
      if (i !== f.index) setSlide(i);
    }, 110);
  }

  function setSlide(i) {
    var f = state.full;
    if (!f) return;
    var kids = f.slides.children;
    if (f.index > -1 && kids[f.index] && kids[f.index] !== kids[i]) stopSlide(kids[f.index]);
    f.index = i;
    startSlide(kids[i]);
    /* the last clip is on screen and the feed has more: pull them in, so the
       scroll keeps going instead of stopping dead */
    if (i === kids.length - 1 && f.grid) {
      var cards = [].slice.call(f.grid.querySelectorAll('.tt-item'));
      if (cards.length <= kids.length && state.feedShown < state.feed.length) {
        moreFeed(f.grid, f.grid.parentNode);
        cards = [].slice.call(f.grid.querySelectorAll('.tt-item'));
      }
      for (var k = kids.length; k < cards.length; k++) {
        f.slides.appendChild(slideFor(cards[k], false));
      }
    }
  }

  function collapse(useHistory) {
    var f = state.full;
    if (!f) return;
    state.full = null;
    var kids = f.slides.children;
    for (var i = 0; i < kids.length; i++) stopSlide(kids[i]);
    if (f.slides.removeEventListener) f.slides.removeEventListener('scroll', onFullScroll);
    if (f.box.parentNode) f.box.parentNode.removeChild(f.box);
    document.documentElement.classList.remove('tt-locked');
    if (useHistory === true) {
      try { if (history.state && history.state.ttfs) history.back(); } catch (err) {}
    }
  }

  function siblings(card) {
    var grid = card.parentNode;
    if (!grid) return [card];
    return [].slice.call(grid.querySelectorAll('.tt-item'));
  }

  function close(card) {
    if (!card) return;
    collapse();
    var frame = card.querySelector('.tt-frame');
    if (frame) {
      var dying = frame.querySelector('iframe');
      if (dying && dying.__unwire) dying.__unwire();
      var rows = (state.view === 'feed' ? state.feed : state.items) || [];
      for (var i = 0; i < rows.length; i++) {
        if (rows[i][0] === card.__id) {
          var fresh = clipCard(rows[i]);
          var freshThumb = fresh.querySelector('.tt-thumb');
          if (freshThumb) frame.parentNode.replaceChild(freshThumb, frame);
          break;
        }
      }
    }
    card.classList.remove('is-open');
    if (state.open === card) state.open = null;
  }

  document.addEventListener('keydown', function (e) {
    if (!state.full) return;
    if (e.key === 'Escape') { collapse(true); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'PageDown' ||
        e.key === 'PageUp') {
      e.preventDefault();
      var h = state.full.slides.clientHeight;
      var down = (e.key === 'ArrowDown' || e.key === 'PageDown');
      state.full.slides.scrollBy({ top: down ? h : -h, behavior: 'smooth' });
    }
  });

  window.addEventListener('popstate', function () {
    if (state.full) collapse(false);
  });

  /* the page fills [data-ar] once at load, before this panel is built, and
     again on a language switch: fill our own labels here and after a switch */
  function fillText(host) {
    var nodes = (host || MOUNT).querySelectorAll('[data-ar]');
    for (var i = 0; i < nodes.length; i++) {
      var v = nodes[i].getAttribute('data-' + lang());
      if (v != null && nodes[i].textContent !== v) nodes[i].textContent = v;
    }
  }

  var prevLang = window.__pvLang;
  window.__pvLang = function () {
    if (typeof prevLang === 'function') prevLang();
    if (state.view === 'person' && state.who) openPerson(state.who);
    else if (state.view === 'people') renderPeople(!state.feed || !state.feed.length);
    else renderFeed();
    fillText();
  };

  /* the tab and the panel ship hidden; they appear only when there is at least
     one person with a confirmed account */
  var tab = document.getElementById('tab-tiktok');
  if (tab && PEOPLE.length) tab.hidden = false;
  var section = document.getElementById('tiktok');
  if (section) section.hidden = false;

  /* nothing is fetched until the tab is opened */
  var panel = document.getElementById('panel-tiktok');
  /* A TikTok player left running in a hidden panel keeps decoding video, and
     the player itself is heavy; switching away closes what is open. */
  if (panel && window.MutationObserver) {
    new MutationObserver(function () {
      if (!panel.hidden) return;
      if (state.full) collapse(false);
      if (state.open) close(state.open);
    }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  }

  var started = false;
  function kick() {
    if (started || !panel || panel.hidden) return;
    started = true;
    renderFeed();
  }
  if (panel) {
    if (panel.hidden) {
      if (window.MutationObserver) {
        new MutationObserver(kick).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
      }
    } else {
      kick();
    }
  }
})();
