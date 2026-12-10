/* «الخطب والمحاضرات» and «ريلز يوتيوب» — every person's own YouTube channel,
 * split into two bands and played inside the page.
 *
 * Both tabs open on one mixed feed: everyone together, newest first, each card
 * carrying the person's photo and name. «شوف المزيد» pages deeper into the same
 * mix, and «كل الشيوخ» opens the photo + name grid for anyone who wants one
 * person at a time.
 *
 * The feeds are /videos/feed-long.json and /videos/feed-short.json, written by
 * the refresh workflow, so a tab fetches one small file and not nineteen. A
 * person's own pages (/videos/<person>/p1.json, ...) are read only when he is
 * opened, and the band filter is applied there too.
 *
 * Nothing here touches the network until a visitor opens a tab, and nothing
 * loads a video until they tap a video.
 */
(function () {
  'use strict';

  /* slug, Arabic name, English name */
  var PEOPLE = [
    ['islam-sobhi',        'إسلام صبحي',          'Islam Sobhi'],
    ['mustafa-hosny',      'مصطفى حسني',          'Mustafa Hosny'],
    ['hazem-shouman',      'حازم شومان',          'Hazem Shouman'],
    ['mohamed-hassan',     'محمد حسان',           'Mohamed Hassan'],
    ['gaber-baghdadi',     'جابر بغدادي',         'Gaber Baghdadi'],
    ['amr-khaled',         'عمرو خالد',           'Amr Khaled'],
    ['alaa-hamed',         'علاء حامد',           'Alaa Hamed'],
    ['shaarawi',           'محمد المتولي الشعراوي', 'Mohamed El-Shaarawi'],
    ['abdullah-rushdy',    'عبد الله رشدي',       'Abdullah Rushdy'],
    ['amjad-samir',        'أمجد سمير',           'Amjad Samir'],
    ['mahmoud-alhasanat',  'محمود الحسنات',       'Mahmoud Al Hasanat'],
    ['waleed-ismail',      'وليد إسماعيل',        'Waleed Ismail'],
    ['ahmed-elazab',       'أحمد العزب',          'Ahmed Elazab'],
    ['amir-mounir',        'أمير منير',           'Amir Mounir'],
    ['yasser-mamdouh',     'ياسر ممدوح',          'Yasser Mamdouh'],
    ['mohamed-abu-rayhana','محمد أبو ريحانة',     'Mohamed Abu Rayhana'],
    ['mohamed-elghaleez',  'محمد الغليظ',         'Mohamed Elghaleez'],
    ['ibrahim-emam',       'إبراهيم إمام (الساخر الهادف)', 'Ibrahim Emam'],
    ['mansour-al-salmi',   'منصور السالمي',       'Mansour Al Salmi']
  ];

  var BAND_MIN = 15 * 60;              /* the line between the two tabs */
  var PAGE = 24;                       /* cards added per «شوف المزيد» */
  var BAD_KEY = 'ah-vid-bad';          /* videos that refused to play here */
  var PAGES = {};                      /* page files, shared by both bands */

  /* Sound: a phone builds the player after the tap has finished, so YouTube
     starts every clip muted there. One tap on «الصوت» is remembered for the
     visit and then every player on the page is unmuted as it appears. */
  var SOUND_KEY = 'ah-vid-sound';
  var PLAYERS = [];
  function soundWanted() { try { return sessionStorage.getItem(SOUND_KEY) === '1'; } catch (e) { return false; } }
  function soundRemember() { try { sessionStorage.setItem(SOUND_KEY, '1'); } catch (e) {} }

  function lang() { return document.documentElement.getAttribute('lang') === 'en' ? 'en' : 'ar'; }
  function t(ar, en) { return lang() === 'en' ? en : ar; }
  function arNumIn(n, script) {
    var s = String(n);
    return script === 'ar' ? s.replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }) : s;
  }
  function arNum(n) { return arNumIn(n, lang()); }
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
  function bad() { try { return JSON.parse(localStorage.getItem(BAD_KEY) || '{}'); } catch (e) { return {}; } }
  function markBad(id) {
    try { var b = bad(); b[id] = 1; localStorage.setItem(BAD_KEY, JSON.stringify(b)); } catch (e) {}
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* the listing gives "3:28" or "1:02:15" */
  function seconds(text) {
    var parts = String(text || '').split(':');
    if (!parts.length || parts.length > 3) return 0;
    var total = 0;
    for (var i = 0; i < parts.length; i++) {
      var n = parseInt(parts[i], 10);
      if (isNaN(n)) return 0;
      total = total * 60 + n;
    }
    return total;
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
    /* the letter is only a fallback for a missing photo, so the photo always
       covers it: the letter never sits over a face */
    var ini = el('span', 'ini', p ? p[1].charAt(0) : '');
    av.appendChild(ini); av.appendChild(img);
    img.addEventListener('load', function () { if (ini.parentNode) ini.remove(); });
    img.addEventListener('error', function () { img.remove(); });
    return av;
  }

  /* ---------- one band ---------- */
  function section(cfg) {
    var MOUNT = document.getElementById(cfg.mount);
    if (!MOUNT) return null;
    var state = { view: 'feed', feed: null, feedTotal: 0, feedDated: 0, feedShown: 0, slug: null, page: 0, pages: 0, meta: null, shown: 0, open: null, full: null };

    function inBand(secs) { return cfg.band === 'long' ? secs >= BAND_MIN : secs < BAND_MIN; }

    function head(titleAr, titleEn, hintAr, hintEn, control) {
      var h = el('div', 'vid-head');
      var box = el('div', 'vid-headtext');
      box.appendChild(attr(el('h2'), titleAr, titleEn));
      if (hintAr) box.appendChild(attr(el('span'), hintAr, hintEn));
      h.appendChild(box);
      if (control) h.appendChild(control);
      return h;
    }
    function pill(ar, en, onclick) {
      var b = attr(el('button', 'vid-back'), ar, en);
      b.type = 'button';
      b.addEventListener('click', onclick);
      return b;
    }
    function countLine(n, total) {
      var p = el('p', 'vid-longnote vid-countline');
      var all = total || n;
      var ar, en;
      if (all > n) {
        ar = 'أحدث ' + arNum(group(n)) + ' من ' + arNum(group(all)) + ' فيديو';
        en = 'Newest ' + group(n) + ' of ' + group(all) + ' videos';
      } else {
        ar = arNum(group(n)) + (n === 1 ? ' فيديو' : ' فيديو');
        en = group(n) + (n === 1 ? ' video' : ' videos');
      }
      p.setAttribute('data-ar', ar);
      p.setAttribute('data-en', en);
      p.textContent = p.getAttribute('data-' + lang());
      return p;
    }
    function group(n) {
      var sep = lang() === 'en' ? ',' : '\u066C';
      return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
    }

    /* ---------- the mixed feed ---------- */
    function renderFeed() {
      collapse();
      state.view = 'feed'; state.slug = null; state.open = null;
      MOUNT.textContent = '';
      MOUNT.appendChild(head(cfg.titleAr, cfg.titleEn, cfg.feedHintAr, cfg.feedHintEn,
        pill('كل الشيوخ', 'All sheikhs', function () { renderPeople(); })));

      if (!state.feed) {
        MOUNT.appendChild(el('div', 'vid-skel', '<i></i><i></i><i></i><i></i><i></i><i></i>'));
        fillText();
        loadFeed();
        return;
      }
      if (!state.feed.length) { renderPeople(true); return; }

      MOUNT.appendChild(countLine(state.feed.length, state.feedTotal));
      var host = el('div', 'vid-host');
      var grid = el('div', 'vid-grid');
      host.appendChild(grid);
      MOUNT.appendChild(host);
      state.feedShown = 0;
      moreFeed(grid, host);
      fillText();
    }

    function loadFeed() {
      fetch(cfg.feed, { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          state.feed = (d && d.items) || [];
          state.feedTotal = (d && d.total) || state.feed.length;
          state.feedDated = typeof d.dated === 'number' ? d.dated : state.feed.length;
          renderFeed();
        })
        .catch(function () {
          /* no feed file: the grid still works and each person opens as before */
          state.feed = [];
          renderPeople(true);
        });
    }

    function moreFeed(grid, host) {
      var from = state.feedShown;
      var to = Math.min(from + PAGE, state.feed.length);
      for (var i = from; i < to; i++) {
        if (i === state.feedDated && state.feedDated < state.feed.length &&
            !grid.querySelector('.vid-split')) {
          grid.appendChild(splitLine());
        }
        grid.appendChild(feedCard(state.feed[i]));
      }
      state.feedShown = to;
      var old = host.querySelector('.vid-more');
      if (old) old.remove();
      if (state.feedShown < state.feed.length) {
        var b = attr(el('button', 'vid-more'), 'شوف المزيد', 'Show more');
        b.type = 'button';
        b.addEventListener('click', function () { moreFeed(grid, host); });
        host.appendChild(b);
        fillText();
      } else if (state.feed.length) {
        var tail = el('div', 'vid-note');
        var go = el('a', '', '');
        go.href = '#';
        attr(go, 'شوف فيديوهات كل شيخ على حدة', 'See one sheikh\'s videos at a time');
        go.addEventListener('click', function (e) { e.preventDefault(); renderPeople(); });
        tail.appendChild(go);
        host.appendChild(tail);
        fillText();
      }
    }

    /* one card of the mixed feed: [id, title, duration, slug] */
    function feedCard(row) {
      var card = videoCard([row[0], row[1], row[2], 1]);
      card.classList.add('vid-feeditem');
      card.setAttribute('data-slug', row[3]);
      fillCard(card);                     /* rebuilds with the person's row */
      return card;
    }

    /* ---------- the grid of people ---------- */
    function renderPeople(noFeed) {
      collapse();
      state.view = 'people'; state.slug = null; state.open = null;
      MOUNT.textContent = '';
      var back = null;
      if (!noFeed && state.feed && state.feed.length) {
        back = pill('أحدث المقاطع', 'Latest clips', renderFeed);
      }
      MOUNT.appendChild(head(cfg.titleAr, cfg.titleEn, cfg.hintAr, cfg.hintEn, back));
      MOUNT.appendChild(attr(el('p', 'vid-longnote'), cfg.noteAr, cfg.noteEn));

      if (noFeed) {
        var note = attr(el('div', 'vid-note'),
          'قائمة الفيديوهات مش متاحة دلوقتي. اضغط على أي اسم تشوف فيديوهاته على يوتيوب.',
          'The video list is unavailable right now. Tap a name to see their videos on YouTube.');
        MOUNT.appendChild(note);
      }

      var grid = el('div', 'vid-people');
      PEOPLE.forEach(function (p) {
        var b = el('button', 'vid-person');
        b.type = 'button';
        b.appendChild(avatar(p[0], 64));
        b.appendChild(attr(el('span', 'nm'), p[1], p[2]));
        b.addEventListener('click', function () { openPerson(p); });
        grid.appendChild(b);
      });
      MOUNT.appendChild(grid);
      fillText();
    }

    /* ---------- one person ---------- */
    function openPerson(p) {
      collapse();
      state.view = 'person'; state.slug = p[0]; state.page = 0; state.pages = 0;
      state.meta = null; state.shown = 0; state.open = null;
      MOUNT.textContent = '';

      var back = attr(el('button', 'vid-back'), 'كل الشيوخ', 'All sheikhs');
      back.type = 'button';
      back.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      back.appendChild(document.createTextNode(t('كل الشيوخ', 'All sheikhs')));
      back.addEventListener('click', function () { renderPeople(); });
      MOUNT.appendChild(back);

      var who = el('div', 'vid-who');
      var im = el('img');
      im.src = '/img/people/' + p[0] + '.jpg';
      im.alt = p[1]; im.width = 52; im.height = 52;
      im.loading = 'lazy'; im.decoding = 'async';
      im.addEventListener('error', function () { im.remove(); });
      who.appendChild(im);
      var box = el('div', 't');
      box.appendChild(attr(el('h3'), p[1], p[2]));
      box.appendChild(attr(el('p'), 'بيتحمّل من قناته الرسمية على يوتيوب', 'Loaded from their own YouTube channel'));
      var extra = el('span', 'vid-extra');
      box.appendChild(extra);
      who.appendChild(box);
      MOUNT.appendChild(who);

      var list = el('div', 'vid-grid');
      list.id = 'vid-list-' + cfg.band;
      var skel = el('div', 'vid-skel', '<i></i><i></i><i></i><i></i><i></i><i></i>');
      MOUNT.appendChild(skel);
      MOUNT.appendChild(list);
      fillText();

      loadMeta(p[0], extra, list);
      fetchPage(p[0], 1, skel, list);
    }

    function loadMeta(slug, extra, list) {
      fetch('/videos/' + slug + '/index.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (m) {
          if (state.slug !== slug) return;
          state.meta = m;
          var total = m.total || 0;
          var bandTotal = (cfg.band === 'long' ? m.long : m.short);
          state.pages = Math.ceil(total / (m.chunk || 60));
          if (extra && extra.parentNode) {
            extra.textContent = '';
            var n = typeof bandTotal === 'number' ? bandTotal : state.shown;
            if (n) {
              var cnt = el('span', 'vid-count');
              cnt.setAttribute('data-ar', arNumIn(n, 'ar') + ' فيديو');
              cnt.setAttribute('data-en', n + ' videos');
              cnt.textContent = cnt.getAttribute('data-' + lang());
              extra.appendChild(cnt);
            }
            if (m.channel) {
              if (n) extra.appendChild(document.createTextNode(' · '));
              var a = document.createElement('a');
              a.href = m.channel; a.target = '_blank'; a.rel = 'noopener';
              a.setAttribute('data-ar', 'كل الفيديوهات على القناة');
              a.setAttribute('data-en', 'All videos on the channel');
              a.textContent = a.getAttribute('data-' + lang());
              extra.appendChild(a);
            }
          }
          if (list && state.page) addMore(slug, state.page, list);
        })
        .catch(function () {});
    }

    function pageData(slug, page) {
      var key = slug + '/' + page;
      if (PAGES[key]) return Promise.resolve(PAGES[key]);
      return fetch('/videos/' + slug + '/p' + page + '.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { PAGES[key] = d; return d; });
    }

    /* a page file can hold nothing for this band, so keep walking until this
       band has something to show or the pages run out */
    function fetchPage(slug, page, skel, list) {
      pageData(slug, page).then(function (data) {
        if (state.slug !== slug) return;
        state.page = page;
        var rows = (data.videos || []).filter(function (v) {
          return v[3] !== 0 && !bad()[v[0]] && inBand(seconds(v[2]));
        });
        state.shown += rows.length;
        rows.forEach(function (v) {
          if (!(v[4] > 0) && !list.querySelector('.vid-split')) list.appendChild(splitLine());
          list.appendChild(videoCard(v));
        });
        var pages = state.pages || Math.ceil(((state.meta && state.meta.total) || 0) /
          ((state.meta && state.meta.chunk) || 60));
        if (!rows.length && page < Math.max(pages, page + 1) && page < 500) {
          fetchPage(slug, page + 1, skel, list);
          return;
        }
        if (skel && skel.parentNode) skel.remove();
        if (!state.shown) emptyOrError(slug);
        addMore(slug, page, list);
      }).catch(function () {
        if (skel && skel.parentNode) skel.remove();
        if (state.slug !== slug) return;
        if (page === 1) emptyOrError(slug);
        else {
          var b = MOUNT.querySelector('.vid-more');
          if (b) b.remove();
        }
      });
    }

    function emptyOrError(slug) {
      if (MOUNT.querySelector('.vid-note')) return;
      var note = attr(el('div', 'vid-note'), cfg.emptyAr, cfg.emptyEn);
      MOUNT.appendChild(note);
      linkChannel(note, slug);
      fillText();
    }

    function linkChannel(host, slug) {
      var a = document.createElement('a');
      a.href = 'https://www.youtube.com/@' + slug;
      a.target = '_blank'; a.rel = 'noopener';
      a.textContent = t('افتح يوتيوب', 'Open YouTube');
      host.appendChild(document.createTextNode(' '));
      host.appendChild(a);
    }

    function addMore(slug, page, list) {
      var old = MOUNT.querySelector('.vid-more');
      if (old) old.remove();
      if (!state.pages || page >= state.pages) return;
      var b = attr(el('button', 'vid-more'), 'شوف المزيد', 'Show more');
      b.type = 'button';
      b.addEventListener('click', function () {
        b.disabled = true;
        b.textContent = t('بيتحمّل…', 'Loading…');
        fetchPage(slug, page + 1, null, list);
      });
      MOUNT.appendChild(b);
    }

    function videoCard(v) {
      var card = el('div', 'vid-item');
      card.setAttribute('role', 'button');
      card.tabIndex = 0;
      card.setAttribute('data-vid', v[0]);
      card.setAttribute('data-dur', v[2] || '');
      card.setAttribute('data-title', v[1] || '');
      fillCard(card);
      card.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('.vid-expand,.vid-fsbtn')) return;
        play(card);
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          play(card);
        }
      });
      return card;
    }

    /* YouTube gives no date for a Short older than the channel feed reaches, so
       those clips are shown after the dated ones and this says so */
    function splitLine() {
      return attr(el('div', 'vid-split'),
        'مقاطع من غير تاريخ نزول، بعد الأحدث',
        'Clips YouTube gives no publish date for, after the newest');
    }

    /* in the mixed feed each card says whose clip it is */
    function prow(card) {
      var slug = card.getAttribute('data-slug');
      if (!slug) return;
      var p = person(slug);
      var top = el('span', 'vid-prow');
      top.appendChild(avatar(slug, 26));
      top.appendChild(attr(el('span', 'vid-pname'), p ? p[1] : '', p ? p[2] : ''));
      card.appendChild(top);
    }

    /* the card as it looks before anyone plays it: thumbnail, length, title */
    function fillCard(card) {
      var id = card.getAttribute('data-vid');
      var dur = card.getAttribute('data-dur');
      var slug = card.getAttribute('data-slug');
      card.textContent = '';
      prow(card);
      var thumb = el('span', 'vid-thumb');
      var img = el('img');
      img.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
      img.alt = '';
      img.loading = 'lazy'; img.decoding = 'async'; img.width = 320; img.height = 180;
      thumb.appendChild(img);
      if (dur) thumb.appendChild(el('span', 'dur', dur));
      thumb.appendChild(el('span', 'play', '<i><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8.4 5.2v13.6L19 12 8.4 5.2Z" fill="currentColor"/></svg></i>'));
      if (cfg.band === 'short') thumb.appendChild(expandButton(card));
      card.appendChild(thumb);
      card.appendChild(el('span', 'vid-title', escapeHtml(card.getAttribute('data-title'))));
    }

    /* ---------- the clip filling the screen ---------- */
    function expandButton(card) {
      var b = el('button', 'vid-expand',
        '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">' +
        '<path d="M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5" fill="none" ' +
        'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" ' +
        'stroke-linejoin="round"/></svg>');
      b.type = 'button';
      b.setAttribute('data-ar-label', 'ملء الشاشة');
      b.setAttribute('data-en-label', 'Full screen');
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        expand(card);
      });
      return b;
    }

    /* ---------- the run of clips that fills the screen ---------- */
    var CLOSE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' +
      '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" ' +
      'stroke-width="2.2" stroke-linecap="round"/></svg>';

    /* Full screen is a vertical run of clips, one per screen: swipe on a phone
       or scroll the wheel on a desktop and the next clip arrives. The clip that
       leaves the screen stops, the one that arrives starts. The X, Escape and
       the browser back gesture all close it. */
    function expand(card) {
      if (state.full) return;
      if (card.classList.contains('is-open')) closePlayer(card);
      var list = siblings(card);
      var at = Math.max(0, list.indexOf(card));

      var box = el('div', 'vid-fs');
      var slides = el('div', 'vid-fsslides');
      slides.tabIndex = -1;
      box.appendChild(slides);
      var shut = el('button', 'vid-fsbtn vid-fsclose', CLOSE_ICON);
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
      document.documentElement.classList.add('vid-locked');
      try { history.pushState({ vidfs: 1 }, ''); } catch (err) {}
      slides.scrollTop = at * slides.clientHeight;
      slides.addEventListener('scroll', onFullScroll);
      slides.focus({ preventScroll: true });
      fillText(box);
    }

    function slideFor(card, active) {
      var s = el('section', 'vid-fsslide');
      s.setAttribute('data-vid', card.getAttribute('data-vid'));
      var head = el('div', 'vid-fshead');
      var slug = card.getAttribute('data-slug');
      var who = person(slug);
      if (who) {
        var row = el('div', 'vid-fswho');
        row.appendChild(avatar(slug, 26));
        row.appendChild(attr(el('span', 'vid-fsname'), who[1], who[2]));
        head.appendChild(row);
      }
      var t = el('p', 'vid-fstitle', escapeHtml(card.getAttribute('data-title') || ''));
      t.setAttribute('dir', 'auto');
      head.appendChild(t);
      s.appendChild(head);
      s.appendChild(el('div', 'vid-fsplayer'));
      if (active) startSlide(s);
      return s;
    }

    function startSlide(s) {
      if (!s || s.__player) return;
      if (!s.__node) {
        var holder = s.querySelector('.vid-fsplayer');
        if (!holder) return;
        s.__node = el('div');
        holder.appendChild(s.__node);
      }
      var id = s.getAttribute('data-vid');
      function build() {
        if (!window.YT || !window.YT.Player) return false;
        try {
          s.__player = new window.YT.Player(s.__node, {
            host: 'https://www.youtube-nocookie.com',
            videoId: id,
            playerVars: {
              autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1,
              origin: location.origin
            },
            events: {
              onReady: function (e) {
                keepSound(e.target, s);
                try { if (e.target.playVideo) e.target.playVideo(); } catch (err) {}
              },
              onStateChange: function (e) {
                if (e.data === 1) { unmute(e.target); }
              }
            }
          });
          PLAYERS.push(s.__player);
          startNow(s.__player);
          return true;
        } catch (err) { return false; }
      }
      if (!build()) {
        plainSlide(s, id);
        try { loadYT().catch(function () {}); } catch (err) {}
      }
    }

    function plainSlide(s, id) {
      if (!s || !s.__node || s.__node.querySelector('iframe')) return;
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id +
        '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
      f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
      f.setAttribute('allowfullscreen', '');
      f.setAttribute('referrerpolicy', 'origin');
      s.__node.appendChild(f);
    }

    function stopSlide(s) {
      if (!s) return;
      if (s.__player && s.__player.destroy) {
        try { s.__player.destroy(); } catch (err) {}
      }
      s.__player = null;
      if (s.__node) s.__node.textContent = '';
    }

    /* The player mutes itself when it is not sure a tap happened. The visitor
       asked for sound on the first clip, so ask for it back as soon as the
       player answers. */
    function unmute(player) {
      try {
        if (player.unMute) player.unMute();
        if (player.setVolume) player.setVolume(100);
      } catch (err) {}
      return isSilent(player);
    }

    function isSilent(player) {
      try { return !!(player && player.isMuted && player.isMuted()); }
      catch (err) { return false; }
    }

    /* Everything that has to happen inside the tap happens here, in one
       synchronous block: no promise, no timer and no onReady callback between
       the gesture and playVideo(). A phone drops a call that lands one tick
       later, silently, and the clip then stays muted for good. */
    function startNow(p) {
      try { if (p.unMute) p.unMute(); } catch (e) {}
      try { if (p.setVolume) p.setVolume(100); } catch (e) {}
      try { if (p.playVideo) p.playVideo(); } catch (e) {}
    }

    /* Keep asking for sound: on ready, on every state change, and twice more a
       moment later. When the browser still holds it muted, the visitor gets a
       «الصوت» control; one tap on it is remembered for the visit and every
       later clip starts with sound, so it is one tap per visit. */
    function keepSound(player, host) {
      unmute(player);
      setTimeout(function () { unmute(player); }, 400);
      /* silent check: when the unmute worked the visitor never sees anything */
      setTimeout(function () {
        if (unmute(player)) soundButton(player, host);
      }, 1500);
    }

    function soundButton(player, host) {
      if (!host) return null;
      var b = host.querySelector('.vid-sound');
      if (!b) {
        b = el('button', 'vid-sound');
        b.type = 'button';
        b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">' +
          '<path d="M4 9h3l4-3v12l-4-3H4V9Zm11.5 1a3.5 3.5 0 0 1 0 4" fill="none" ' +
          'stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
        b.appendChild(attr(el('span'), 'الصوت', 'Sound'));
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          e.preventDefault();
          soundRemember();
          for (var i = 0; i < PLAYERS.length; i++) unmute(PLAYERS[i]);
          unmute(player);
          try { if (player.playVideo) player.playVideo(); } catch (err) {}
          var all = document.querySelectorAll('.vid-sound');
          for (var j = 0; j < all.length; j++) {
            if (all[j].parentNode) all[j].parentNode.removeChild(all[j]);
          }
        });
        host.appendChild(b);
        fillText(host);
      }
      return b;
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
        var cards = [].slice.call(f.grid.querySelectorAll('.vid-item'));
        if (cards.length <= kids.length && state.feedShown < state.feed.length) {
          moreFeed(f.grid, f.grid.parentNode);
          cards = [].slice.call(f.grid.querySelectorAll('.vid-item'));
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
      document.documentElement.classList.remove('vid-locked');
      if (useHistory === true) {
        try { if (history.state && history.state.vidfs) history.back(); } catch (err) {}
      }
    }

    function siblings(card) {
      var grid = card.parentNode;
      if (!grid) return [card];
      return [].slice.call(grid.querySelectorAll('.vid-item'));
    }

    /* ---------- playing ---------- */
    function play(card) {
      var id = card.getAttribute('data-vid');
      if (card.classList.contains('is-open')) return;
      if (state.open && state.open !== card) closePlayer(state.open);
      card.classList.add('is-open');
      card.textContent = '';
      prow(card);
      var frame = el('div', 'vid-frame');
      var veil = el('div', 'vid-veil');
      var vimg = el('img');
      vimg.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
      vimg.alt = ''; vimg.width = 320; vimg.height = 180;
      veil.appendChild(vimg);
      veil.appendChild(el('span', 'vid-spin'));
      frame.appendChild(veil);
      var holder = el('div');
      holder.id = 'ytp-' + cfg.band + '-' + id;
      frame.appendChild(holder);
      card.appendChild(frame);
      /* the icon on the thumbnail goes with the thumbnail, so the player gets
         its own: once a clip is running the visitor can still fill the screen */
      if (cfg.band === 'short') frame.appendChild(expandButton(card));
      card.appendChild(el('span', 'vid-title', escapeHtml(card.getAttribute('data-title'))));
      state.open = card;

      /* The frame stays under the thumbnail until the player reports that it is
         really playing. A video whose owner disabled embedding paints YouTube's
         "watch it on YouTube" screen inside the frame before the API reports the
         error; the veil means that screen is never what the visitor sees. */
      var revealed = false;
      function reveal() {
        if (revealed) return;
        revealed = true;
        if (veil.parentNode) veil.parentNode.removeChild(veil);
      }
      /* if the browser blocks autoplay the player waits on a tap, and the visitor
         still needs to see it, so the veil gives up after a few seconds */
      var guard = setTimeout(reveal, 6000);
      card.__guard = guard;

      /* the player is built by YouTube's own API, which is the only thing that
         reports "this video will not play here" (101/150) instead of leaving a
         dead frame. If the API never arrives, a plain iframe still plays. */
      var built = false;
      function build() {
        if (built || !window.YT || !window.YT.Player) return false;
        built = true;
        try {
          var cp = new window.YT.Player(holder.id, {
            host: 'https://www.youtube-nocookie.com',
            videoId: id,
            playerVars: {
              autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1,
              origin: location.origin
            },
            events: {
              onReady: function (e) {
                keepSound(e.target, card);
                try { if (e.target.playVideo) e.target.playVideo(); } catch (err) {}
              },
              onStateChange: function (e) {
                if (e.data === 1 || e.data === 3) {
                  clearTimeout(guard);
                  reveal();
                  if (e.data === 1) { unmute(e.target); }
                }
              },
              onError: function (e) {
                if ([2, 5, 100, 101, 150].indexOf(e.data) < 0) return;
                clearTimeout(guard);
                markBad(id);
                collapse();
                if (card.parentNode) card.remove();
                if (state.open === card) state.open = null;
                if (!MOUNT.querySelector('.vid-note')) {
                  MOUNT.appendChild(attr(el('div', 'vid-note'),
                    'الفيديو ده مش بيشتغل جوه الصفحة، فاتشال من القائمة.',
                    'That video does not play inside the page, so it was removed from the list.'));
                }
              }
            }
          });
          PLAYERS.push(cp);
          startNow(cp);
          return true;
        } catch (err) {
          built = false;
          return false;
        }
      }
      /* This runs inside the tap that opened the card. When the API is already
         there the player is built and asked to play before this handler
         returns. When it is not, a plain iframe made right here plays with
         sound, which waiting for the API would lose. */
      if (!build()) {
        plainFrame(holder, id, reveal);
        try { loadYT().catch(function () {}); } catch (err) {}
      }
    }

    function plainFrame(holder, id, reveal) {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id +
        '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.allowFullscreen = true;
      f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      holder.textContent = '';
      holder.appendChild(f);
      if (reveal) reveal();
    }

    function closePlayer(card) {
      if (!card) return;
      collapse();
      if (card.__guard) { clearTimeout(card.__guard); card.__guard = null; }
      card.classList.remove('is-open');
      fillCard(card);
      if (state.open === card) state.open = null;
    }

    function fillText(host) {
      var scope = host || MOUNT;
      var nodes = scope.querySelectorAll('[data-ar]');
      for (var i = 0; i < nodes.length; i++) {
        var v = nodes[i].getAttribute('data-' + lang());
        if (v != null && nodes[i].textContent !== v) nodes[i].textContent = v;
      }
      var labelled = scope.querySelectorAll('[data-ar-label]');
      for (var j = 0; j < labelled.length; j++) {
        var a = labelled[j].getAttribute('data-' + lang() + '-label');
        if (a) labelled[j].setAttribute('aria-label', a);
      }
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

    var box = document.getElementById(cfg.section);
    if (box) box.hidden = false;
    /* the tab and the panel ship hidden; they appear once this file runs */
    var tab = document.getElementById(cfg.tab);
    if (tab) tab.hidden = false;

    /* Load the player API as early as the page allows. Building the player
       inside the tap is what makes a phone allow sound on the first clip, so
       the API has to be there before the tap, not fetched after it. */
    function preload() { try { loadYT().catch(function () {}); } catch (err) {} }
    preload();
    setTimeout(preload, 1200);
    setTimeout(preload, 4000);
    window.addEventListener('load', preload);
    if (tab) tab.addEventListener('click', preload, true);
    if (box) box.addEventListener('pointerdown', preload, { once: true, passive: true });
    document.addEventListener('pointerdown', preload, { once: true, passive: true });

    return {
      mount: MOUNT,
      fillText: fillText,
      renderFeed: renderFeed
    };
  }

  /* the iframe player API, loaded once, and only when someone plays something */
  var ytReady = null;
  function loadYT() {
    if (ytReady) return ytReady;
    ytReady = new Promise(function (resolve, reject) {
      if (window.YT && window.YT.Player) return resolve();
      var done = false;
      /* If YouTube's script is blocked or just slow, a plain iframe plays the
         clip instead, so the card must never sit on a black frame waiting. */
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        ytReady = null;
        reject(new Error('api slow'));
      }, 5000);
      var prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (typeof prev === 'function') { try { prev(); } catch (e) {} }
        resolve();
      };
      /* a retry after a slow load must not add a second copy of the API */
      if (document.querySelector('script[src*="iframe_api"]')) return;
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        ytReady = null;
        reject(new Error('api blocked'));
      };
      document.head.appendChild(s);
    });
    return ytReady;
  }

  var lectures = section({
    mount: 'videos-mount', section: 'videos', tab: 'tab-serm', band: 'long',
    feed: '/videos/feed-long.json',
    titleAr: 'الخطب والمحاضرات', titleEn: 'Sermons and lectures',
    feedHintAr: 'محاضرات الشيوخ كلها مع بعض، الأحدث الأول', feedHintEn: 'Everyone\'s lectures together, newest first',
    hintAr: 'اضغط على الاسم تشوف محاضراته وخطبه', hintEn: 'Tap a name to see their lectures',
    noteAr: 'المحاضرات والخطب من ١٥ دقيقة وأكثر', noteEn: 'Lectures and sermons of 15 minutes and up',
    emptyAr: 'مفيش محاضرات من ١٥ دقيقة على قناته لحد دلوقتي.',
    emptyEn: 'Nothing of 15 minutes or more on the channel yet.'
  });

  var reels = section({
    mount: 'reels-mount', section: 'reels', tab: 'tab-reels', band: 'short',
    feed: '/videos/feed-short.json',
    titleAr: 'ريلز يوتيوب', titleEn: 'YouTube reels',
    feedHintAr: 'مقاطع الشيوخ القصيرة كلها مع بعض، الأحدث الأول', feedHintEn: 'Everyone\'s short clips together, newest first',
    hintAr: 'اضغط على الاسم تشوف مقاطعه القصيرة', hintEn: 'Tap a name to see their short clips',
    noteAr: 'مقاطع أقل من ١٥ دقيقة', noteEn: 'Clips under 15 minutes',
    emptyAr: 'مفيش مقاطع قصيرة على قناته لحد دلوقتي.',
    emptyEn: 'No short clips on the channel yet.'
  });

  /* the panels ship hidden; the feeds load the first time a tab is opened */
  function wire(sec, panelId) {
    if (!sec) return;
    var panel = document.getElementById(panelId);
    var started = false;
    function kick() {
      if (started || !panel || panel.hidden) return;
      started = true;
      sec.renderFeed();
    }
    if (!panel) { kick(); return; }
    if (panel.hidden) {
      if (window.MutationObserver) new MutationObserver(kick).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    } else {
      kick();
    }
  }
  wire(lectures, 'panel-serm');
  wire(reels, 'panel-reels');

  /* the page swaps language in place; every label this file built carries both
     texts, so nothing has to be fetched again */
  var prevLang = window.__pvLang;
  window.__pvLang = function () {
    if (typeof prevLang === 'function') prevLang();
    if (lectures) lectures.fillText();
    if (reels) reels.fillText();
  };
})();
