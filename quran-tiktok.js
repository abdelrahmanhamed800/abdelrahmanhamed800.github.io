/* «تيك توك» — the third tab of the library page.
   Photo + name for each person whose TikTok is his own account; tap a person
   to see his clips, tap a clip to play it inside the page with TikTok's own
   player. The clip lists are built by tools/refresh_tiktok.py and stored at
   /tiktok/<slug>.json, so nothing here calls TikTok itself.
   If a list cannot be loaded the person still works: the panel falls back to
   the link to his profile on TikTok. */
(function () {
  'use strict';

  var MOUNT = document.getElementById('tiktok-mount');
  if (!MOUNT) return;

  /* slug, Arabic name, English name, TikTok handle (his own account only) */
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
    ['ibrahim-emam',        'إبراهيم إمام (الساخر الهادف)', 'Ibrahim Emam', 'eipo0o']
  ];

  var PAGE = 24;                       /* clips added per «شوف المزيد» */
  var state = { slug: null, who: null, items: [], shown: 0, open: null, cache: {} };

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
  function profileUrl(handle) { return 'https://www.tiktok.com/@' + handle; }
  function dur(sec) {
    if (!sec) return '';
    sec = Math.round(sec);
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m >= 60) return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2) + ':' + ('0' + s).slice(-2);
    return m + ':' + ('0' + s).slice(-2);
  }

  /* ---------- the list of people ---------- */
  function renderPeople() {
    MOUNT.textContent = '';
    state.slug = null; state.who = null; state.open = null;

    var head = el('div', 'tt-head');
    head.appendChild(attr(el('h2'), 'تيك توك', 'TikTok'));
    head.appendChild(attr(el('span'),
      'اضغط على الاسم تشوف مقاطعه، وتشغّلها هنا',
      'Tap a name to see their clips and play them here'));
    MOUNT.appendChild(head);

    var grid = el('div', 'tt-people');
    PEOPLE.forEach(function (p) {
      var b = el('button', 'tt-person');
      b.type = 'button';
      var av = el('span', 'av');
      var img = el('img');
      img.src = '/img/people/' + p[0] + '.jpg';
      img.alt = p[1];
      img.width = 64; img.height = 64;
      img.loading = 'lazy'; img.decoding = 'async';
      /* the letter is only a fallback for a missing photo, and it never sits
         over a face: the photo covers it */
      var ini = el('span', 'ini', p[1].charAt(0));
      av.appendChild(ini); av.appendChild(img);
      img.addEventListener('load', function () { if (ini.parentNode) ini.remove(); });
      img.addEventListener('error', function () { img.remove(); });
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
    state.slug = p[0]; state.who = p; state.shown = 0; state.open = null;
    MOUNT.textContent = '';

    var back = el('button', 'tt-back');
    back.type = 'button';
    back.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" ' +
      'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    back.appendChild(attr(el('span'), 'كل الأسماء', 'All names'));
    back.addEventListener('click', renderPeople);
    MOUNT.appendChild(back);

    var who = el('div', 'tt-who');
    var im = el('img');
    im.src = '/img/people/' + p[0] + '.jpg';
    im.alt = p[1]; im.width = 52; im.height = 52;
    im.loading = 'lazy'; im.decoding = 'async';
    im.addEventListener('error', function () { im.remove(); });
    var t = el('div', 't');
    t.appendChild(attr(el('h3'), p[1], p[2]));
    var sub = attr(el('p'), 'حسابه الرسمي على تيك توك', 'His own TikTok account');
    t.appendChild(sub);
    who.appendChild(im); who.appendChild(t);
    MOUNT.appendChild(who);

    var open = el('a', 'tt-profile');
    open.href = profileUrl(p[3]);
    open.target = '_blank';
    open.rel = 'noopener';
    open.appendChild(attr(el('span'),
      'افتح حسابه على تيك توك',
      'Open the account on TikTok'));
    open.appendChild(el('span', 'tt-arrow', '\u2197'));
    MOUNT.appendChild(open);

    var host = el('div', 'tt-host');
    MOUNT.appendChild(host);

    if (state.cache[p[0]]) { state.items = state.cache[p[0]]; drawClips(host); return; }

    host.appendChild(el('div', 'tt-skel', '<i></i><i></i><i></i><i></i>'));
    var url = '/tiktok/' + p[0] + '.json';
    var req = new XMLHttpRequest();
    req.open('GET', url, true);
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
    host.appendChild(grid);
    state.shown = 0;
    more(grid, host);
    var cnt = el('p', 'tt-count');
    cnt.setAttribute('data-ar', arNum(state.items.length) + ' مقطع');
    cnt.setAttribute('data-en', state.items.length + (state.items.length === 1 ? ' clip' : ' clips'));
    cnt.textContent = cnt.getAttribute('data-' + lang());
    host.insertBefore(cnt, grid);
    fillText();
  }

  function more(grid, host) {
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
      b.addEventListener('click', function () { more(grid, host); });
      host.appendChild(b);
      fillText();
    }
  }

  /* one clip: [id, title, duration, cover] */
  function clipCard(row) {
    var id = row[0], title = row[1] || '', secs = row[2] || 0, cover = row[3] || '';
    var card = el('button', 'tt-item');
    card.type = 'button';
    card.__id = id;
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
    card.appendChild(thumb);
    if (title) card.appendChild(el('span', 'tt-title', esc(title)));
    card.addEventListener('click', function () { play(card, id, title, cover); });
    return card;
  }

  function play(card, id, title, cover) {
    if (card.classList.contains('is-open')) return;
    if (state.open && state.open !== card) close(state.open);
    state.open = card;
    card.classList.add('is-open');
    var frame = el('span', 'tt-frame');
    var veil = el('span', 'tt-veil');
    if (cover) veil.appendChild(el('img', '', ''));
    if (veil.firstChild) veil.firstChild.src = cover;
    veil.appendChild(el('span', 'tt-spin'));
    var iframe = document.createElement('iframe');
    iframe.src = 'https://www.tiktok.com/player/v1/' + id +
      '?autoplay=1&loop=0&rel=0&music_info=0&description=0&native_context_menu=0';
    iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('referrerpolicy', 'origin');
    iframe.title = title || 'TikTok';
    iframe.loading = 'lazy';
    iframe.addEventListener('load', function () {
      /* the player answers with its own UI; drop the veil shortly after */
      setTimeout(function () { if (veil.parentNode) veil.remove(); }, 350);
    });
    frame.appendChild(iframe);
    frame.appendChild(veil);
    var x = el('span', 'tt-close', '\u00d7');
    x.setAttribute('role', 'button');
    x.setAttribute('tabindex', '0');
    x.setAttribute('aria-label', lang() === 'en' ? 'Close' : '\u0627\u0642\u0641\u0644');
    x.addEventListener('click', function (e) { e.stopPropagation(); close(card); });
    x.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(card); }
    });
    frame.appendChild(x);
    var thumb = card.querySelector('.tt-thumb');
    if (thumb) thumb.parentNode.replaceChild(frame, thumb);
    setTimeout(function () { if (veil.parentNode) veil.remove(); }, 4000);
  }

  function close(card) {
    if (!card) return;
    var frame = card.querySelector('.tt-frame');
    if (frame) {
      var thumb = el('span', 'tt-thumb');
      /* rebuild the thumb from the row we still hold */
      var row = state.items.filter(function (r) { return card.__id === r[0]; })[0];
      if (row) {
        var fresh = clipCard(row);
        var freshThumb = fresh.querySelector('.tt-thumb');
        if (freshThumb) frame.parentNode.replaceChild(freshThumb, frame);
      }
    }
    card.classList.remove('is-open');
    if (state.open === card) state.open = null;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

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
    if (state.slug && state.who) {
      var who = state.who;
      openPerson(who);
    } else {
      renderPeople();
    }
    fillText();
  };

  renderPeople();
  fillText();

  /* the tab and the panel ship hidden; they appear only when there is at
     least one person with a confirmed account */
  var tab = document.getElementById('tab-tiktok');
  if (tab && PEOPLE.length) tab.hidden = false;
  var section = document.getElementById('tiktok');
  if (section) section.hidden = false;
})();
