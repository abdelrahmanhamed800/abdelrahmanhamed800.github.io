/* «الخطب والمحاضرات» — every person's own YouTube channel, played inside the page.
 *
 * Nothing here touches the network until a visitor taps a person, and nothing
 * loads a video until they tap a video. The list itself is written by the
 * refresh workflow into /videos/<person>/p1.json, p2.json, ... so the section
 * always has something to show even when YouTube is unreachable from the page.
 */
(function () {
  'use strict';

  var MOUNT = document.getElementById('videos-mount');
  if (!MOUNT) return;

  /* slug, Arabic name, English name */
  var PEOPLE = [
    ['islam-sobhi',        'إسلام صبحي',          'Islam Sobhi'],
    ['mustafa-hosny',      'مصطفى حسني',          'Mustafa Hosny'],
    ['hazem-shouman',      'حازم شومان',          'Hazem Shouman'],
    ['mohamed-hassan',     'محمد حسان',           'Mohamed Hassan'],
    ['gaber-baghdadi',     'جابر بغدادي',         'Gaber Baghdadi'],
    ['amr-khaled',         'عمرو خالد',           'Amr Khaled'],
    ['alaa-hamed',         'علاء حامد',           'Alaa Hamed'],
    ['shaarawi',           'محمد متولي الشعراوي', 'Mohamed El-Shaarawi'],
    ['abdullah-rushdy',    'عبد الله رشدي',       'Abdullah Rushdy'],
    ['amjad-samir',        'أمجد سمير',           'Amjad Samir'],
    ['samir-moustafa',     'سمير مصطفى',          'Samir Moustafa'],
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

  var BAD_KEY = 'ah-vid-bad';          /* videos that refused to play here */
  var state = { slug: null, page: 0, pages: 0, total: 0, meta: null, items: [], open: null };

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

  /* ---------- the list of people ---------- */
  function renderPeople() {
    MOUNT.textContent = '';
    var head = el('div', 'vid-head');
    var h = attr(el('h2'), 'الخطب والمحاضرات', 'Sermons and lectures');
    var sub = attr(el('span'), 'اضغط على الاسم تشوف كل فيديوهاته', 'Tap a name to see all their videos');
    head.appendChild(h); head.appendChild(sub);

    var grid = el('div', 'vid-people');
    PEOPLE.forEach(function (p) {
      var b = el('button', 'vid-person');
      b.type = 'button';
      var av = el('span', 'av');
      var img = el('img');
      img.src = '/img/people/' + p[0] + '.jpg';
      img.alt = p[1];
      img.width = 64; img.height = 64;
      img.loading = 'lazy'; img.decoding = 'async';
      var ini = el('span', 'ini', p[1].charAt(0));
      av.appendChild(ini); av.appendChild(img);
      img.addEventListener('load', function () { if (ini.parentNode) ini.remove(); });
      img.addEventListener('error', function () { img.remove(); });
      var nm = attr(el('span', 'nm'), p[1], p[2]);
      b.appendChild(av); b.appendChild(nm);
      b.addEventListener('click', function () { openPerson(p); });
      grid.appendChild(b);
    });

    MOUNT.appendChild(head);
    MOUNT.appendChild(grid);
  }

  /* ---------- one person ---------- */
  function openPerson(p) {
    state.slug = p[0]; state.page = 0; state.pages = 0; state.total = 0;
    state.meta = null; state.items = []; state.open = null;

    MOUNT.textContent = '';
    var back = attr(el('button', 'vid-back'), 'رجوع للقائمة', 'Back to the list');
    back.type = 'button';
    back.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    back.appendChild(document.createTextNode(t('رجوع للقائمة', 'Back to the list')));
    back.addEventListener('click', renderPeople);
    MOUNT.appendChild(back);

    var who = el('div', 'vid-who');
    var im = el('img');
    im.src = '/img/people/' + p[0] + '.jpg';
    im.alt = p[1]; im.width = 52; im.height = 52;
    im.loading = 'lazy'; im.decoding = 'async';
    who.appendChild(im);
    var box = el('div', 't');
    box.appendChild(attr(el('h3'), p[1], p[2]));
    var line = attr(el('p'), 'بيتحمّل من قناته الرسمية على يوتيوب', 'Loaded from their own YouTube channel');
    var extra = el('span', 'vid-extra');
    box.appendChild(line);
    box.appendChild(extra);
    who.appendChild(box);
    MOUNT.appendChild(who);

    var list = el('div', 'vid-grid');
    list.id = 'vid-list';
    var skel = el('div', 'vid-skel', '<i></i><i></i><i></i><i></i><i></i><i></i>');
    MOUNT.appendChild(skel);
    MOUNT.appendChild(list);
    fillText();

    fetchPage(p[0], 1, skel, list, extra, who);
  }

  function fetchPage(slug, page, skel, list, extra, who) {
    fetch('/videos/' + slug + '/p' + page + '.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        if (state.slug !== slug) return;
        if (skel && skel.parentNode) skel.remove();
        state.page = page;
        var vids = (data.videos || []).filter(function (v) { return v[3] !== 0 && !bad()[v[0]]; });
        state.items = state.items.concat(vids);
        vids.forEach(function (v) { list.appendChild(videoCard(v)); });
        if (page === 1) loadMeta(slug, who, extra, list);
        addMore(slug, page, list);
      })
      .catch(function () {
        if (skel && skel.parentNode) skel.remove();
        if (page === 1) {
          var note = attr(el('div', 'vid-note'),
            'قائمة الفيديوهات مش متاحة دلوقتي. جرّب تاني بعد شوية، أو شوف القناة على يوتيوب.',
            'The video list is unavailable right now. Try again in a moment, or open the channel on YouTube.');
          MOUNT.appendChild(note);
          linkChannel(note, slug);
        } else {
          var b = MOUNT.querySelector('.vid-more');
          if (b) { b.remove(); }
        }
      });
  }

  function loadMeta(slug, who, extra, list) {
    fetch('/videos/' + slug + '/index.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (m) {
        if (state.slug !== slug) return;
        state.meta = m; state.total = m.total || 0; state.pages = Math.ceil((m.total || 0) / (m.chunk || 60));
        if (extra && extra.parentNode) {
          extra.textContent = '';
          if (m.total) {
            /* both spellings live on the node, so the page's own language switch
               and this section's fillText translate it like every other label */
            var cnt = el('span', 'vid-count');
            cnt.setAttribute('data-ar', arNumIn(m.total, 'ar') + ' فيديو');
            cnt.setAttribute('data-en', m.total + ' videos');
            cnt.textContent = cnt.getAttribute('data-' + lang());
            extra.appendChild(cnt);
          }
          if (m.channel) {
            if (m.total) extra.appendChild(document.createTextNode(' · '));
            var a = document.createElement('a');
            a.href = m.channel; a.target = '_blank'; a.rel = 'noopener';
            a.setAttribute('data-ar', 'كل الفيديوهات على القناة');
            a.setAttribute('data-en', 'All videos on the channel');
            a.textContent = a.getAttribute('data-' + lang());
            extra.appendChild(a);
          }
        }
        if (list) addMore(slug, state.page, list, true);
      })
      .catch(function () {});
  }

  function linkChannel(host, slug) {
    var a = document.createElement('a');
    a.href = 'https://www.youtube.com/@' + slug;
    a.target = '_blank'; a.rel = 'noopener';
    a.textContent = t('افتح يوتيوب', 'Open YouTube');
    host.appendChild(document.createTextNode(' '));
    host.appendChild(a);
  }

  function addMore(slug, page, list, replace) {
    var old = MOUNT.querySelector('.vid-more');
    if (old) old.remove();
    if (!state.pages) return;
    if (page >= state.pages) return;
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
    var card = el('button', 'vid-item');
    card.type = 'button';
    card.setAttribute('data-vid', v[0]);
    card.setAttribute('data-dur', v[2] || '');
    card.setAttribute('data-title', v[1] || '');
    fillCard(card);
    card.addEventListener('click', function () { play(card); });
    return card;
  }

  /* the card as it looks before anyone plays it: thumbnail, length, title */
  function fillCard(card) {
    var id = card.getAttribute('data-vid');
    var dur = card.getAttribute('data-dur');
    card.textContent = '';
    var thumb = el('span', 'vid-thumb');
    var img = el('img');
    img.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
    img.alt = '';
    img.loading = 'lazy'; img.decoding = 'async'; img.width = 320; img.height = 180;
    thumb.appendChild(img);
    if (dur) thumb.appendChild(el('span', 'dur', dur));
    thumb.appendChild(el('span', 'play', '<i><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8.4 5.2v13.6L19 12 8.4 5.2Z" fill="currentColor"/></svg></i>'));
    card.appendChild(thumb);
    card.appendChild(el('span', 'vid-title', escapeHtml(card.getAttribute('data-title'))));
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- playing ---------- */
  function play(card) {
    var id = card.getAttribute('data-vid');
    if (card.classList.contains('is-open')) return;
    if (state.open && state.open !== card) closePlayer(state.open);
    card.classList.add('is-open');
    card.textContent = '';
    var frame = el('div', 'vid-frame');
    var veil = el('div', 'vid-veil');
    var vimg = el('img');
    vimg.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
    vimg.alt = ''; vimg.width = 320; vimg.height = 180;
    veil.appendChild(vimg);
    veil.appendChild(el('span', 'vid-spin'));
    frame.appendChild(veil);
    var holder = el('div');
    holder.id = 'ytp-' + id;
    frame.appendChild(holder);
    card.appendChild(frame);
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
    var guard = setTimeout(reveal, 3000);
    card.__guard = guard;

    /* the player is built by YouTube's own API, which is the only thing that
       reports "this video will not play here" (101/150) instead of leaving a
       dead frame. If the API never arrives, a plain iframe still plays. */
    loadYT().then(function () {
      if (!document.getElementById(holder.id) || !window.YT || !window.YT.Player) {
        return plainFrame(holder, id, reveal);
      }
      try {
        new window.YT.Player(holder.id, {
          host: 'https://www.youtube-nocookie.com',
          videoId: id,
          playerVars: {
            autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1,
            origin: location.origin
          },
          events: {
            onStateChange: function (e) {
              if (e.data === 1 || e.data === 3) { clearTimeout(guard); reveal(); }
            },
            onError: function (e) {
              if ([2, 5, 100, 101, 150].indexOf(e.data) < 0) return;
              clearTimeout(guard);
              markBad(id);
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
      } catch (err) {
        plainFrame(holder, id, reveal);
      }
    }, function () { plainFrame(holder, id, reveal); });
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
    /* no API to ask, so the frame has to show itself */
    if (reveal) reveal();
  }

  /* the iframe player API, loaded once, and only when someone plays something */
  var ytReady = null;
  function loadYT() {
    if (ytReady) return ytReady;
    ytReady = new Promise(function (resolve, reject) {
      if (window.YT && window.YT.Player) return resolve();
      var prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof prev === 'function') { try { prev(); } catch (e) {} }
        resolve();
      };
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = function () { ytReady = null; reject(new Error('api blocked')); };
      document.head.appendChild(s);
    });
    return ytReady;
  }

  function closePlayer(card) {
    if (!card) return;
    if (card.__guard) { clearTimeout(card.__guard); card.__guard = null; }
    card.classList.remove('is-open');
    fillCard(card);
    if (state.open === card) state.open = null;
  }

  /* the page swaps text on [data-ar]/[data-en] itself; only our own
     generated strings need a nudge */
  /* The page fills every [data-ar] element once at load, before this section
     exists, and again only when the language is switched. Labels built later
     would stay empty, so fill them here on every build and after a switch. */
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
    if (!state.slug) renderPeople();
    fillText();
  };

  renderPeople();
  fillText();
  var section = document.getElementById('videos');
  if (section) section.hidden = false;
})();
