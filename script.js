/* ==========================================================================
   KARYLLE B. MABOLOC — PORTFOLIO SCRIPT
   Animation is driven by GSAP + ScrollTrigger (loaded via CDN in index.html).
   Modules:
     - Utils            small shared helpers
     - Motion            central place for easing/duration + reduced-motion
     - ThemeModule        light/dark mode, persisted + system-aware
     - NavModule            section switching, sliding active indicator
     - RevealModule           ScrollTrigger batch reveal for content
     - MagneticModule          subtle cursor-follow on buttons
     - LightboxModule           GSAP-animated image viewer
     - CopyModule                 "copy" affordance for contact details
     - ToastModule                  transient confirmation message
     - BackToTopModule                floating scroll-to-top control
     - HeaderModule                     hero entrance timeline
     - SplitTextModule                    wraps heading text in per-character spans
     - IntroModule                          full-screen loader, plays once per session
     - CursorModule                           trailing custom cursor with target labels
     - MarqueeModule                            scrolling strip of skill keywords
     - FooterModule                               closing section built from existing copy
   `showSection` stays a global so the existing inline
   onclick="showSection('id')" attributes in the HTML keep working.
   ========================================================================== */

(function () {
  'use strict';

  var hasGSAP = typeof window.gsap !== 'undefined';
  if (hasGSAP && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
  }

  /* ---------------------------------------------------------------------
     Utils
  --------------------------------------------------------------------- */
  var Utils = {
    qs: function (sel, ctx) { return (ctx || document).querySelector(sel); },
    qsa: function (sel, ctx) {
      return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
    },
    on: function (el, evt, handler, opts) {
      if (el) el.addEventListener(evt, handler, opts || false);
    },
    debounce: function (fn, wait) {
      var t;
      return function () {
        var args = arguments, ctx = this;
        clearTimeout(t);
        t = setTimeout(function () { fn.apply(ctx, args); }, wait);
      };
    },
    storageGet: function (key, fallback) {
      try {
        var v = window.localStorage.getItem(key);
        return v === null ? fallback : v;
      } catch (e) { return fallback; }
    },
    storageSet: function (key, value) {
      try { window.localStorage.setItem(key, value); } catch (e) { /* ignore */ }
    },
    sessionGet: function (key, fallback) {
      try {
        var v = window.sessionStorage.getItem(key);
        return v === null ? fallback : v;
      } catch (e) { return fallback; }
    },
    sessionSet: function (key, value) {
      try { window.sessionStorage.setItem(key, value); } catch (e) { /* ignore */ }
    },
    lerp: function (a, b, t) { return a + (b - a) * t; }
  };

  /* ---------------------------------------------------------------------
     Motion — shared GSAP defaults, and the single reduced-motion switch
  --------------------------------------------------------------------- */
  var Motion = (function () {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (hasGSAP) {
      gsap.defaults({ ease: 'power3.out', duration: 0.7 });
    }

    return {
      enabled: hasGSAP && !reduced,
      reduced: reduced,
      ease: {
        base: 'power3.out',
        soft: 'power2.out',
        snap: 'back.out(1.6)',
        elastic: 'elastic.out(1, 0.5)'
      }
    };
  })();

  /* ---------------------------------------------------------------------
     ThemeModule — light/dark toggle, remembers choice, respects OS setting
  --------------------------------------------------------------------- */
  var ThemeModule = (function () {
    var STORAGE_KEY = 'portfolio-theme';
    var toggleBtn;

    function apply(theme) {
      if (theme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
      if (toggleBtn) {
        toggleBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
        toggleBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      }
    }

    function current() {
      return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    }

    function toggle() {
      var next = current() === 'dark' ? 'light' : 'dark';
      apply(next);
      Utils.storageSet(STORAGE_KEY, next);
      if (Motion.enabled) {
        gsap.fromTo('body', { opacity: 0.85 }, { opacity: 1, duration: 0.35, ease: Motion.ease.soft });
      }
    }

    function init() {
      var saved = Utils.storageGet(STORAGE_KEY, null);
      var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      apply(saved || (prefersDark ? 'dark' : 'light'));

      toggleBtn = document.createElement('button');
      toggleBtn.id = 'theme-toggle';
      toggleBtn.className = 'icon-button';
      toggleBtn.type = 'button';
      toggleBtn.title = 'Toggle color theme';
      document.body.appendChild(toggleBtn);
      apply(current());

      Utils.on(toggleBtn, 'click', toggle);
      MagneticModule.wire(toggleBtn, 0.35);

      if (Motion.enabled) {
        gsap.from(toggleBtn, { opacity: 0, scale: 0.5, duration: 0.5, delay: 0.6, ease: Motion.ease.snap });
      }
    }

    return { init: init };
  })();

  /* ---------------------------------------------------------------------
     NavModule — section switching, sliding active indicator, hash sync
  --------------------------------------------------------------------- */
  var NavModule = (function () {
    var nav, buttons = [], sectionIds = [], indicator;

    function idFromButton(btn) {
      var attr = btn.getAttribute('onclick') || '';
      var match = attr.match(/showSection\(['"]([\w-]+)['"]\)/);
      return match ? match[1] : null;
    }

    function moveIndicatorTo(btn, animate) {
      if (!indicator || !btn) return;
      var navRect = nav.getBoundingClientRect();
      var btnRect = btn.getBoundingClientRect();
      var left = btnRect.left - navRect.left;
      var width = btnRect.width;

      if (!Motion.enabled || !animate) {
        indicator.style.transform = 'translateX(' + left + 'px)';
        indicator.style.width = width + 'px';
        return;
      }
      gsap.to(indicator, {
        x: left,
        width: width,
        duration: 0.5,
        ease: Motion.ease.snap
      });
    }

    function setActive(id, animateIndicator) {
      var activeBtn;
      buttons.forEach(function (btn) {
        var isMatch = idFromButton(btn) === id;
        btn.classList.toggle('is-active', isMatch);
        if (isMatch) activeBtn = btn;
      });
      moveIndicatorTo(activeBtn, animateIndicator);
    }

    function animateSectionIn(target) {
      var items = Utils.qsa(':scope > *', target);
      if (!Motion.enabled) {
        if (hasGSAP) gsap.set(items, { clearProps: 'all' });
        return;
      }
      gsap.fromTo(items,
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.6, stagger: 0.06, ease: Motion.ease.base, clearProps: 'transform' }
      );
    }

    function show(id, opts) {
      opts = opts || {};
      var pushHistory = opts.pushHistory !== false;
      var animateIndicator = opts.animateIndicator !== false;
      var current = Utils.qs('.portfolio-section.is-visible');
      var target = document.getElementById(id);
      if (!target || target === current) return;

      setActive(id, animateIndicator);

      function reveal() {
        Utils.qsa('.portfolio-section').forEach(function (s) { s.classList.remove('is-visible'); });
        target.classList.add('is-visible');
        RevealModule.wireSection(target);
        animateSectionIn(target);
      }

      if (Motion.enabled && current) {
        var currentItems = Utils.qsa(':scope > *', current);
        gsap.to(currentItems, {
          opacity: 0,
          y: -12,
          duration: 0.25,
          stagger: 0.02,
          ease: Motion.ease.soft,
          onComplete: reveal
        });
      } else {
        reveal();
      }

      if (pushHistory && window.location.hash !== '#' + id) {
        history.replaceState(null, '', '#' + id);
      }
    }

    function init() {
      nav = Utils.qs('nav');
      buttons = Utils.qsa('.nav-button');
      sectionIds = buttons.map(idFromButton).filter(Boolean);

      indicator = document.createElement('span');
      indicator.className = 'nav-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      nav.insertBefore(indicator, nav.firstChild);

      buttons.forEach(function (btn, i) {
        MagneticModule.wire(btn, 0.25);
        Utils.on(btn, 'keydown', function (e) {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            var dir = e.key === 'ArrowRight' ? 1 : -1;
            var nextIndex = (i + dir + buttons.length) % buttons.length;
            buttons[nextIndex].focus();
            buttons[nextIndex].click();
          }
        });
      });

      var initial = (window.location.hash || '').replace('#', '');
      if (sectionIds.indexOf(initial) === -1) {
        initial = sectionIds[0];
      }
      show(initial, { pushHistory: false, animateIndicator: false });

      Utils.on(window, 'hashchange', function () {
        var id = window.location.hash.replace('#', '');
        if (sectionIds.indexOf(id) !== -1) show(id, { pushHistory: false });
      });

      Utils.on(window, 'resize', Utils.debounce(function () {
        var activeBtn = Utils.qs('.nav-button.is-active');
        moveIndicatorTo(activeBtn, false);
      }, 150));

      if (Motion.enabled) {
        gsap.from(buttons, { opacity: 0, y: -8, duration: 0.5, stagger: 0.05, delay: 0.4, ease: Motion.ease.base });
      }
    }

    return { init: init, show: show };
  })();

  /* ---------------------------------------------------------------------
     RevealModule — ScrollTrigger batch reveal for cards/list items
  --------------------------------------------------------------------- */
  var RevealModule = (function () {
    function wireSection(section) {
      if (!Motion.enabled) return;

      var groups = Utils.qsa('.project-card, .skill-tags li, #certifications > ul > li, .works-grid img', section);
      if (!groups.length) return;

      gsap.set(groups, { opacity: 0, y: 24 });

      ScrollTrigger.batch(groups, {
        start: 'top 88%',
        onEnter: function (batch) {
          gsap.to(batch, { opacity: 1, y: 0, duration: 0.6, stagger: 0.08, ease: Motion.ease.base, overwrite: true });
        },
        once: true
      });

      ScrollTrigger.refresh();
    }

    return { wireSection: wireSection };
  })();

  /* ---------------------------------------------------------------------
     MagneticModule — subtle cursor-follow micro-interaction for buttons
  --------------------------------------------------------------------- */
  var MagneticModule = (function () {
    function wire(el, strength) {
      if (!Motion.enabled || !el) return;
      var xTo = gsap.quickTo(el, 'x', { duration: 0.4, ease: Motion.ease.soft });
      var yTo = gsap.quickTo(el, 'y', { duration: 0.4, ease: Motion.ease.soft });

      Utils.on(el, 'mousemove', function (e) {
        var rect = el.getBoundingClientRect();
        var relX = e.clientX - (rect.left + rect.width / 2);
        var relY = e.clientY - (rect.top + rect.height / 2);
        xTo(relX * (strength || 0.3));
        yTo(relY * (strength || 0.3));
      });

      Utils.on(el, 'mouseleave', function () {
        gsap.to(el, { x: 0, y: 0, duration: 0.5, ease: Motion.ease.elastic });
      });
    }

    return { wire: wire };
  })();

  /* ---------------------------------------------------------------------
     LightboxModule — GSAP-animated click-to-zoom viewer
  --------------------------------------------------------------------- */
  var LightboxModule = (function () {
    var overlay, img, closeBtn, lastFocused, isOpen = false;

    function build() {
      overlay = document.createElement('div');
      overlay.className = 'lightbox';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', 'Image preview');

      img = document.createElement('img');
      overlay.appendChild(img);

      closeBtn = document.createElement('button');
      closeBtn.className = 'lightbox-close';
      closeBtn.type = 'button';
      closeBtn.textContent = '✕';
      closeBtn.setAttribute('aria-label', 'Close preview');
      overlay.appendChild(closeBtn);

      document.body.appendChild(overlay);

      Utils.on(closeBtn, 'click', close);
      Utils.on(overlay, 'click', function (e) { if (e.target === overlay) close(); });
      Utils.on(document, 'keydown', function (e) { if (e.key === 'Escape' && isOpen) close(); });
    }

    function open(src, alt) {
      lastFocused = document.activeElement;
      img.src = src;
      img.alt = alt || '';
      isOpen = true;
      document.body.style.overflow = 'hidden';

      if (Motion.enabled) {
        gsap.set(overlay, { display: 'flex' });
        gsap.set(img, { scale: 0.85, opacity: 0 });
        gsap.to(overlay, { opacity: 1, duration: 0.3, ease: Motion.ease.soft });
        gsap.to(img, { scale: 1, opacity: 1, duration: 0.45, delay: 0.05, ease: Motion.ease.snap });
      } else {
        overlay.style.display = 'flex';
        overlay.style.opacity = 1;
      }
      closeBtn.focus();
    }

    function close() {
      isOpen = false;
      document.body.style.overflow = '';
      if (Motion.enabled) {
        gsap.to(img, { scale: 0.9, opacity: 0, duration: 0.25, ease: Motion.ease.soft });
        gsap.to(overlay, {
          opacity: 0, duration: 0.3, delay: 0.05, ease: Motion.ease.soft,
          onComplete: function () { gsap.set(overlay, { display: 'none' }); }
        });
      } else {
        overlay.style.display = 'none';
        overlay.style.opacity = 0;
      }
      if (lastFocused) lastFocused.focus();
    }

    function wireImages() {
      Utils.qsa('#certifications img, #works img').forEach(function (image) {
        image.setAttribute('tabindex', '0');
        image.setAttribute('role', 'button');
        image.setAttribute('aria-label', 'View larger: ' + (image.alt || 'image'));
        Utils.on(image, 'click', function () { open(image.src, image.alt); });
        Utils.on(image, 'keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(image.src, image.alt); }
        });
      });
    }

    function init() {
      build();
      wireImages();
    }

    return { init: init };
  })();

  /* ---------------------------------------------------------------------
     CopyModule — adds a "copy" affordance next to email / phone
  --------------------------------------------------------------------- */
  var CopyModule = (function () {
    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text);
      }
      var temp = document.createElement('textarea');
      temp.value = text;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      try { document.execCommand('copy'); } catch (e) { /* ignore */ }
      document.body.removeChild(temp);
      return Promise.resolve();
    }

    function wireField(labelText) {
      var items = Utils.qsa('#about li');
      var match = items.filter(function (li) {
        var strong = li.querySelector('strong');
        return strong && strong.textContent.indexOf(labelText) !== -1;
      })[0];
      if (!match) return;

      var value = match.textContent.split(':').slice(1).join(':').trim();
      if (!value) return;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-btn';
      btn.textContent = 'copy';
      Utils.on(btn, 'click', function () {
        copyText(value).then(function () {
          ToastModule.show(labelText + ' copied to clipboard');
        });
      });
      match.appendChild(btn);
    }

    function init() {
      wireField('Email');
      wireField('Phone');
    }

    return { init: init };
  })();

  /* ---------------------------------------------------------------------
     ToastModule — small transient confirmation message
  --------------------------------------------------------------------- */
  var ToastModule = (function () {
    var el, hideTimer;

    function ensure() {
      if (el) return el;
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
      return el;
    }

    function show(message) {
      ensure();
      el.textContent = message;
      clearTimeout(hideTimer);

      if (Motion.enabled) {
        gsap.killTweensOf(el);
        gsap.fromTo(el,
          { opacity: 0, y: 14, xPercent: -50 },
          { opacity: 1, y: 0, xPercent: -50, duration: 0.35, ease: Motion.ease.snap }
        );
        hideTimer = setTimeout(function () {
          gsap.to(el, { opacity: 0, y: 10, xPercent: -50, duration: 0.3, ease: Motion.ease.soft });
        }, 2200);
      } else {
        el.style.opacity = 1;
        hideTimer = setTimeout(function () { el.style.opacity = 0; }, 2200);
      }
    }

    return { show: show };
  })();

  /* ---------------------------------------------------------------------
     BackToTopModule — floating button that appears after scrolling down
  --------------------------------------------------------------------- */
  var BackToTopModule = (function () {
    var btn, visible = false;

    function setVisible(next) {
      if (next === visible) return;
      visible = next;
      if (Motion.enabled) {
        gsap.to(btn, {
          opacity: next ? 1 : 0,
          y: next ? 0 : 10,
          duration: 0.35,
          ease: Motion.ease.soft,
          onStart: function () { if (next) btn.style.pointerEvents = 'auto'; },
          onComplete: function () { if (!next) btn.style.pointerEvents = 'none'; }
        });
      } else {
        btn.style.opacity = next ? 1 : 0;
        btn.style.pointerEvents = next ? 'auto' : 'none';
      }
    }

    function init() {
      btn = document.createElement('button');
      btn.id = 'back-to-top';
      btn.className = 'icon-button';
      btn.type = 'button';
      btn.title = 'Back to top';
      btn.setAttribute('aria-label', 'Back to top');
      btn.textContent = '↑';
      document.body.appendChild(btn);
      MagneticModule.wire(btn, 0.35);

      Utils.on(btn, 'click', function () {
        window.scrollTo({ top: 0, behavior: Motion.reduced ? 'auto' : 'smooth' });
      });

      Utils.on(window, 'scroll', Utils.debounce(function () {
        setVisible(window.scrollY > 400);
      }, 80));
    }

    return { init: init };
  })();

  /* ---------------------------------------------------------------------
     HeaderModule — GSAP entrance timeline for the hero
  --------------------------------------------------------------------- */
  var HeaderModule = (function () {
    function init() {
      var greeting = Utils.qs('header h3');
      var name = Utils.qs('header h1');
      var desc = Utils.qs('header p');

      // split first — appending the caret before this would wipe it out,
      // since split() rebuilds the element's children from its text
      var nameChars = Motion.enabled ? SplitTextModule.split(name) : [];

      if (name && !Motion.reduced) {
        var cursor = document.createElement('span');
        cursor.className = 'cursor';
        cursor.setAttribute('aria-hidden', 'true');
        name.appendChild(cursor);
      }

      if (!Motion.enabled) return;

      gsap.set(nameChars, { opacity: 0, y: '80%' });

      gsap.timeline({ defaults: { ease: Motion.ease.base } })
        .from(greeting, { opacity: 0, y: 14, duration: 0.5 })
        .to(nameChars, { opacity: 1, y: '0%', duration: 0.6, stagger: 0.025, ease: Motion.ease.snap }, '-=0.25')
        .from(desc, { opacity: 0, y: 14, duration: 0.6 }, '-=0.35');
    }
    return { init: init };
  })();

  /* ---------------------------------------------------------------------
     SplitTextModule — wraps each character of a heading in its own span
     so GSAP can stagger them individually. The original text is kept on
     the element via aria-label so screen readers hear one clean phrase.
  --------------------------------------------------------------------- */
  var SplitTextModule = (function () {
    function split(el) {
      if (!el) return [];
      if (el.dataset.split === 'true') return Utils.qsa('.split-char', el);

      var text = el.textContent;
      el.setAttribute('aria-label', text);
      el.textContent = '';

      var chars = text.split('').map(function (ch) {
        var span = document.createElement('span');
        span.className = 'split-char';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = ch === ' ' ? '\u00A0' : ch;
        el.appendChild(span);
        return span;
      });

      el.dataset.split = 'true';
      return chars;
    }

    return { split: split };
  })();

  /* ---------------------------------------------------------------------
     IntroModule — full-screen loading screen shown before the site
     appears. The progress bar and counter track real loading progress
     (every <img> on the page plus the web fonts), not a fake timer, so
     the screen only clears once the page is actually ready — with a
     minimum visible time so it never just flashes on a fast connection,
     and a timeout so a single stuck asset can never block the site
     forever. Plays once per browser tab (sessionStorage).
  --------------------------------------------------------------------- */
  var IntroModule = (function () {
    var SESSION_KEY = 'portfolio-intro-seen';
    var MIN_VISIBLE_MS = 900;
    var MAX_WAIT_MS = 6000;
    var overlay, timeline;

    function finish(done) {
      if (!overlay) { done(); return; }
      var el = overlay;
      overlay = null;
      if (timeline) timeline.kill();
      Utils.sessionSet(SESSION_KEY, '1');
      document.body.classList.remove('intro-lock');

      function remove() {
        if (el.parentNode) el.parentNode.removeChild(el);
        done();
      }

      if (Motion.enabled) {
        gsap.to(el, { opacity: 0, duration: 0.4, ease: Motion.ease.soft, onComplete: remove });
      } else {
        remove();
      }
    }

    // Resolves onProgress(0..1) as each real asset finishes, then calls
    // onDone once everything has settled (or MAX_WAIT_MS has passed).
    function trackRealProgress(onProgress, onDone) {
      var images = Utils.qsa('img');
      var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
      var total = images.length + 1; // +1 for the web fonts
      var loaded = 0;
      var settled = false;

      function tick() {
        loaded = Math.min(total, loaded + 1);
        onProgress(loaded / total);
        if (loaded >= total && !settled) {
          settled = true;
          onDone();
        }
      }

      images.forEach(function (img) {
        if (img.complete) { tick(); return; }
        img.addEventListener('load', tick, { once: true });
        img.addEventListener('error', tick, { once: true }); // a broken image still counts as "settled"
      });

      fontsReady.then(tick, tick);

      setTimeout(function () {
        if (!settled) { settled = true; onProgress(1); onDone(); }
      }, MAX_WAIT_MS);
    }

    function build(done) {
      overlay = document.createElement('div');
      overlay.className = 'intro-screen';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-label', 'Site loading');

      var top = document.createElement('p');
      top.className = 'intro-top';
      top.textContent = 'Portfolio — Karylle B. Maboloc';

      var heading = document.createElement('h2');
      heading.className = 'intro-heading';
      heading.textContent = 'Hello.';

      var progress = document.createElement('div');
      progress.className = 'intro-progress';
      var track = document.createElement('div');
      track.className = 'intro-progress-track';
      var fill = document.createElement('div');
      fill.className = 'intro-progress-fill';
      track.appendChild(fill);
      var counter = document.createElement('div');
      counter.className = 'intro-counter';
      counter.textContent = '0%';
      progress.appendChild(track);
      progress.appendChild(counter);

      var skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.className = 'intro-skip';
      skipBtn.textContent = 'Skip intro';
      Utils.on(skipBtn, 'click', function () { finish(done); });

      var bottom = document.createElement('div');
      bottom.className = 'intro-bottom';
      bottom.appendChild(progress);
      bottom.appendChild(skipBtn);

      overlay.appendChild(top);
      overlay.appendChild(heading);
      overlay.appendChild(bottom);
      document.body.appendChild(overlay);
      document.body.classList.add('intro-lock');

      function onKey(e) {
        if (e.key === 'Escape') {
          document.removeEventListener('keydown', onKey);
          finish(done);
        }
      }
      Utils.on(document, 'keydown', onKey);

      // Two conditions gate the reveal: the assets are actually loaded,
      // and at least MIN_VISIBLE_MS has passed. Whichever finishes last wins.
      var startTime = Date.now();
      var headingDone = !Motion.enabled;
      var assetsDone = false;

      function maybeFinish() {
        if (!headingDone || !assetsDone) return;
        var wait = Math.max(0, MIN_VISIBLE_MS - (Date.now() - startTime));
        setTimeout(function () { finish(done); }, wait);
      }

      trackRealProgress(function (fraction) {
        var pct = Math.round(fraction * 100);
        counter.textContent = pct + '%';
        fill.style.width = pct + '%';
      }, function () {
        assetsDone = true;
        maybeFinish();
      });

      if (!Motion.enabled) return;

      var chars = SplitTextModule.split(heading);
      gsap.set(chars, { opacity: 0, y: '110%' });

      timeline = gsap.timeline({
        onComplete: function () { headingDone = true; maybeFinish(); }
      });
      timeline
        .from(top, { opacity: 0, y: -10, duration: 0.4 })
        .to(chars, { opacity: 1, y: '0%', duration: 0.6, stagger: 0.035, ease: Motion.ease.snap }, '-=0.15');
    }

    function init(done) {
      done = done || function () {};
      if (Utils.sessionGet(SESSION_KEY, null)) { done(); return; }
      build(done);
    }

    return { init: init };
  })();

  /* ---------------------------------------------------------------------
     CursorModule — replaces the system cursor with a small dot and a
     trailing ring that labels what a target does (e.g. "View", "Open").
     Skips itself entirely on touch devices and reduced-motion visitors.
  --------------------------------------------------------------------- */
  var CursorModule = (function () {
    var dot, ring, label;
    var ringPos = { x: 0, y: 0 };
    var mouse = { x: 0, y: 0 };
    var supported = hasGSAP && !Motion.reduced && window.matchMedia &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    function tagTargets() {
      var map = [
        ['.nav-button', 'Go'],
        ['#certifications img, #works img', 'View'],
        ['.project-card a', 'Open'],
        ['#back-to-top', 'Top'],
        ['#theme-toggle', 'Theme']
      ];
      map.forEach(function (pair) {
        Utils.qsa(pair[0]).forEach(function (el) {
          if (!el.hasAttribute('data-cursor')) el.setAttribute('data-cursor', pair[1]);
        });
      });
    }

    function loop() {
      ringPos.x = Utils.lerp(ringPos.x, mouse.x, 0.18);
      ringPos.y = Utils.lerp(ringPos.y, mouse.y, 0.18);
      ring.style.left = ringPos.x + 'px';
      ring.style.top = ringPos.y + 'px';
      requestAnimationFrame(loop);
    }

    function onMove(e) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      dot.style.left = mouse.x + 'px';
      dot.style.top = mouse.y + 'px';

      var target = e.target.closest ? e.target.closest('[data-cursor]') : null;
      if (target) {
        ring.classList.add('is-active');
        label.textContent = target.getAttribute('data-cursor');
      } else {
        ring.classList.remove('is-active');
        label.textContent = '';
      }
    }

    function init() {
      if (!supported) return;

      dot = document.createElement('div');
      dot.className = 'cursor-dot';
      ring = document.createElement('div');
      ring.className = 'cursor-ring';
      label = document.createElement('span');
      label.className = 'cursor-label';
      ring.appendChild(label);

      document.body.appendChild(dot);
      document.body.appendChild(ring);
      document.body.classList.add('has-custom-cursor');

      tagTargets();
      Utils.on(document, 'mousemove', onMove);
      Utils.on(document, 'mouseleave', function () { dot.style.opacity = 0; ring.style.opacity = 0; });
      Utils.on(document, 'mouseenter', function () { dot.style.opacity = 1; ring.style.opacity = 1; });
      requestAnimationFrame(loop);
    }

    return { init: init };
  })();

  /* ---------------------------------------------------------------------
     MarqueeModule — infinite scrolling strip of skill keywords, read
     straight from the Skills list so the ticker never drifts out of
     sync with the copy it's echoing.
  --------------------------------------------------------------------- */
  var MarqueeModule = (function () {
    var FALLBACK = ['IT Student', 'Multimedia Designer', 'Cybersecurity Basics', 'UI/UX Design', 'Network Setup', 'Web Development'];

    function collectTerms() {
      var items = Utils.qsa('#skills-projects > ul:first-of-type > li > strong');
      var terms = items.map(function (el) {
        return el.textContent.replace(/:\s*$/, '').trim();
      }).filter(Boolean);
      return terms.length ? terms : FALLBACK;
    }

    function buildTrack(terms) {
      var track = document.createElement('div');
      track.className = 'marquee-track';
      // duplicated once so the CSS keyframe (0 to -50%) loops seamlessly
      terms.concat(terms).forEach(function (term) {
        var item = document.createElement('span');
        item.className = 'marquee-item';
        item.textContent = term;
        track.appendChild(item);
      });
      return track;
    }

    function init() {
      var nav = Utils.qs('nav');
      if (!nav || !nav.parentNode) return;

      var wrap = document.createElement('div');
      wrap.className = 'marquee';
      wrap.setAttribute('aria-hidden', 'true');
      var track = buildTrack(collectTerms());
      wrap.appendChild(track);
      nav.parentNode.insertBefore(wrap, nav.nextSibling);

      if (!Motion.enabled) track.style.animation = 'none';
    }

    return { init: init };
  })();

  /* ---------------------------------------------------------------------
     FooterModule — closing block built from content that already exists
     on the page (nav sections, About's contact list) so it can't drift
     out of sync with the rest of the site.
  --------------------------------------------------------------------- */
  var FooterModule = (function () {
    function findContact(labelText) {
      var items = Utils.qsa('#about li');
      var match = items.filter(function (li) {
        var strong = li.querySelector('strong');
        return strong && strong.textContent.indexOf(labelText) !== -1;
      })[0];
      if (!match) return null;
      return match.textContent.split(':').slice(1).join(':').trim();
    }

    function buildSectionsCol() {
      var col = document.createElement('div');
      col.className = 'footer-col';
      var h4 = document.createElement('h4');
      h4.textContent = 'Sections';
      var list = document.createElement('ul');
      list.className = 'footer-links';

      Utils.qsa('.nav-button').forEach(function (navBtn) {
        var li = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = navBtn.textContent;
        Utils.on(btn, 'click', function () { navBtn.click(); });
        li.appendChild(btn);
        list.appendChild(li);
      });

      col.appendChild(h4);
      col.appendChild(list);
      return col;
    }

    function buildContactCol() {
      var col = document.createElement('div');
      col.className = 'footer-col';
      var h4 = document.createElement('h4');
      h4.textContent = 'Contact';
      var list = document.createElement('ul');
      list.className = 'footer-links';

      var email = findContact('Email');
      var linkedin = Utils.qs('#about a[href*="linkedin.com"]');
      var github = Utils.qs('#about a[href*="github.com"]');

      [
        email ? { text: email, href: 'mailto:' + email, external: false } : null,
        linkedin ? { text: 'LinkedIn', href: linkedin.href, external: true } : null,
        github ? { text: 'GitHub', href: github.href, external: true } : null
      ].filter(Boolean).forEach(function (item) {
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = item.href;
        a.textContent = item.text;
        if (item.external) { a.target = '_blank'; a.rel = 'noopener'; }
        li.appendChild(a);
        list.appendChild(li);
      });

      col.appendChild(h4);
      col.appendChild(list);
      return col;
    }

    function animateIn(footer) {
      if (!Motion.enabled) return;
      var blocks = Utils.qsa('.footer-col, .footer-bottom', footer);
      gsap.set(blocks, { opacity: 0, y: 16 });
      ScrollTrigger.batch(blocks, {
        start: 'top 92%',
        onEnter: function (batch) {
          gsap.to(batch, { opacity: 1, y: 0, duration: 0.6, stagger: 0.08, ease: Motion.ease.base });
        },
        once: true
      });
    }

    function init() {
      var footer = document.createElement('footer');
      footer.className = 'site-footer';

      var eyebrow = document.createElement('p');
      eyebrow.className = 'eyebrow footer-eyebrow';
      eyebrow.textContent = 'Thanks for scrolling this far';

      var grid = document.createElement('div');
      grid.className = 'footer-grid';

      var tagCol = document.createElement('div');
      tagCol.className = 'footer-col';
      var tagline = document.createElement('p');
      tagline.className = 'footer-tagline';
      tagline.textContent = 'Building secure systems and clean interfaces, one project at a time.';
      tagCol.appendChild(tagline);

      grid.appendChild(tagCol);
      grid.appendChild(buildSectionsCol());
      grid.appendChild(buildContactCol());

      var bottom = document.createElement('div');
      bottom.className = 'footer-bottom';
      var left = document.createElement('span');
      left.textContent = '© ' + new Date().getFullYear() + ' Karylle B. Maboloc';
      var right = document.createElement('span');
      right.textContent = findContact('Location') || '';
      bottom.appendChild(left);
      bottom.appendChild(right);

      footer.appendChild(eyebrow);
      footer.appendChild(grid);
      footer.appendChild(bottom);
      document.body.appendChild(footer);

      animateIn(footer);
    }

    return { init: init };
  })();

  /* ---------------------------------------------------------------------
     Public API — keeps existing inline onclick="showSection(...)" working
  --------------------------------------------------------------------- */
  window.showSection = function (sectionId) {
    NavModule.show(sectionId);
  };

  /* ---------------------------------------------------------------------
     Bootstrap
     Theme applies first so the intro screen and page share the right
     palette immediately. Header/Nav/Lightbox/Copy/BackToTop are deferred
     until the intro finishes, so their entrance animations play right as
     the loader clears instead of finishing unseen behind it.
  --------------------------------------------------------------------- */
  Utils.on(document, 'DOMContentLoaded', function () {
    ThemeModule.init();

    var grain = document.createElement('div');
    grain.className = 'grain';
    grain.setAttribute('aria-hidden', 'true');
    document.body.appendChild(grain);

    CursorModule.init();
    MarqueeModule.init();
    FooterModule.init();

    IntroModule.init(function () {
      HeaderModule.init();
      NavModule.init();
      LightboxModule.init();
      CopyModule.init();
      BackToTopModule.init();
    });
  });
})();