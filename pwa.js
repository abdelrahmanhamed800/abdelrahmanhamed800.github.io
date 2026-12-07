/* Install prompt + service worker for the site. Nothing here touches the Quran player. */
(function () {
    'use strict';

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('/sw.js').catch(function () {});
        });
    }

    var KEY = 'pwa.bar.hidden';
    var bar = null;
    var deferred = null;

    function lang() { return document.documentElement.lang === 'en' ? 'en' : 'ar'; }
    function copy() {
        return lang() === 'en'
            ? { title: 'Put the site on your home screen', sub: 'It opens like an app, no browser bar', btn: 'Install', close: 'Close' }
            : { title: 'ثبّت الموقع على شاشتك', sub: 'يفتح زي التطبيق، من غير شريط المتصفح', btn: 'تثبيت', close: 'إغلاق' };
    }

    function standalone() {
        return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
            window.navigator.standalone === true;
    }

    function hidden() {
        try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
    }

    function style() {
        if (document.getElementById('pwa-style')) return;
        var s = document.createElement('style');
        s.id = 'pwa-style';
        s.textContent =
            '.pwa-bar{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;display:flex;align-items:center;gap:10px;' +
            'padding:12px 14px;border-radius:16px;background:var(--surface,#fff);color:var(--ink,#4d3533);' +
            'border:1px solid var(--line,rgba(77,53,51,.13));box-shadow:0 6px 24px rgba(77,53,51,.16);' +
            'font-family:var(--font-body,system-ui,sans-serif)}' +
            '.pwa-bar[hidden]{display:none}' +
            '.pwa-bar-text{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}' +
            '.pwa-bar-text strong{font-size:14px;font-weight:600}' +
            '.pwa-bar-text span{font-size:12px;color:var(--ink-2,rgba(77,53,51,.74))}' +
            '.pwa-bar-btn{flex:none;border:0;cursor:pointer;padding:9px 16px;border-radius:999px;font:inherit;font-size:13px;' +
            'font-weight:600;background:var(--accent,#3f7a6b);color:#fff}' +
            '.pwa-bar-x{flex:none;border:0;background:transparent;cursor:pointer;font-size:18px;line-height:1;' +
            'color:var(--ink-soft,#6d5f5d);padding:4px 6px}';
        document.head.appendChild(s);
    }

    function build() {
        if (bar) return bar;
        style();
        bar = document.createElement('div');
        bar.className = 'pwa-bar';
        bar.id = 'pwa-bar';
        bar.hidden = true;
        bar.innerHTML = '<div class="pwa-bar-text"><strong id="pwa-bar-title"></strong><span id="pwa-bar-sub"></span></div>' +
            '<button type="button" class="pwa-bar-btn" id="pwa-bar-btn"></button>' +
            '<button type="button" class="pwa-bar-x" id="pwa-bar-x">&times;</button>';
        document.body.appendChild(bar);

        document.getElementById('pwa-bar-btn').addEventListener('click', function () {
            if (!deferred) return;
            deferred.prompt();
            deferred = null;
            hide();
        });
        document.getElementById('pwa-bar-x').addEventListener('click', function () {
            hide();
            try { localStorage.setItem(KEY, '1'); } catch (e) {}
        });
        return bar;
    }

    function fill() {
        var c = copy();
        document.getElementById('pwa-bar-title').textContent = c.title;
        document.getElementById('pwa-bar-sub').textContent = c.sub;
        document.getElementById('pwa-bar-btn').textContent = c.btn;
        document.getElementById('pwa-bar-x').setAttribute('aria-label', c.close);
    }

    function show() {
        if (standalone() || hidden()) return;
        build();
        fill();
        bar.hidden = false;
    }

    function hide() { if (bar) bar.hidden = true; }

    window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        deferred = e;
        show();
    });

    window.addEventListener('appinstalled', function () { deferred = null; hide(); });

    if (window.MutationObserver) {
        new MutationObserver(function () {
            if (bar && !bar.hidden) fill();
        }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }
})();
