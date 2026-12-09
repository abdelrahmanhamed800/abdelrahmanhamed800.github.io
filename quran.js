/* Quran player for the whole site: one pill + panel, shared by every page. */
(function () {
    'use strict';

    var BASE = 'https://cdn.mp3quran.net/audio/islam-sobhi/r1/';
    // mp3quran's set for him is missing five surahs and its 109/112 files are damaged
    // (109 has an artefact in the first seconds, 112 is cut before the first word).
    // These are his recordings from way2quran's Islam Sobhi page: full surahs with his basmala.
    var ALT = {
        37: 'https://media.way2quran.com/islam-sobhi/hafs-an-asim/037.mp3',
        39: 'https://media.way2quran.com/islam-sobhi/hafs-an-asim/039.mp3',
        40: 'https://media.way2quran.com/islam-sobhi/hafs-an-asim/040.mp3',
        45: 'https://media.way2quran.com/islam-sobhi/hafs-an-asim/045.mp3',
        65: 'https://media.way2quran.com/islam-sobhi/hafs-an-asim/065.mp3',
        109: 'https://media.way2quran.com/islam-sobhi/hafs-an-asim/109.mp3',
        112: 'https://media.way2quran.com/islam-sobhi/hafs-an-asim/112.mp3'
    };
    // Second reciter: Ahmed Abdel Razek Nasr. way2quran's page names him and its files are the
    // same recordings as his own site (matching durations and audio). His 001 there is not
    // al-Fatiha, so Fatiha comes from his own site.
    var NASR_BASE = 'https://media.way2quran.com/ahmed-nasr/hafs-an-asim/';
    var NASR_ALT = { 1: 'https://pub-099e6da140c84cee965d03954f5825d3.r2.dev/surah-001.mp3' };
    var RECITERS = [
        { id: 'sobhi', ar: 'إسلام صبحي', en: 'Islam Sobhi', base: BASE, alt: ALT },
        { id: 'nasr', ar: 'أحمد عبد الرازق', en: 'Ahmed Abdel Razek', base: NASR_BASE, alt: NASR_ALT },
        // Yasser Al-Dosari and Muhammad Al-Luhaidan: mp3quran's murattal sets, all 114 surahs each.
        { id: 'dosari', ar: 'ياسر الدوسري', en: 'Yasser Al-Dosari', base: 'https://cdn.mp3quran.net/audio/yasser-dosari/r1/', alt: {} },
        { id: 'luhaidan', ar: 'محمد اللحيدان', en: 'Muhammad Al-Luhaidan', base: 'https://cdn.mp3quran.net/audio/muhammad-luhaidan/r1/', alt: {} },
        // Added December 2026: mp3quran murattal sets, all 114 surahs each, every file checked.
        { id: 'minshawi', ar: 'محمد صديق المنشاوي', en: 'Muhammad Al-Minshawi', base: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/', alt: {} },
        { id: 'alafasy', ar: 'مشاري راشد العفاسي', en: 'Mishary Rashid Alafasy', base: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/', alt: {} },
        { id: 'qatami', ar: 'ناصر القطامي', en: 'Nasser Al-Qatami', base: 'https://cdn.mp3quran.net/audio/nasser-qatami/r1/', alt: {} },
        { id: 'juhani', ar: 'عبد الله الجهني', en: 'Abdullah Al-Juhani', base: 'https://cdn.mp3quran.net/audio/abdullah-juhani/r1/', alt: {} },
        // way2quran sets (same host and path shape as Ahmed Abdel Razek above).
        // Ahmed Kaseb's 099 is stored as 99.mp3 without the leading zero.
        { id: 'kaseb', ar: 'أحمد كاسب', en: 'Ahmed Kaseb', base: 'https://media.way2quran.com/ahmed-kaseb/hafs-an-asim/', alt: { 99: 'https://media.way2quran.com/ahmed-kaseb/hafs-an-asim/99.mp3' } },
        { id: 'abadh', ar: 'محمد عبادة', en: 'Muhammad Abadh', base: 'https://media.way2quran.com/muhammad-abadh/hafs-an-asim/', alt: {} },
        { id: 'mutairi', ar: 'سليمان عبيد المطيري', en: 'Salman Obaid Al-Mutairi', base: 'https://media.way2quran.com/salman-obaid-al-mutairi/hafs-an-asim/', alt: {} }
    ];
    var STORE = 'quran.state';
    var DEFAULT_SURAH = 55;
    var MISSING = {};

    var ALL = [
  [1, "الفاتحة"],
  [2, "البقرة"],
  [3, "آل عمران"],
  [4, "النساء"],
  [5, "المائدة"],
  [6, "الأنعام"],
  [7, "الأعراف"],
  [8, "الأنفال"],
  [9, "التوبة"],
  [10, "يونس"],
  [11, "هود"],
  [12, "يوسف"],
  [13, "الرعد"],
  [14, "إبراهيم"],
  [15, "الحجر"],
  [16, "النحل"],
  [17, "الإسراء"],
  [18, "الكهف"],
  [19, "مريم"],
  [20, "طه"],
  [21, "الأنبياء"],
  [22, "الحج"],
  [23, "المؤمنون"],
  [24, "النور"],
  [25, "الفرقان"],
  [26, "الشعراء"],
  [27, "النمل"],
  [28, "القصص"],
  [29, "العنكبوت"],
  [30, "الروم"],
  [31, "لقمان"],
  [32, "السجدة"],
  [33, "الأحزاب"],
  [34, "سبأ"],
  [35, "فاطر"],
  [36, "يس"],
  [37, "الصافات"],
  [38, "ص"],
  [39, "الزمر"],
  [40, "غافر"],
  [41, "فصلت"],
  [42, "الشورى"],
  [43, "الزخرف"],
  [44, "الدّخان"],
  [45, "الجاثية"],
  [46, "الأحقاف"],
  [47, "محمد"],
  [48, "الفتح"],
  [49, "الحجرات"],
  [50, "ق"],
  [51, "الذاريات"],
  [52, "الطور"],
  [53, "النجم"],
  [54, "القمر"],
  [55, "الرحمن"],
  [56, "الواقعة"],
  [57, "الحديد"],
  [58, "المجادلة"],
  [59, "الحشر"],
  [60, "الممتحنة"],
  [61, "الصف"],
  [62, "الجمعة"],
  [63, "المنافقون"],
  [64, "التغابن"],
  [65, "الطلاق"],
  [66, "التحريم"],
  [67, "الملك"],
  [68, "القلم"],
  [69, "الحاقة"],
  [70, "المعارج"],
  [71, "نوح"],
  [72, "الجن"],
  [73, "المزمل"],
  [74, "المدثر"],
  [75, "القيامة"],
  [76, "الإنسان"],
  [77, "المرسلات"],
  [78, "النبأ"],
  [79, "النازعات"],
  [80, "عبس"],
  [81, "التكوير"],
  [82, "الإنفطار"],
  [83, "المطففين"],
  [84, "الإنشقاق"],
  [85, "البروج"],
  [86, "الطارق"],
  [87, "الأعلى"],
  [88, "الغاشية"],
  [89, "الفجر"],
  [90, "البلد"],
  [91, "الشمس"],
  [92, "الليل"],
  [93, "الضحى"],
  [94, "الشرح"],
  [95, "التين"],
  [96, "العلق"],
  [97, "القدر"],
  [98, "البينة"],
  [99, "الزلزلة"],
  [100, "العاديات"],
  [101, "القارعة"],
  [102, "التكاثر"],
  [103, "العصر"],
  [104, "الهمزة"],
  [105, "الفيل"],
  [106, "قريش"],
  [107, "الماعون"],
  [108, "الكوثر"],
  [109, "الكافرون"],
  [110, "النصر"],
  [111, "المسد"],
  [112, "الإخلاص"],
  [113, "الفلق"],
  [114, "الناس"]
    ];

    var COPY = {
        ar: {
            pill: 'القرآن',
            pillLabel: 'تشغيل أو إخفاء تلاوة القرآن',
            pick: 'اختر سورة',
            search: 'ابحث باسم السورة أو رقمها',
            note: '',
            off: 'مش متاحة بصوته',
            now: function (name, who) { return 'سورة ' + name + ' · ' + who; },
            reciter: 'القارئ',
            cta: 'شغّل التلاوة',
            ctaTitle: 'القرآن الكريم بصوت إسلام صبحي',
            ctaSub: 'دوسة واحدة ويشتغل',
            close: 'إغلاق',
            load: 'بيتم التحميل…',
            loadErr: 'مش قادر يحمّل السورة، جرّب تاني.'
        },
        en: {
            pill: 'Quran',
            pillLabel: 'Play or hide the Quran recitation',
            pick: 'Choose a surah',
            search: 'Search by name or number',
            note: '',
            off: 'not in his voice',
            now: function (name, who) { return 'Surat ' + name + ' · ' + who; },
            reciter: 'Reciter',
            cta: 'Play the recitation',
            ctaTitle: 'The Quran, recited by Islam Sobhi',
            ctaSub: 'One tap and it starts',
            close: 'Close',
            load: 'Loading…',
            loadErr: 'Could not load the surah, try again.'
        }
    };

    var doc = document.documentElement;
    function lang() { return doc.lang === 'en' ? 'en' : 'ar'; }
    function copy() { return COPY[lang()]; }
    function pad(n) { return String(n).length === 1 ? '00' + n : (String(n).length === 2 ? '0' + n : String(n)); }
    function reciterOf(id) {
        for (var i = 0; i < RECITERS.length; i++) { if (RECITERS[i].id === id) return RECITERS[i]; }
        return RECITERS[0];
    }
    function reciterName() { var r = reciterOf(state.r); return lang() === 'en' ? r.en : r.ar; }
    function srcFor(n) {
        var r = reciterOf(state.r);
        return r.alt[n] || (r.base + pad(n) + '.mp3');
    }
    function nameOf(n) {
        for (var i = 0; i < ALL.length; i++) { if (ALL[i][0] === n) return ALL[i][1]; }
        return '';
    }

    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { saved = null; }

    var state = {
        r: (saved && saved.r && reciterOf(saved.r).id === saved.r) ? saved.r : RECITERS[0].id,
        n: (saved && !MISSING[saved.n] && nameOf(saved.n)) ? saved.n : DEFAULT_SURAH,
        t: (saved && typeof saved.t === 'number') ? saved.t : 0,
        p: true
    };

    var header = document.querySelector('header.bar') || document.querySelector('header');
    if (!header) return;

    var ICONS = '<svg class="i-play" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M5.6 3.4v9.2L12.4 8 5.6 3.4Z" fill="currentColor"/></svg>' +
        '<svg class="i-pause" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><rect x="4.5" y="3.4" width="2.5" height="9.2" rx="0.7" fill="currentColor"/><rect x="9" y="3.4" width="2.5" height="9.2" rx="0.7" fill="currentColor"/></svg>';

    var SPEAKER = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M3.1 6.3h2.5L9.3 3.2v9.6L5.6 9.7H3.1a0.8 0.8 0 0 1-0.8-0.8V7.1a0.8 0.8 0 0 1 0.8-0.8Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M11.5 6a3 3 0 0 1 0 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

    var pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'pill';
    pill.id = 'quran-btn';
    pill.setAttribute('aria-expanded', 'false');
    pill.setAttribute('aria-controls', 'quran');
    pill.innerHTML = ICONS + '<span class="quran-pill-text"></span>';
    header.insertBefore(pill, header.firstChild);

    var panel = document.createElement('div');
    panel.className = 'quran';
    panel.id = 'quran';
    panel.hidden = true;
    panel.innerHTML = '<div class="quran-stage" id="quran-stage">' +
        '<canvas class="quran-viz" id="quran-viz" aria-hidden="true"></canvas>' +
        '<div class="quran-glass" id="quran-glass">' +
        '<div class="quran-top">' +
        '<p class="quran-label">' + SPEAKER + '<span id="quran-now"></span></p>' +
        '<button type="button" class="quran-pick" id="quran-pick" aria-expanded="false" aria-controls="quran-list"></button>' +
        '</div>' +
        '<div class="quran-reciters" id="quran-reciters" role="group"></div>' +
        '<div class="quran-loading" id="quran-loading" hidden><span class="quran-spin" aria-hidden="true"></span><span id="quran-loading-text"></span></div>' +
        '<div class="quran-list" id="quran-list" hidden>' +
        '<input type="search" id="quran-search" class="quran-search" autocomplete="off" spellcheck="false">' +
        '<ul class="quran-surahs" id="quran-surahs"></ul>' +
        '<p class="quran-note" id="quran-note"></p>' +
        '</div>' +
        '</div>' +
        '</div>';
    header.parentNode.insertBefore(panel, header.nextSibling);

    var style = document.createElement('style');
    style.id = 'quran-style';
    style.textContent = '.quran-loading{display:flex;align-items:center;justify-content:center;gap:8px;margin:8px 0 0;font-size:13px;line-height:1.4;opacity:.8}' +
        '.quran-loading[hidden]{display:none}' +
        '.quran-spin{display:inline-block;width:13px;height:13px;border-radius:50%;border:2px solid currentColor;border-top-color:transparent;animation:quran-spin .8s linear infinite}' +
        '@keyframes quran-spin{to{transform:rotate(360deg)}}';
    document.head.appendChild(style);
    var style2 = document.createElement('style');
    style2.id = 'quran-stage-style';
    style2.textContent = '.quran{max-width:none;margin:0;padding:0}.quran[hidden]{display:none}.quran-stage{position:relative;overflow:hidden;border-radius:0;min-height:540px;background:radial-gradient(120% 92% at 50% 34%,#1d0f3c 0%,#100722 48%,#06040e 78%,#04030a 100%);border:0;box-shadow:none;--ink:#f2ecff;--ink-2:rgba(242,236,255,.78);--ink-soft:#b9acd9;--surface:rgba(255,255,255,.08);--muted:rgba(255,255,255,.05);--line:rgba(178,150,255,.24);--accent:#a78bfa;--accent-soft:rgba(167,139,250,.22);--accent-strong:#c9b6ff;color:var(--ink)}.quran-viz{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:0}.quran-glass{position:absolute;left:14px;right:14px;bottom:14px;z-index:2;display:flex;flex-direction:column;gap:8px;padding:12px 14px 14px;border-radius:18px;background:linear-gradient(180deg,rgba(52,34,92,.72),rgba(22,14,40,.86));border:1px solid rgba(190,165,255,.26);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 18px 40px -18px rgba(0,0,0,.85);backdrop-filter:blur(14px) saturate(1.2);-webkit-backdrop-filter:blur(14px) saturate(1.2);transform:perspective(760px) rotateX(26deg);transform-origin:50% 100%;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 30px 60px -26px rgba(0,0,0,.95)}.quran-glass audio{width:100%;height:38px;color-scheme:dark;border-radius:999px}.quran-stage .quran-pick{background:rgba(255,255,255,.08);border-color:rgba(190,165,255,.3);color:var(--ink)}.quran-stage .quran-chip{background:rgba(255,255,255,.06);border-color:rgba(190,165,255,.22);color:var(--ink)}.quran-stage .quran-chip.is-on{background:rgba(167,139,250,.2);border-color:rgba(167,139,250,.75);color:#fff;box-shadow:inset 0 0 0 1px rgba(167,139,250,.5),0 0 18px rgba(140,90,255,.35)}.quran-stage .quran-label{color:#cfc2f0}.quran-stage .quran-label svg{color:#b9a3ff}.quran-list{position:absolute;left:0;right:0;bottom:calc(100% + 10px);max-height:min(56vh,360px);overflow:auto;padding:10px;border-radius:16px;background:linear-gradient(180deg,rgba(44,28,82,.95),rgba(18,12,34,.97));border:1px solid rgba(190,165,255,.3);box-shadow:0 24px 60px -20px rgba(0,0,0,.9);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);transform:perspective(1100px) rotateX(-7deg);transform-origin:50% 100%}.quran-list[hidden]{display:none}.quran-search{width:100%;box-sizing:border-box;padding:9px 12px;border-radius:10px;border:1px solid rgba(190,165,255,.28);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;font-size:13px}.quran-search::placeholder{color:#a99cc9}.quran-surahs{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px}.quran-surahs li{list-style:none}.quran-surahs button{width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 12px;border-radius:10px;border:1px solid transparent;background:transparent;color:var(--ink);font:inherit;font-size:13px;text-align:start;cursor:pointer}.quran-surahs button:hover{background:rgba(255,255,255,.07)}.quran-surahs button[aria-current="true"]{background:rgba(167,139,250,.2);border-color:rgba(167,139,250,.55)}.quran-num{opacity:.6;font-variant-numeric:tabular-nums}.quran-note{color:#b9acd9}.quran.no-viz .quran-stage::after{content:"";position:absolute;left:50%;top:34%;width:min(58%,300px);aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle at 50% 50%,rgba(196,181,253,.95),rgba(139,92,246,.55) 42%,rgba(76,29,149,0) 70%);filter:blur(2px);animation:qviz-breathe 6s ease-in-out infinite}@keyframes qviz-breathe{0%,100%{opacity:.75;transform:translate(-50%,-50%) scale(1)}50%{opacity:1;transform:translate(-50%,-50%) scale(1.06)}}@media (max-width:560px){.quran{padding:0}.quran-stage{min-height:470px;border-radius:0}.quran-glass{left:8px;right:8px;bottom:8px;padding:10px 10px 12px;transform:perspective(700px) rotateX(24deg);backdrop-filter:none;-webkit-backdrop-filter:none;background:linear-gradient(180deg,rgba(52,34,92,.94),rgba(20,12,38,.97))}.quran-list{transform:perspective(900px) rotateX(-6deg);max-height:min(50vh,300px)}}@media (prefers-reduced-motion:reduce){.quran.no-viz .quran-stage::after{animation:none}}';
    document.head.appendChild(style2);

    var glass = document.getElementById('quran-glass');
    var canvas = document.getElementById('quran-viz');
    var audio = null, audioCors = null, analyser = null, actx = null;
    var nowLabel = document.getElementById('quran-now');
    var pickBtn = document.getElementById('quran-pick');
    var listBox = document.getElementById('quran-list');
    var searchBox = document.getElementById('quran-search');
    var list = document.getElementById('quran-surahs');
    list.style.gridTemplateColumns = '1fr';
    var noteEl = document.getElementById('quran-note');
    var restored = false;
    var loadingEl = document.getElementById('quran-loading');
    var loadingText = document.getElementById('quran-loading-text');

    function showLoading(msg) {
        loadingText.textContent = msg || copy().load;
        loadingEl.hidden = false;
    }
    function hideLoading() { loadingEl.hidden = true; }

    function save() {
        try {
            localStorage.setItem(STORE, JSON.stringify({
                r: state.r,
                n: state.n,
                t: Math.round(audio.currentTime || 0),
                p: !audio.paused
            }));
        } catch (e) { /* private mode */ }
    }

    function markCurrent() {
        var buttons = list.querySelectorAll('button');
        for (var i = 0; i < buttons.length; i++) {
            if (Number(buttons[i].getAttribute('data-n')) === state.n) {
                buttons[i].setAttribute('aria-current', 'true');
            } else {
                buttons[i].removeAttribute('aria-current');
            }
        }
    }

    function render() {
        var c = copy();
        pill.querySelector('.quran-pill-text').textContent = c.pill;
        pill.setAttribute('aria-label', c.pillLabel);
        pickBtn.textContent = c.pick;
        searchBox.setAttribute('placeholder', c.search);
        searchBox.setAttribute('aria-label', c.search);
        noteEl.textContent = c.note;
        if (!loadingEl.hidden) loadingText.textContent = c.load;
        nowLabel.textContent = c.now(nameOf(state.n), reciterName());
        markReciter();
        markCurrent();
    }

    var reciterBox = document.getElementById('quran-reciters');

    function markReciter() {
        if (!reciterBox) return;
        var kids = reciterBox.querySelectorAll('button');
        for (var i = 0; i < kids.length; i++) {
            var on = kids[i].getAttribute('data-reciter') === state.r;
            if (on) { kids[i].classList.add('is-on'); } else { kids[i].classList.remove('is-on'); }
            kids[i].setAttribute('aria-pressed', on ? 'true' : 'false');
        }
    }

    function buildReciters() {
        if (!reciterBox) return;
        reciterBox.innerHTML = '';
        reciterBox.setAttribute('aria-label', copy().reciter);
        RECITERS.forEach(function (r) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'quran-chip';
            b.setAttribute('data-reciter', r.id);
            b.textContent = lang() === 'en' ? r.en : r.ar;
            b.addEventListener('click', function () { chooseReciter(r.id); });
            reciterBox.appendChild(b);
        });
        markReciter();
    }

    function chooseReciter(id) {
        if (!id || id === state.r) return;
        var wasPlaying = !audio.paused;
        state.r = id;
        save();
        setSurah(state.n, false);
        if (wasPlaying) play();
        markReciter();
    }

    function buildList() {
        var frag = document.createDocumentFragment();
        ALL.forEach(function (s) {
            var li = document.createElement('li');
            var b = document.createElement('button');
            b.type = 'button';
            b.setAttribute('data-n', String(s[0]));
            var name = document.createElement('span');
            name.textContent = s[1];
            var num = document.createElement('span');
            num.className = 'quran-num';
            num.textContent = String(s[0]);
            b.appendChild(name);
            b.appendChild(num);
            if (MISSING[s[0]]) {
                b.disabled = true;
                b.style.opacity = '0.45';
                b.style.cursor = 'default';
                b.setAttribute('title', copy().off);
                num.textContent = copy().off;
            } else {
                b.addEventListener('click', function () { choose(s[0]); });
            }
            li.appendChild(b);
            frag.appendChild(li);
        });
        list.innerHTML = '';
        list.appendChild(frag);
        markCurrent();
    }

    function filter() {
        var q = searchBox.value.trim();
        var buttons = list.querySelectorAll('button');
        for (var i = 0; i < buttons.length; i++) {
            var b = buttons[i];
            var n = b.getAttribute('data-n');
            var name = b.firstChild.textContent;
            var hit = !q || name.indexOf(q) > -1 || n.indexOf(q) === 0 || n === q;
            b.parentNode.hidden = !hit;
        }
    }

    function setSurah(n, keepTime) {
        state.n = n;
        state.t = keepTime ? state.t : 0;
        var url = srcFor(n);
        mountAudio(corsFor(url));
        audio.src = url;
        if (!keepTime) { try { audio.currentTime = 0; } catch (e) {} }
        nowLabel.textContent = copy().now(nameOf(n), reciterName());
        markCurrent();
    }

    function choose(n) {
        showLoading();
        setSurah(n, false);
        listBox.hidden = true;
        pickBtn.setAttribute('aria-expanded', 'false');
        play();
        save();
    }

    function openPanel(open) {
        panel.hidden = !open;
        pill.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (!open) {
            listBox.hidden = true;
            pickBtn.setAttribute('aria-expanded', 'false');
        }
        if (viz) { if (open) { viz.show(); } else { viz.hide(); } }
    }

    function play() {
        return audio.play();
    }

    pill.addEventListener('click', function () {
        var open = pill.getAttribute('aria-expanded') !== 'true';
        openPanel(open);
        if (open) {
            if (!audio.src) setSurah(state.n, true);
            if (audio.paused) play();
        } else {
            audio.pause();
        }
    });

    pickBtn.addEventListener('click', function () {
        var open = listBox.hidden;
        listBox.hidden = !open;
        pickBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) { searchBox.value = ''; filter(); searchBox.focus(); }
    });

    searchBox.addEventListener('input', filter);

    function bindAudio(el) {
        el.addEventListener('loadedmetadata', function () {
            if (!restored && state.t > 1 && isFinite(el.duration)) {
                try { el.currentTime = Math.min(state.t, Math.max(0, el.duration - 1)); } catch (e) {}
            }
            restored = true;
        });

        el.addEventListener('play', function () {
            save();
            resumeAudio();
            if (viz) viz.setPlaying(true);
        });
        el.addEventListener('loadstart', function () { showLoading(); });
        el.addEventListener('waiting', function () { showLoading(); });
        el.addEventListener('stalled', function () { showLoading(); });
        el.addEventListener('canplay', function () { hideLoading(); });
        el.addEventListener('playing', function () { hideLoading(); });
        el.addEventListener('error', function () { showLoading(copy().loadErr); });
        el.addEventListener('pause', function () {
            save();
            if (viz) viz.setPlaying(false);
        });
        el.addEventListener('ended', function () {
            if (viz) viz.setPlaying(false);
            for (var i = 0; i < ALL.length; i++) {
                if (ALL[i][0] === state.n) {
                    for (var j = i + 1; j < ALL.length; j++) {
                        if (!MISSING[ALL[j][0]]) { setSurah(ALL[j][0], false); play(); return; }
                    }
                    return;
                }
            }
        });

        var lastSave = 0;
        el.addEventListener('timeupdate', function () {
            var now = Date.now();
            if (now - lastSave > 2000) { lastSave = now; save(); }
        });
    }

    window.addEventListener('pagehide', save);
    window.addEventListener('beforeunload', save);

    var lastLang = lang();
    if (window.MutationObserver) {
        new MutationObserver(function () {
            if (lang() !== lastLang) { lastLang = lang(); buildReciters(); buildList(); render(); }
        }).observe(doc, { attributes: true, attributeFilter: ['lang'] });
    }

    /* ---------- audio graph (CORS-aware) + visualiser ---------- */
    var viz = null, vizTried = false;

    function corsFor(url) {
        try {
            var a = document.createElement('a');
            a.href = url;
            var host = a.hostname;
            if (host === location.hostname) return true;
            return /(^|\.)way2quran\.com$/.test(host) || /(^|\.)mp3quran\.net$/.test(host);
        } catch (e) { return false; }
    }

    function resumeAudio() {
        if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
    }

    function audioGraphAllowed() {
        try {
            if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return false;
        } catch (e) {}
        return (window.innerWidth || 1024) >= 720;
    }

    function attachAnalyser(el) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        /* phones: never route the audio element through Web Audio. The element
           plays straight to the output and the visual runs on a synthetic
           envelope, so playback can never be touched by the renderer. */
        if (!audioGraphAllowed()) { analyser = null; if (viz) viz.setAnalyser(null); return; }
        try {
            if (!actx) {
                actx = new AC();
                analyser = actx.createAnalyser();
                analyser.fftSize = 512;
                analyser.smoothingTimeConstant = 0.78;
                analyser.connect(actx.destination);
            }
            var node = actx.createMediaElementSource(el);
            node.connect(analyser);
            if (viz) viz.setAnalyser(analyser);
        } catch (e) { analyser = null; }
    }

    function mountAudio(useCors) {
        if (audio && audioCors === useCors) return;
        var el = document.createElement('audio');
        el.id = 'quran-audio';
        el.controls = true;
        el.preload = 'auto';
        el.setAttribute('playsinline', '');
        if (useCors) el.crossOrigin = 'anonymous';
        if (audio && audio.parentNode) { audio.parentNode.replaceChild(el, audio); }
        else { glass.insertBefore(el, loadingEl); }
        bindAudio(el);
        audio = el;
        audioCors = useCors;
        restored = false;
        if (useCors) attachAnalyser(el);
    }

    function bootViz() {
        if (viz || vizTried) return;
        vizTried = true;
        if (!canvas || !window.QuranViz) { panel.classList.add('no-viz'); return; }
        try { viz = window.QuranViz.create(canvas); window.__qviz = viz; } catch (e) { viz = null; }
        if (!viz) { panel.classList.add('no-viz'); return; }
        if (analyser) viz.setAnalyser(analyser);
        if (panel.hidden) viz.hide(); else viz.show();
        if (audio) viz.setPlaying(!audio.paused);
    }

    function loadViz() {
        if (window.QuranViz) { bootViz(); return; }
        var tag = document.createElement('script');
        tag.src = 'quran-viz.js?v=12';
        tag.async = true;
        tag.onload = bootViz;
        tag.onerror = function () { panel.classList.add('no-viz'); };
        document.head.appendChild(tag);
    }

    buildReciters();
    buildList();
    render();
    setSurah(state.n, true);
    loadViz();

    /* Try to start on its own. If the browser blocks it, the header pill is the one tap. */
    var attempt = audio.play();
    if (attempt && typeof attempt.then === 'function') {
        attempt.then(function () { openPanel(true); }, function () {});
    }
})();
