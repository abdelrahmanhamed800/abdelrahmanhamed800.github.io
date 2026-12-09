/* Quran page — dark green, reference-inspired. Standalone page, no dependency on quran.js. */
(function () {
    'use strict';

    var SURAHS = [[1, "الفاتحة", "Al-Faatiha", 7], [2, "البقرة", "Al-Baqara", 286], [3, "آل عمران", "Aal-i-Imraan", 200], [4, "النساء", "An-Nisaa", 176], [5, "المائدة", "Al-Maaida", 120], [6, "الأنعام", "Al-An'aam", 165], [7, "الأعراف", "Al-A'raaf", 206], [8, "الأنفال", "Al-Anfaal", 75], [9, "التوبة", "At-Tawba", 129], [10, "يونس", "Yunus", 109], [11, "هود", "Hud", 123], [12, "يوسف", "Yusuf", 111], [13, "الرعد", "Ar-Ra'd", 43], [14, "إبراهيم", "Ibrahim", 52], [15, "الحجر", "Al-Hijr", 99], [16, "النحل", "An-Nahl", 128], [17, "الإسراء", "Al-Israa", 111], [18, "الكهف", "Al-Kahf", 110], [19, "مريم", "Maryam", 98], [20, "طه", "Taa-Haa", 135], [21, "الأنبياء", "Al-Anbiyaa", 112], [22, "الحج", "Al-Hajj", 78], [23, "المؤمنون", "Al-Muminoon", 118], [24, "النور", "An-Noor", 64], [25, "الفرقان", "Al-Furqaan", 77], [26, "الشعراء", "Ash-Shu'araa", 227], [27, "النمل", "An-Naml", 93], [28, "القصص", "Al-Qasas", 88], [29, "العنكبوت", "Al-Ankaboot", 69], [30, "الروم", "Ar-Room", 60], [31, "لقمان", "Luqman", 34], [32, "السجدة", "As-Sajda", 30], [33, "الأحزاب", "Al-Ahzaab", 73], [34, "سبأ", "Saba", 54], [35, "فاطر", "Faatir", 45], [36, "يس", "Yaseen", 83], [37, "الصافات", "As-Saaffaat", 182], [38, "ص", "Saad", 88], [39, "الزمر", "Az-Zumar", 75], [40, "غافر", "Ghafir", 85], [41, "فصلت", "Fussilat", 54], [42, "الشورى", "Ash-Shura", 53], [43, "الزخرف", "Az-Zukhruf", 89], [44, "الدّخان", "Ad-Dukhaan", 59], [45, "الجاثية", "Al-Jaathiya", 37], [46, "الأحقاف", "Al-Ahqaf", 35], [47, "محمد", "Muhammad", 38], [48, "الفتح", "Al-Fath", 29], [49, "الحجرات", "Al-Hujuraat", 18], [50, "ق", "Qaaf", 45], [51, "الذاريات", "Adh-Dhaariyat", 60], [52, "الطور", "At-Tur", 49], [53, "النجم", "An-Najm", 62], [54, "القمر", "Al-Qamar", 55], [55, "الرحمن", "Ar-Rahmaan", 78], [56, "الواقعة", "Al-Waaqia", 96], [57, "الحديد", "Al-Hadid", 29], [58, "المجادلة", "Al-Mujaadila", 22], [59, "الحشر", "Al-Hashr", 24], [60, "الممتحنة", "Al-Mumtahana", 13], [61, "الصف", "As-Saff", 14], [62, "الجمعة", "Al-Jumu'a", 11], [63, "المنافقون", "Al-Munaafiqoon", 11], [64, "التغابن", "At-Taghaabun", 18], [65, "الطلاق", "At-Talaaq", 12], [66, "التحريم", "At-Tahrim", 12], [67, "الملك", "Al-Mulk", 30], [68, "القلم", "Al-Qalam", 52], [69, "الحاقة", "Al-Haaqqa", 52], [70, "المعارج", "Al-Ma'aarij", 44], [71, "نوح", "Nooh", 28], [72, "الجن", "Al-Jinn", 28], [73, "المزمل", "Al-Muzzammil", 20], [74, "المدثر", "Al-Muddaththir", 56], [75, "القيامة", "Al-Qiyaama", 40], [76, "الإنسان", "Al-Insaan", 31], [77, "المرسلات", "Al-Mursalaat", 50], [78, "النبأ", "An-Naba", 40], [79, "النازعات", "An-Naazi'aat", 46], [80, "عبس", "Abasa", 42], [81, "التكوير", "At-Takwir", 29], [82, "الإنفطار", "Al-Infitaar", 19], [83, "المطففين", "Al-Mutaffifin", 36], [84, "الإنشقاق", "Al-Inshiqaaq", 25], [85, "البروج", "Al-Burooj", 22], [86, "الطارق", "At-Taariq", 17], [87, "الأعلى", "Al-A'laa", 19], [88, "الغاشية", "Al-Ghaashiya", 26], [89, "الفجر", "Al-Fajr", 30], [90, "البلد", "Al-Balad", 20], [91, "الشمس", "Ash-Shams", 15], [92, "الليل", "Al-Lail", 21], [93, "الضحى", "Ad-Dhuhaa", 11], [94, "الشرح", "Ash-Sharh", 8], [95, "التين", "At-Tin", 8], [96, "العلق", "Al-Alaq", 19], [97, "القدر", "Al-Qadr", 5], [98, "البينة", "Al-Bayyina", 8], [99, "الزلزلة", "Az-Zalzala", 8], [100, "العاديات", "Al-Aadiyaat", 11], [101, "القارعة", "Al-Qaari'a", 11], [102, "التكاثر", "At-Takaathur", 8], [103, "العصر", "Al-Asr", 3], [104, "الهمزة", "Al-Humaza", 9], [105, "الفيل", "Al-Fil", 5], [106, "قريش", "Quraish", 4], [107, "الماعون", "Al-Maa'un", 7], [108, "الكوثر", "Al-Kawthar", 3], [109, "الكافرون", "Al-Kaafiroon", 6], [110, "النصر", "An-Nasr", 3], [111, "المسد", "Al-Masad", 5], [112, "الإخلاص", "Al-Ikhlaas", 4], [113, "الفلق", "Al-Falaq", 5], [114, "الناس", "An-Naas", 6]];
    var RECITERS = [{"id": "sobhi", "ar": "إسلام صبحي", "en": "Islam Sobhi", "base": "https://cdn.mp3quran.net/audio/islam-sobhi/r1/", "alt": {"37": "https://media.way2quran.com/islam-sobhi/hafs-an-asim/037.mp3", "39": "https://media.way2quran.com/islam-sobhi/hafs-an-asim/039.mp3", "40": "https://media.way2quran.com/islam-sobhi/hafs-an-asim/040.mp3", "45": "https://media.way2quran.com/islam-sobhi/hafs-an-asim/045.mp3", "65": "https://media.way2quran.com/islam-sobhi/hafs-an-asim/065.mp3", "109": "https://media.way2quran.com/islam-sobhi/hafs-an-asim/109.mp3", "112": "https://media.way2quran.com/islam-sobhi/hafs-an-asim/112.mp3"}}, {"id": "nasr", "ar": "أحمد عبد الرازق", "en": "Ahmed Abdel Razek", "base": "https://media.way2quran.com/ahmed-nasr/hafs-an-asim/", "alt": {"1": "https://pub-099e6da140c84cee965d03954f5825d3.r2.dev/surah-001.mp3"}}, {"id": "dosari", "ar": "ياسر الدوسري", "en": "Yasser Al-Dosari", "base": "https://cdn.mp3quran.net/audio/yasser-dosari/r1/", "alt": {}}, {"id": "luhaidan", "ar": "محمد اللحيدان", "en": "Muhammad Al-Luhaidan", "base": "https://cdn.mp3quran.net/audio/muhammad-luhaidan/r1/", "alt": {}}, {"id": "minshawi", "ar": "محمد صديق المنشاوي", "en": "Muhammad Al-Minshawi", "base": "https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/", "alt": {}}, {"id": "alafasy", "ar": "مشاري راشد العفاسي", "en": "Mishary Rashid Alafasy", "base": "https://cdn.mp3quran.net/audio/mishary-alafasy/r1/", "alt": {}}, {"id": "qatami", "ar": "ناصر القطامي", "en": "Nasser Al-Qatami", "base": "https://cdn.mp3quran.net/audio/nasser-qatami/r1/", "alt": {}}, {"id": "juhani", "ar": "عبد الله الجهني", "en": "Abdullah Al-Juhani", "base": "https://cdn.mp3quran.net/audio/abdullah-juhani/r1/", "alt": {}}, {"id": "kaseb", "ar": "أحمد كاسب", "en": "Ahmed Kaseb", "base": "https://media.way2quran.com/ahmed-kaseb/hafs-an-asim/", "alt": {"99": "https://media.way2quran.com/ahmed-kaseb/hafs-an-asim/99.mp3"}}, {"id": "abadh", "ar": "محمد عبادة", "en": "Muhammad Abadh", "base": "https://media.way2quran.com/muhammad-abadh/hafs-an-asim/", "alt": {}}, {"id": "mutairi", "ar": "سليمان عبيد المطيري", "en": "Salman Obaid Al-Mutairi", "base": "https://media.way2quran.com/salman-obaid-al-mutairi/hafs-an-asim/", "alt": {}},
        {"id": "diaa", "ar": "عمر بن ضياء الدين", "en": "Omar Bn DiaaAldeen", "base": "https://media.way2quran.com/omar-diaa-al-din/hafs-an-asim/", "alt": {}, "has": [2,3,4,5,6,8,9,10,12,14,15,17,18,19,20,23,24,25,29,31,32,33,34,35,36,37,38,40,41,44,46,47,49,50,53,55,56,57,58,59,60,61,62,63,64,66,67,68,69,70,71,72,73,74,75,76,77,78]}];
    var STORE = 'quran.page';

    /* ---------- offline audio ---------- */
    var AUDIO_CACHE = 'ah-quran-audio-v1';
    var META_KEY = 'quran.downloads';
    /* Size of each reciter's complete set, measured on the audio hosts themselves
       (all 1312 files answered 200 with a content-length). Shown before a download. */
    var SIZES = {
        "sobhi": { n: 114, b: 1724410955 },
        "nasr": { n: 114, b: 1419637589 },
        "dosari": { n: 114, b: 1440093508 },
        "luhaidan": { n: 114, b: 1460505887 },
        "minshawi": { n: 114, b: 1670332001 },
        "alafasy": { n: 114, b: 1718021595 },
        "qatami": { n: 114, b: 1180543034 },
        "juhani": { n: 114, b: 1178711555 },
        "kaseb": { n: 114, b: 1460728160 },
        "abadh": { n: 114, b: 1845384906 },
        "mutairi": { n: 114, b: 459158861 },
        "diaa": { n: 58, b: 1590218708 }
    };
    var dl = { active: false, r: -1, stop: false, done: 0, total: 0, bytes: 0, expect: 0, failed: 0, skipped: [], aborts: [] };
    var cacheSet = {};
    var state = { r: 0, n: 55, loop: false };

    function $(id) { return document.getElementById(id); }
    function byNum(n) { for (var i = 0; i < SURAHS.length; i++) if (SURAHS[i][0] === n) return SURAHS[i]; return SURAHS[0]; }
    function reciter() { return RECITERS[state.r] || RECITERS[0]; }
    /* A reciter may have recorded only part of the mushaf: r.has lists the surah
       numbers he actually has. No list means the full 114. */
    function hasSurah(n) {
        var h = reciter().has;
        return !h || h.indexOf(n) !== -1;
    }
    function stepTo(n, dir) {
        var h = reciter().has;
        if (!h) return n >= 1 && n <= 114 ? n : 1;
        var i = n;
        for (var k = 0; k < 114; k++) {
            i += dir;
            if (i > 114) i = 1;
            if (i < 1) i = 114;
            if (h.indexOf(i) !== -1) return i;
        }
        return n;
    }
    function srcForRec(r, n) {
        var alt = r.alt || {};
        if (alt[n]) return alt[n];
        var id = n < 100 ? (n < 10 ? '00' + n : '0' + n) : '' + n;
        return r.base + id + '.mp3';
    }
    function srcFor(n) { return srcForRec(reciter(), n); }
    function fmt(s) {
        if (!isFinite(s) || s < 0) s = 0;
        s = Math.floor(s);
        var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
        var mm = (h ? (m < 10 ? '0' + m : m) : m) + ':' + (x < 10 ? '0' + x : x);
        return h ? h + ':' + mm : mm;
    }
    function save() {
        try { localStorage.setItem(STORE, JSON.stringify({ r: state.r, n: state.n, loop: state.loop })); } catch (e) {}
    }
    function restore() {
        try {
            var raw = localStorage.getItem(STORE);
            if (!raw) return;
            var v = JSON.parse(raw);
            if (typeof v.r === 'number' && v.r >= 0 && v.r < RECITERS.length) state.r = v.r;
            if (typeof v.n === 'number' && byNum(v.n)[0] === v.n) state.n = v.n;
            if (v.loop) state.loop = true;
        } catch (e) {}
    }

    /* ---------- audio ---------- */
    var audio = new Audio();
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');

    /* ---------- build the reciter row ---------- */
    var recRow = $('rec-row');
    function buildReciters() {
        recRow.innerHTML = '';
        RECITERS.forEach(function (r, i) {
            var b = document.createElement('div');
            b.className = 'rec';
            b.setAttribute('aria-pressed', i === state.r ? 'true' : 'false');
            b.setAttribute('data-i', i);
            b.innerHTML = '<button class="rec-pick" type="button">' +
                '<span class="av"><img class="ph" src="img/reciters/' + r.id + '.jpg" alt="' + r.ar + '" width="54" height="54" loading="lazy" decoding="async"><span class="ini" aria-hidden="true">' + r.ar.trim().charAt(0) + '</span></span>' +
                '<span class="nm">' + r.ar + '</span></button>' +
                '<button class="rec-dl" type="button" data-state="none">نزّل المصحف كامل</button>';
            var ph = b.querySelector('.ph');
            ph.addEventListener('error', function () { this.style.display = 'none'; });
            b.querySelector('.rec-pick').addEventListener('click', function () { chooseReciter(i); });
            b.querySelector('.rec-dl').addEventListener('click', function () { onDlClick(i); });
            recRow.appendChild(b);
        });
    }
    function markReciter() {
        var items = recRow.querySelectorAll('.rec');
        for (var i = 0; i < items.length; i++) items[i].setAttribute('aria-pressed', Number(items[i].getAttribute('data-i')) === state.r ? 'true' : 'false');
    }
    function chooseReciter(i) {
        if (i === state.r) return;
        state.r = i;
        mountSurah(state.n, true);
        save();
        markReciter();
        paintDl();
    }

    /* ---------- surah list ---------- */
    var listEl = $('surahs');
    var qEl = $('q');
    function buildList() {
        var frag = document.createDocumentFragment();
        SURAHS.forEach(function (s) {
            var li = document.createElement('li');
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'srow';
            b.setAttribute('data-n', s[0]);
            b.innerHTML = '<span class="snum">' + s[0] + '</span>' +
                '<span class="t"><b>' + s[1] + '</b><span>' + s[2] + ' · ' + s[3] + ' آية</span></span>' +
                '<span class="script">' + s[1] + '</span>';
            b.addEventListener('click', function () { pick(s[0]); });
            li.appendChild(b);
            frag.appendChild(li);
        });
        listEl.innerHTML = '';
        listEl.appendChild(frag);
    }
    function markCurrent() {
        var items = listEl.querySelectorAll('.srow');
        for (var i = 0; i < items.length; i++) {
            var n = Number(items[i].getAttribute('data-n'));
            if (n === state.n) items[i].setAttribute('aria-current', 'true');
            else items[i].removeAttribute('aria-current');
            var ok = hasSurah(n);
            items[i].classList.toggle('is-na', !ok);
            items[i].disabled = !ok;
            items[i].setAttribute('aria-disabled', ok ? 'false' : 'true');
        }
    }
    function filter() {
        var q = (qEl.value || '').trim();
        var items = listEl.querySelectorAll('.srow');
        var shown = 0;
        for (var i = 0; i < items.length; i++) {
            var s = byNum(Number(items[i].getAttribute('data-n')));
            var hit = !q || s[1].indexOf(q) !== -1 || String(s[0]) === q || s[2].toLowerCase().indexOf(q.toLowerCase()) !== -1;
            items[i].parentNode.hidden = !hit;
            if (hit) shown++;
        }
        $('empty').hidden = shown > 0;
    }

    /* ---------- waveform ---------- */
    var wave = $('wave');
    var profile = [];
    function seedProfile(n) {
        profile = [];
        var s = n * 7919 + 104729;
        for (var i = 0; i < 84; i++) {
            s = (s * 9301 + 49297) % 233280;
            var v = s / 233280;
            profile.push(0.22 + 0.78 * (0.35 * v + 0.65 * Math.abs(Math.sin(i * 0.7 + n))));
        }
    }
    function drawWave(progress) {
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var w = wave.clientWidth, h = wave.clientHeight;
        if (!w || !h) return;
        if (wave.width !== Math.round(w * dpr) || wave.height !== Math.round(h * dpr)) {
            wave.width = Math.round(w * dpr);
            wave.height = Math.round(h * dpr);
        }
        var ctx = wave.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        var n = profile.length, gap = 2, bw = Math.max(1.5, (w - gap * (n - 1)) / n);
        var played = Math.round(progress * n);
        for (var i = 0; i < n; i++) {
            var bh = Math.max(3, profile[i] * h * 0.92);
            var x = w - (i * (bw + gap) + bw);
            ctx.fillStyle = i < played ? (i < n * 0.5 ? '#e8963f' : '#f0b95a') : 'rgba(158,203,187,.22)';
            var y = (h - bh) / 2;
            if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, bw, bh, bw / 2); ctx.fill(); }
            else ctx.fillRect(x, y, bw, bh);
        }
    }
    wave.addEventListener('click', function (ev) {
        if (!isFinite(audio.duration)) return;
        var rect = wave.getBoundingClientRect();
        var p = (rect.right - ev.clientX) / rect.width;
        p = Math.max(0, Math.min(1, p));
        audio.currentTime = p * audio.duration;
        syncTime();
    });

    /* ---------- ring + labels ---------- */
    var ringEl = $('ring-progress');
    var RING_R = 186, RING_C = 2 * Math.PI * RING_R;
    if (ringEl) {
        ringEl.setAttribute('stroke-dasharray', RING_C.toFixed(1));
        ringEl.setAttribute('stroke-dashoffset', RING_C.toFixed(1));
    }
    function syncTime() {
        var d = audio.duration || 0, c = audio.currentTime || 0;
        var p = d ? c / d : 0;
        if (ringEl) ringEl.setAttribute('stroke-dashoffset', (RING_C * (1 - p)).toFixed(1));
        drawWave(p);
        $('t-cur').textContent = fmt(c);
        $('t-dur').textContent = d ? fmt(d) : '--:--';
    }
    function syncPlay() {
        var on = !audio.paused;
        var badge = $('play-badge');
        badge.classList.toggle('is-on', on);
        badge.setAttribute('aria-label', on ? 'إيقاف' : 'تشغيل');
        document.body.classList.toggle('is-playing', on);
    }
    function paint() {
        var s = byNum(state.n);
        $('now-en').textContent = s[2];
        $('now-ar').textContent = 'سورة ' + s[1];
        $('now-sub').textContent = hasSurah(state.n)
            ? 'آيات مُتلوة بصوت ' + reciter().ar
            : 'السورة دي مش مسجّلة عند ' + reciter().ar;
        document.title = 'سورة ' + s[1] + ' — عبدالرحمن حامد';
        markCurrent();
        markReciter();
    }

    /* ---------- loading a surah ---------- */
    /* Every pick starts the surah at 0:00 — no position is carried from the
       previous surah, the previous reciter, or the last visit. */
    function mountSurah(n, keepPlaying) {
        var wasPlaying = keepPlaying || !audio.paused;
        state.n = n;
        seedProfile(n);
        paint();
        if (!hasSurah(n)) {
            audio.pause();
            audio.removeAttribute('src');
            try { audio.load(); } catch (e) {}
            syncPlay();
            syncTime();
            return;
        }
        audio.src = srcFor(n);
        audio.load();
        syncTime();
        if (wasPlaying) play();
    }
    function play() {
        var p = audio.play();
        if (p && p.catch) p.catch(function () {});
    }
    function pick(n) {
        if (!hasSurah(n)) return;
        mountSurah(n, true);
        play();
        save();
    }

    /* ---------- controls ---------- */
    $('play-badge').addEventListener('click', function () {
        if (audio.paused) play(); else audio.pause();
    });
    $('btn-prev').addEventListener('click', function () { pick(stepTo(state.n, -1)); });
    $('btn-next').addEventListener('click', function () { pick(stepTo(state.n, 1)); });
    $('btn-loop').addEventListener('click', function () {
        state.loop = !state.loop;
        audio.loop = state.loop;
        this.setAttribute('aria-pressed', state.loop ? 'true' : 'false');
        this.classList.toggle('is-on', state.loop);
        save();
    });

    audio.addEventListener('play', syncPlay);
    audio.addEventListener('pause', function () { syncPlay(); save(); });
    audio.addEventListener('timeupdate', syncTime);
    audio.addEventListener('loadedmetadata', syncTime);
    audio.addEventListener('ended', function () {
        if (state.loop) return;
        var nx = stepTo(state.n, 1);
        if (nx !== state.n) pick(nx); else syncPlay();
    });
    audio.addEventListener('error', function () {
        if (!hasSurah(state.n) || !audio.getAttribute('src')) return;
        $('now-sub').textContent = 'مش قادر أحمل التلاوة، جرّب تاني';
    });
    qEl.addEventListener('input', filter);
    window.addEventListener('resize', function () { drawWave(audio.duration ? audio.currentTime / audio.duration : 0); });
    document.addEventListener('keydown', function (e) {
        if (e.target && /input|textarea/i.test(e.target.tagName)) return;
        if (e.code === 'Space') { e.preventDefault(); if (audio.paused) play(); else audio.pause(); }
    });

    /* ---------- offline audio: download a reciter's whole mushaf ---------- */
    function fmtBytes(b) {
        if (!b || b < 0) return '0';
        if (b >= 1073741824) return (b / 1073741824).toFixed(1) + '\u00a0GB';
        if (b >= 1048576) return Math.round(b / 1048576) + '\u00a0MB';
        return Math.max(1, Math.round(b / 1024)) + '\u00a0KB';
    }
    /* The surahs this reciter actually has: diaa has only the ones he recorded. */
    function reciterUrls(r) {
        var out = [];
        for (var i = 0; i < SURAHS.length; i++) {
            var n = SURAHS[i][0];
            if (r.has && r.has.indexOf(n) === -1) continue;
            out.push({ n: n, url: srcForRec(r, n) });
        }
        return out;
    }
    function openAudio() {
        if (!window.caches) return Promise.reject(new Error('no cache storage'));
        return caches.open(AUDIO_CACHE);
    }
    /* The cache is the only record of what is downloaded. Nothing is claimed that the
       cache cannot back up, so if the visitor clears the site data the page goes back
       to "not downloaded" and the player quietly streams again. */
    function loadCacheSet() {
        return openAudio().then(function (c) { return c.keys(); }).then(function (keys) {
            var set = {};
            for (var i = 0; i < keys.length; i++) set[keys[i].url] = true;
            cacheSet = set;
            return set;
        }).catch(function () { cacheSet = {}; return cacheSet; });
    }
    function stateOf(r) {
        var urls = reciterUrls(r), have = 0;
        for (var i = 0; i < urls.length; i++) if (cacheSet[urls[i].url]) have++;
        /* Surahs this device cannot store at all (the host sends no CORS headers and
           refuses opaque storage) are remembered so they stop blocking "full". */
        var skip = 0, list = (meta()[r.id] || {}).skip || [];
        for (var j = 0; j < list.length; j++) {
            for (var k = 0; k < urls.length; k++) {
                if (urls[k].n === list[j] && !cacheSet[urls[k].url]) { skip++; break; }
            }
        }
        return { have: have, total: urls.length, skip: skip };
    }
    function meta() { try { return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}; } catch (e) { return {}; } }
    function savedBytes(id) { var m = meta()[id]; return (m && m.b) || 0; }
    function setMeta(m) { try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch (e) {} }

    function paintDlLabels() {
        var items = recRow.querySelectorAll('.rec');
        for (var i = 0; i < items.length; i++) {
            var r = RECITERS[i], st = stateOf(r), el = items[i].querySelector('.rec-dl');
            if (!el) continue;
            var size = (SIZES[r.id] || {}).b || 0;
            if (dl.active && dl.r === i) {
                el.textContent = (dl.total ? Math.round(dl.done / dl.total * 100) : 0) + '% · وقف';
                el.setAttribute('data-state', 'busy');
                el.setAttribute('aria-label', 'وقف تنزيل مصحف ' + r.ar);
            } else if (st.total && st.have + st.skip >= st.total) {
                el.textContent = '✓ محمّل · ' + fmtBytes(size);
                el.setAttribute('data-state', 'full');
                el.setAttribute('aria-label', 'مصحف ' + r.ar + ' محمّل على الجهاز، اضغط عشان تمسحه');
            } else if (st.have > 0) {
                el.textContent = 'كمّل · ' + st.have + '/' + st.total;
                el.setAttribute('data-state', 'part');
                el.setAttribute('aria-label', 'كمّل تنزيل مصحف ' + r.ar);
            } else {
                el.textContent = 'نزّل المصحف كامل';
                el.setAttribute('data-state', 'none');
                el.setAttribute('aria-label', 'نزّل مصحف ' + r.ar + ' كامل، حوالي ' + fmtBytes(size));
            }
        }
    }

    function paintDl() {
        var txt = $('dl-txt'), bar = $('dl-bar'), fill = $('dl-fill'), acts = $('dl-acts');
        if (!txt || !acts) return;
        var r = dl.active ? RECITERS[dl.r] : reciter();
        var st = stateOf(r), size = (SIZES[r.id] || {}).b || 0;
        $('dl').hidden = false;
        if (dl.active) {
            txt.textContent = 'بنزّل مصحف ' + r.ar + ' · ' + dl.done + ' من ' + dl.total + ' سورة · ' +
                fmtBytes(dl.bytes) + ' من حوالي ' + fmtBytes(size);
            bar.hidden = false;
            fill.style.width = Math.max(2, dl.total ? Math.round(dl.done / dl.total * 100) : 2) + '%';
            acts.innerHTML = '<button type="button" class="dl-btn" data-act="stop">وقف التنزيل</button>';
        } else if (st.total && st.have + st.skip >= st.total) {
            txt.textContent = '✓ مصحف ' + r.ar + ' كامل على جهازك · ' + fmtBytes(size) + ' · بيشتغل من غير نت' +
                (st.skip ? ' (ما عدا ' + st.skip + ' سورة، دي بتشتغل بالنت بس)' : '');
            bar.hidden = true;
            acts.innerHTML = '<button type="button" class="dl-btn" data-act="wipe">امسح التنزيل</button>';
        } else if (st.have > 0) {
            txt.textContent = 'مصحف ' + r.ar + ': ' + st.have + ' من ' + st.total + ' سورة محمّلة · كمّل عشان يشتغل من غير نت';
            bar.hidden = false;
            fill.style.width = Math.round(st.have / st.total * 100) + '%';
            acts.innerHTML = '<button type="button" class="dl-btn is-main" data-act="go">كمّل التنزيل</button>' +
                '<button type="button" class="dl-btn" data-act="wipe">امسح</button>';
        } else {
            txt.textContent = 'مصحف ' + r.ar + ' · ' + st.total + ' سورة · حوالي ' + fmtBytes(size) +
                ' · بتنزل مرة واحدة وبعدها بتشتغل من غير نت';
            bar.hidden = true;
            acts.innerHTML = '<button type="button" class="dl-btn is-main" data-act="go">نزّل المصحف كامل</button>';
        }
    }

    function paintAll() { paintDlLabels(); paintDl(); }
    function flash(msg) { var t = $('dl-txt'); if (t) { $('dl').hidden = false; t.textContent = msg; } }

    var lastPaint = 0;
    function paintProgress(force) {
        var now = Date.now();
        if (!force && now - lastPaint < 200) return;
        lastPaint = now;
        paintAll();
    }

    function onDlClick(i) {
        var r = RECITERS[i], st = stateOf(r);
        if (dl.active) {
            if (dl.r === i) stopDownload();
            else flash('في تنزيل شغّال دلوقتي، خليه يخلص أو أوقفه الأول');
            return;
        }
        if (st.total && st.have + st.skip >= st.total) { askWipe(i); return; }
        startDownload(i);
    }

    function spaceCheck(need) {
        if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve();
        return navigator.storage.estimate().then(function (e) {
            var left = (e.quota || 0) - (e.usage || 0);
            if (left && need && left < need * 1.05) {
                flash('مساحة المتصفح عندك ' + fmtBytes(left) + ' والمصحف ده حوالي ' + fmtBytes(need) +
                    '، ممكن التنزيل يقف في النص');
            }
        }).catch(function () {});
    }

    function startDownload(i) {
        if (dl.active) return;
        var r = RECITERS[i], urls = reciterUrls(r);
        dl.active = true; dl.r = i; dl.stop = false; dl.done = 0; dl.total = urls.length;
        dl.bytes = 0; dl.failed = 0; dl.expect = (SIZES[r.id] || {}).b || 0; dl.aborts = [];
        dl.skipped = ((meta()[r.id] || {}).skip || []).slice();
        paintAll();
        if (navigator.storage && navigator.storage.persist) {
            try { navigator.storage.persist().catch(function () {}); } catch (e) {}
        }
        spaceCheck(dl.expect).then(function () { return openAudio(); }).then(function (cache) {
            return cache.keys().then(function (keys) {
                var have = {};
                for (var k = 0; k < keys.length; k++) have[keys[k].url] = true;
                var todo = urls.filter(function (u) { return !have[u.url] && dl.skipped.indexOf(u.n) === -1; });
                dl.done = urls.length - todo.length;
                /* resuming: keep counting from the bytes already on the device, so the
                   number never jumps backwards */
                if (todo.length && todo.length < urls.length) dl.bytes = Math.min(savedBytes(r.id), dl.expect || savedBytes(r.id));
                paintProgress(true);
                if (!todo.length) return null;
                /* whatever the visitor is listening to right now comes first, so that
                   surah works offline before the rest has finished */
                todo.sort(function (a, b) { return (b.n === state.n) - (a.n === state.n); });
                return runQueue(cache, todo);
            });
        }).then(function () {
            finishDownload();
        }).catch(function (err) {
            dl.active = false; dl.r = -1; dl.aborts = [];
            paintAll();
            flash(err && err.name === 'QuotaExceededError'
                ? 'مساحة الجهاز مش كفاية للمصحف ده، فاضي شوية وجرّب تاني'
                : 'التنزيل وقف قبل ما يخلص، جرّب تاني');
        });
    }

    function runQueue(cache, todo) {
        var next = 0;
        function worker() {
            if (dl.stop || next >= todo.length) return Promise.resolve();
            var item = todo[next++];
            return fetchInto(cache, item).then(worker, function (err) {
                if (dl.stop || (err && err.name === 'AbortError')) return;
                dl.failed++;
                paintProgress(true);
                return worker();
            });
        }
        var ws = [];
        for (var i = 0; i < 3; i++) ws.push(worker());
        return Promise.all(ws);
    }

    function doneOne(opaque) {
        dl.done++;
        if (opaque && dl.expect && dl.total) dl.bytes += Math.round(dl.expect / dl.total);
        paintProgress(true);
    }

    /* Fetch one surah straight into the cache. The response is cloned so the body can
       be counted while the clone is written to storage: real byte progress, and the
       entry is only written once the whole file arrived, so a stop leaves no half file. */
    function fetchInto(cache, item) {
        var ctrl = window.AbortController ? new AbortController() : null;
        if (ctrl) dl.aborts.push(ctrl);
        var opt = { mode: 'cors', credentials: 'omit', cache: 'no-store' };
        if (ctrl) opt.signal = ctrl.signal;
        return fetch(item.url, opt).then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            var put = cache.put(item.url, res.clone());
            if (!res.body || !res.body.getReader) return put.then(function () { doneOne(false); });
            var reader = res.body.getReader();
            function pump() {
                return reader.read().then(function (chunk) {
                    if (chunk.done) return put.then(function () { doneOne(false); });
                    dl.bytes += chunk.value ? chunk.value.length : 0;
                    paintProgress(false);
                    return pump();
                });
            }
            return pump();
        }).catch(function (err) {
            if (err && err.name === 'AbortError') throw err;
            /* A host that sends no CORS headers (one surah on an R2 mirror) cannot be
               read, but it is worth one try as an opaque entry. */
            return cache.add(new Request(item.url, { mode: 'no-cors' })).then(function () { doneOne(true); }, function () {
                /* Not storable at all: remember it, so the download can finish honestly
                   instead of retrying that one file forever. */
                if (dl.skipped.indexOf(item.n) === -1) dl.skipped.push(item.n);
                dl.done++;
                paintProgress(true);
            });
        });
    }

    function stopDownload() {
        dl.stop = true;
        for (var i = 0; i < dl.aborts.length; i++) { try { dl.aborts[i].abort(); } catch (e) {} }
        flash('بوقف التنزيل...');
    }

    function finishDownload() {
        var i = dl.r, r = RECITERS[i], got = dl.bytes, failed = dl.failed, stopped = dl.stop;
        dl.active = false; dl.r = -1; dl.aborts = [];
        return loadCacheSet().then(function () {
            var st = stateOf(r), m = meta(), size = (SIZES[r.id] || {}).b || 0;
            var full = st.total && st.have + st.skip >= st.total;
            m[r.id] = { b: full ? size : got, at: Date.now() };
            if (dl.skipped.length) m[r.id].skip = dl.skipped.slice();
            setMeta(m);
            paintAll();
            var txt = $('dl-txt');
            if (full) txt.textContent = '✓ مصحف ' + r.ar + ' كامل على جهازك · ' + fmtBytes(size) + ' · بيشتغل من غير نت' +
                (st.skip ? ' (ما عدا ' + st.skip + ' سورة، دي بتشتغل بالنت بس)' : '');
            else if (stopped) txt.textContent = 'وقفت عند ' + st.have + ' من ' + st.total + ' سورة · نزل ' + fmtBytes(got) + ' · تقدر تكمّل في أي وقت';
            else txt.textContent = 'نزل ' + st.have + ' من ' + st.total + ' سورة' + (failed ? ' (' + failed + ' مش نزلوا، جرّب تاني)' : '') + '، تقدر تكمّل';
        });
    }

    function askWipe(i) {
        var r = RECITERS[i], size = (SIZES[r.id] || {}).b || 0;
        if (!window.confirm('تمسح مصحف ' + r.ar + ' من جهازك؟ (' + fmtBytes(size) + ' هيتشالوا)')) return;
        wipeDownload(i);
    }

    function wipeDownload(i) {
        var r = RECITERS[i], urls = reciterUrls(r);
        openAudio().then(function (cache) {
            return Promise.all(urls.map(function (u) { return cache.delete(u.url); }));
        }).then(function () {
            var m = meta(); delete m[r.id]; setMeta(m);
            return loadCacheSet();
        }).then(function () {
            paintAll();
            flash('اتمسح مصحف ' + r.ar + ' من جهازك، هيشتغل بالنت لحد ما تنزّله تاني');
        }).catch(function () { flash('مش قادر أمسح التنزيل، جرّب تاني'); });
    }

    if ($('dl-acts')) {
        $('dl-acts').addEventListener('click', function (ev) {
            var b = ev.target.closest ? ev.target.closest('.dl-btn') : null;
            if (!b) return;
            var act = b.getAttribute('data-act');
            var i = dl.active ? dl.r : state.r;
            if (act === 'stop') stopDownload();
            else if (act === 'wipe') askWipe(i);
            else if (act === 'go') startDownload(i);
        });
    }

    /* ---------- boot ---------- */
    restore();
    buildReciters();
    buildList();
    seedProfile(state.n);
    audio.loop = state.loop;
    $('btn-loop').setAttribute('aria-pressed', state.loop ? 'true' : 'false');
    $('btn-loop').classList.toggle('is-on', state.loop);
    paint();
    if (hasSurah(state.n)) audio.src = srcFor(state.n);
    syncPlay();
    syncTime();
    requestAnimationFrame(function () { syncTime(); });
    /* The player only works offline while a service worker controls this page, and a
       visitor may land here without ever opening the home page that registers it. */
    if ('serviceWorker' in navigator) {
        try { navigator.serviceWorker.register('/sw.js').catch(function () {}); } catch (e) {}
    }
    loadCacheSet().then(function () { paintAll(); });
})();
