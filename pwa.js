/* Install button + service worker for the site. Nothing here touches the Quran player. */
(function () {
    'use strict';

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('/sw.js').catch(function () {});
        });
    }

    var btn = null;
    var hint = null;
    var deferred = null;

    function lang() { return document.documentElement.lang === 'en' ? 'en' : 'ar'; }

    function copy() {
        return lang() === 'en'
            ? {
                btn: 'Install the site on your phone',
                ios: 'In Safari: tap Share, then Add to Home Screen.',
                other: 'Browser menu: Install app or Add to Home Screen.'
            }
            : {
                btn: 'ثبّت الموقع على شاشتك',
                ios: 'من Safari: زر المشاركة، ثم إضافة إلى الشاشة الرئيسية.',
                other: 'من قائمة المتصفح: تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.'
            };
    }

    function standalone() {
        return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
            window.navigator.standalone === true;
    }

    function isIos() {
        return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
            (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    }

    function style() {
        if (document.getElementById('pwa-style')) return;
        var s = document.createElement('style');
        s.id = 'pwa-style';
        s.textContent =
            '.pwa-install-wrap{margin:16px 0 0;text-align:center}' +
            '.pwa-install{display:inline-flex;align-items:center;gap:6px;padding:7px 15px;border-radius:999px;' +
            'border:1px solid var(--line,rgba(77,53,51,.16));background:transparent;' +
            'color:var(--ink-soft,rgba(77,53,51,.66));font-family:inherit;font-size:12px;line-height:1.2;' +
            'cursor:pointer;transition:color .2s ease,border-color .2s ease}' +
            '.pwa-install:hover,.pwa-install:focus-visible{color:var(--ink,#4d3533);border-color:currentColor}' +
            '.pwa-hint{margin:8px 0 0;font-size:11.5px;line-height:1.5;color:var(--ink-soft,rgba(77,53,51,.66))}' +
            '.pwa-hint[hidden]{display:none}';
        document.head.appendChild(s);
    }

    function build() {
        if (btn) return;
        style();
        var wrap = document.createElement('div');
        wrap.className = 'pwa-install-wrap';
        wrap.innerHTML = '<button type="button" class="pwa-install" id="pwa-install"></button>' +
            '<p class="pwa-hint" id="pwa-hint" hidden></p>';
        var foot = document.querySelector('footer');
        if (foot) { foot.appendChild(wrap); } else { document.body.appendChild(wrap); }
        btn = document.getElementById('pwa-install');
        hint = document.getElementById('pwa-hint');
        btn.addEventListener('click', function () {
            if (deferred) {
                deferred.prompt();
                deferred = null;
                return;
            }
            var c = copy();
            hint.textContent = isIos() ? c.ios : c.other;
            hint.hidden = !hint.hidden;
        });
        fill();
    }

    function fill() {
        if (!btn) return;
        var c = copy();
        btn.textContent = c.btn;
        btn.setAttribute('aria-label', c.btn);
        if (hint && !hint.hidden) hint.textContent = isIos() ? c.ios : c.other;
    }

    function ready() {
        if (standalone()) return;
        build();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ready);
    } else {
        ready();
    }

    window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        deferred = e;
        ready();
    });

    window.addEventListener('appinstalled', function () {
        deferred = null;
        var wrap = document.querySelector('.pwa-install-wrap');
        if (wrap) wrap.hidden = true;
    });

    if (window.MutationObserver) {
        new MutationObserver(function () { fill(); })
            .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }
})();
