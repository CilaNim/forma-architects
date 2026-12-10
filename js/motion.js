/* FORMA ARCHITECTS: motion.js
 * Inertial scroll, reveal, magnetic CTA, custom cursor, scroll progress, parallax,
 * FLIP helper and image fade-in/fallback. Classic script, shares window.FORMA.
 */
(function () {
  'use strict';
  var F = (window.FORMA = window.FORMA || {});
  var doc = document;
  var root = doc.documentElement;

  function mq(q) {
    try { return window.matchMedia(q); } catch (e) { return { matches: false, addEventListener: function () {}, addListener: function () {} }; }
  }
  var mqFine = mq('(hover: hover) and (pointer: fine)');
  var mqReduce = mq('(prefers-reduced-motion: reduce)');
  function isFine() { return !!mqFine.matches; }
  function isReduced() { return !!mqReduce.matches; }
  function onMq(m, fn) {
    if (m.addEventListener) m.addEventListener('change', fn);
    else if (m.addListener) m.addListener(fn);
  }

  /* Count of open overlays. app.js increments/decrements through F.motion.setOverlayCount. */
  F.overlayOpen = 0;
  function overlayIsOpen() {
    if (F.overlayOpen > 0) return true;
    return !!doc.querySelector('.modal-overlay.open, #fullscreenMenu.open, #fullscreenMenu.is-open');
  }

  function maxScroll() {
    return Math.max(0, Math.max(root.scrollHeight, doc.body ? doc.body.scrollHeight : 0) - window.innerHeight);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function jump(y) {
    try { window.scrollTo({ top: y, left: 0, behavior: 'instant' }); }
    catch (e) { window.scrollTo(0, y); }
  }

  /* ---------- Inertial wheel scroll ---------- */
  var cur = 0, target = 0, rafId = 0, lastT = 0, lastSet = -1;
  var nativeUntil = 0;
  var tween = null;

  function cancelTween() { tween = null; }

  function loop(t) {
    var dt = Math.min(64, t - lastT || 16.7);
    lastT = t;
    if (Math.abs(window.scrollY - lastSet) > 3 && lastSet >= 0) { // external scroll (keyboard, scrollbar, anchor)
      rafId = 0; lastSet = -1; return;
    }
    var k = 1 - Math.pow(1 - 0.11, dt / 16.667);
    cur += (target - cur) * k;
    if (Math.abs(target - cur) < 0.4) {
      cur = target;
      jump(cur); lastSet = window.scrollY;
      rafId = 0; lastSet = -1;
      return;
    }
    jump(cur);
    lastSet = window.scrollY;
    rafId = requestAnimationFrame(loop);
  }

  function onWheel(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey) return;
    if (!isFine() || isReduced()) return;
    if (overlayIsOpen()) return;
    var tg = e.target;
    if (tg && tg.closest && tg.closest('textarea, select, [data-native-scroll]')) return;
    var now = performance.now();
    var dx = Math.abs(e.deltaX), dy = Math.abs(e.deltaY);
    var trackpadLike = e.deltaMode === 0 && (dy < 40 && dy !== 0 && dx < 40) && (dy % 1 !== 0 || dy < 40);
    if (dx > 0 && dx >= dy * 0.5) trackpadLike = true; // horizontal intent
    if (trackpadLike) { nativeUntil = now + 350; }
    if (trackpadLike || now < nativeUntil) { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; lastSet = -1; } return; }
    if (dy === 0) return;
    e.preventDefault();
    cancelTween();
    var delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
    if (!rafId) { cur = window.scrollY; target = cur; }
    target = clamp(target + delta * 0.9, 0, maxScroll());
    if (!rafId) { lastT = performance.now(); lastSet = window.scrollY; rafId = requestAnimationFrame(loop); }
  }

  /* Programmatic animated scroll, used by anchors. */
  function easeOutExpo(x) { return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); }
  function scrollToY(y, opts) {
    opts = opts || {};
    y = clamp(Math.round(y), 0, maxScroll());
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; lastSet = -1; }
    var from = window.scrollY;
    if (isReduced() || Math.abs(y - from) < 2 || opts.instant) { jump(y); cur = target = y; if (opts.done) opts.done(); return; }
    var dur = clamp(500 + Math.abs(y - from) * 0.35, 600, 1400);
    var token = { y: y };
    tween = token;
    var t0 = performance.now();
    (function step(t) {
      if (tween !== token) return;
      var p = clamp((t - t0) / dur, 0, 1);
      jump(from + (y - from) * easeOutExpo(p));
      if (p < 1) requestAnimationFrame(step);
      else { tween = null; cur = target = y; if (opts.done) opts.done(); }
    })(t0);
  }
  function offsetFor(el) {
    var m = 0;
    try { m = parseFloat(getComputedStyle(el).scrollMarginTop) || 0; } catch (e) {}
    return m;
  }
  function scrollToEl(el, opts) {
    var y = el.getBoundingClientRect().top + window.scrollY - offsetFor(el);
    scrollToY(y, opts);
  }
  function scrollToHash(hash, push) {
    if (!hash || hash === '#') { scrollToY(0); return true; }
    var id = decodeURIComponent(hash.replace(/^#/, ''));
    var el = doc.getElementById(id);
    if (!el) return false;
    scrollToEl(el, {
      done: function () {
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
        try { el.focus({ preventScroll: true }); } catch (e) {}
      }
    });
    if (push) { try { history.pushState(null, '', hash); } catch (e) {} }
    return true;
  }

  function onAnchorClick(e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    if (href === '#' ) { e.preventDefault(); return; }
    if (!doc.getElementById(decodeURIComponent(href.slice(1)))) return;
    e.preventDefault();
    if (F.overlays && F.overlays.closeAll) F.overlays.closeAll({ immediate: true });
    requestAnimationFrame(function () { scrollToHash(href, true); });
  }

  /* ---------- Reveal ---------- */
  var revealIO = null;
  function showEl(el) {
    el.classList.add('is-visible');
    var d = el.style.transitionDelay;
    if (d) setTimeout(function () { el.style.transitionDelay = ''; }, 1600);
  }
  function observeReveals(scope) {
    var list = (scope || doc).querySelectorAll('.reveal:not([data-reveal-bound])');
    if (!list.length) return;
    var i;
    if (isReduced() || !('IntersectionObserver' in window)) {
      for (i = 0; i < list.length; i++) { list[i].setAttribute('data-reveal-bound', '1'); list[i].classList.add('is-visible'); }
      return;
    }
    if (!revealIO) {
      revealIO = new IntersectionObserver(function (entries) {
        var n = 0;
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var el = en.target;
          var custom = el.getAttribute('data-reveal-delay');
          el.style.transitionDelay = (custom != null ? parseInt(custom, 10) : Math.min(n, 6) * 80) + 'ms';
          n++;
          showEl(el);
          revealIO.unobserve(el);
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    }
    for (i = 0; i < list.length; i++) { list[i].setAttribute('data-reveal-bound', '1'); revealIO.observe(list[i]); }
  }

  /* ---------- Magnetic CTA ---------- */
  var mags = [];
  var magRaf = 0;
  var pointer = { x: -9999, y: -9999 };
  function collectMagnets() {
    mags = [];
    var els = doc.querySelectorAll('[data-magnetic], .magnetic, #openBriefBtn');
    for (var i = 0; i < els.length; i++) mags.push({ el: els[i], x: 0, y: 0, tx: 0, ty: 0 });
  }
  function magTick() {
    var active = false;
    for (var i = 0; i < mags.length; i++) {
      var m = mags[i];
      var r = m.el.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = pointer.x - cx, dy = pointer.y - cy;
      var reach = Math.max(r.width, r.height) * 0.5 + 56;
      if (isFine() && !isReduced() && Math.abs(dx) < reach + r.width / 2 && Math.abs(dy) < reach + r.height / 2) {
        m.tx = clamp(dx * 0.28, -14, 14); m.ty = clamp(dy * 0.28, -10, 10);
      } else { m.tx = 0; m.ty = 0; }
      m.x += (m.tx - m.x) * 0.18; m.y += (m.ty - m.y) * 0.18;
      if (Math.abs(m.x - m.tx) < 0.05 && Math.abs(m.y - m.ty) < 0.05) { m.x = m.tx; m.y = m.ty; }
      else active = true;
      var s = m.x === 0 && m.y === 0 ? '' : m.x.toFixed(2) + 'px ' + m.y.toFixed(2) + 'px';
      if (m.s !== s) { m.el.style.translate = s; m.s = s; }
    }
    magRaf = active ? requestAnimationFrame(magTick) : 0;
  }
  function initMagnetic() {
    collectMagnets();
    doc.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      if (!isFine() || isReduced()) return;
      pointer.x = e.clientX; pointer.y = e.clientY;
      if (!magRaf) magRaf = requestAnimationFrame(magTick);
    }, { passive: true });
    doc.addEventListener('pointerleave', function () { pointer.x = pointer.y = -9999; if (!magRaf) magRaf = requestAnimationFrame(magTick); });
  }

  /* ---------- Custom cursor ---------- */
  var cursor = null, cx = 0, cy = 0, cTx = 0, cTy = 0, cRaf = 0, cShown = false;
  var HOVER_SEL = 'a, button, [role="button"], [role="tab"], summary, label, select, input[type="range"], .project-card, .tap-target';
  function cursorTick() {
    cx += (cTx - cx) * 0.22; cy += (cTy - cy) * 0.22;
    var sc = cursor.classList.contains('is-down') ? 0.85 : cursor.classList.contains('is-hover') ? 1.35 : 1;
    cursor.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) scale(' + sc + ')';
    if (Math.abs(cTx - cx) < 0.1 && Math.abs(cTy - cy) < 0.1) { cRaf = 0; return; }
    cRaf = requestAnimationFrame(cursorTick);
  }
  function setCursorMode(on) {
    if (!cursor) return;
    root.classList.toggle('has-custom-cursor', on);
    cursor.classList.toggle('is-active', on);
    if (!on) { cursor.style.opacity = '0'; cursor.classList.remove('is-visible'); cShown = false; }
  }
  function initCursor() {
    cursor = doc.getElementById('customCursor');
    if (!cursor) return;
    cursor.setAttribute('aria-hidden', 'true');
    cursor.style.pointerEvents = 'none';
    cursor.style.transition = 'opacity 0.25s ease, border-color 0.2s ease, background-color 0.2s ease';
    setCursorMode(isFine());
    onMq(mqFine, function () { setCursorMode(isFine()); });
    doc.addEventListener('pointermove', function (e) {
      if (!isFine() || (e.pointerType && e.pointerType === 'touch')) return;
      cTx = e.clientX; cTy = e.clientY;
      if (!cShown) { cx = cTx; cy = cTy; cShown = true; cursor.style.opacity = '1'; cursor.classList.add('is-visible'); cursor.classList.remove('is-hidden'); }
      if (!cRaf) cRaf = requestAnimationFrame(cursorTick);
      var t = e.target;
      var hov = t && t.closest ? t.closest(HOVER_SEL) : null;
      var txt = t && t.closest ? t.closest('input:not([type="range"]):not([type="checkbox"]), textarea') : null;
      cursor.classList.toggle('is-hover', !!hov && !txt);
      cursor.classList.toggle('is-text', !!txt);
    }, { passive: true });
    doc.addEventListener('pointerdown', function () { cursor.classList.add('is-down'); }, { passive: true });
    doc.addEventListener('pointerup', function () { cursor.classList.remove('is-down'); }, { passive: true });
    doc.documentElement.addEventListener('mouseleave', function () { cursor.classList.add('is-hidden'); cursor.classList.remove('is-visible'); cursor.style.opacity = '0'; cShown = false; });
  }

  /* ---------- Scroll progress, navbar, parallax ---------- */
  var els = {};
  var ticking = false;
  var sy = 0;
  function frame() {
    ticking = false;
    var max = maxScroll();
    var p = max > 0 ? clamp(sy / max, 0, 1) : 0;
    if (els.progress) els.progress.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    if (els.nav) {
      var s = sy > 40;
      if (s !== els.navS) {
        els.navS = s;
        els.nav.classList.toggle('scrolled', s);
        els.nav.classList.toggle('is-scrolled', s);
      }
    }
    if (!isReduced()) {
      var vh = window.innerHeight;
      if (els.parallax && sy < vh * 1.2) {
        els.parallax.style.translate = '0px ' + (sy * 0.22).toFixed(1) + 'px';
      }
      if (els.heroContent && sy < vh * 1.2) {
        els.heroContent.style.translate = '0px ' + (sy * -0.1).toFixed(1) + 'px';
        els.heroContent.style.opacity = String(clamp(1 - sy / (vh * 0.85), 0, 1).toFixed(3));
      }
    } else {
      if (els.parallax) els.parallax.style.translate = '';
      if (els.heroContent) { els.heroContent.style.translate = ''; els.heroContent.style.opacity = ''; }
    }
  }
  function onScroll() {
    sy = window.scrollY || root.scrollTop || 0;
    if (!ticking) { ticking = true; requestAnimationFrame(frame); }
  }
  function initScrollFx() {
    els.progress = doc.getElementById('scrollProgress');
    els.nav = doc.getElementById('navbar');
    els.parallax = doc.getElementById('heroParallax');
    els.heroContent = doc.getElementById('heroContent');
    if (els.progress) { els.progress.style.transformOrigin = '0 50%'; els.progress.style.transform = 'scaleX(0)'; }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- FLIP ---------- */
  function visibleRect(el) {
    if (!el.getClientRects().length) return null;
    return el.getBoundingClientRect();
  }
  function runFlip(container, mutate, opts) {
    opts = opts || {};
    if (!container) { if (mutate) mutate(); return; }
    var canAnim = typeof Element !== 'undefined' && Element.prototype.animate && !isReduced();
    if (!canAnim) { if (mutate) mutate(); return; }
    var kids = Array.prototype.slice.call(container.children);
    var first = new Map();
    kids.forEach(function (k) { var r = visibleRect(k); if (r) first.set(k, r); });
    var ghostsCleanup = [];
    if (mutate) mutate();
    var after = Array.prototype.slice.call(container.children);
    var dur = opts.duration || 520;
    var ease = 'cubic-bezier(0.16, 1, 0.3, 1)';
    var idx = 0;
    after.forEach(function (el) {
      var last = visibleRect(el);
      if (!last) return;
      var f = first.get(el);
      var delay = Math.min(idx, 10) * (opts.stagger != null ? opts.stagger : 28);
      idx++;
      var anim;
      if (!f) {
        anim = el.animate(
          [{ opacity: 0, transform: 'translate3d(0,14px,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }],
          { duration: dur, delay: delay, easing: ease, fill: 'backwards' }
        );
      } else {
        var dx = f.left - last.left, dy = f.top - last.top;
        var resized = Math.abs(f.width - last.width) > 6 || Math.abs(f.height - last.height) > 6;
        if (resized) {
          anim = el.animate(
            [{ opacity: 0, transform: 'translate3d(' + (dx * 0.25).toFixed(1) + 'px,' + (dy * 0.25 + 8).toFixed(1) + 'px,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }],
            { duration: dur, delay: delay, easing: ease, fill: 'backwards' }
          );
        } else if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          anim = el.animate(
            [{ transform: 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)' }, { transform: 'translate3d(0,0,0)' }],
            { duration: dur, delay: delay * 0.5, easing: ease, fill: 'backwards' }
          );
        }
      }
      if (anim && anim.finished && anim.finished.catch) anim.finished.catch(function () {});
    });
  }

  /* ---------- Images: fade-in and fallback ---------- */
  function fallbackSrc(w, h) {
    w = w || 1600; h = h || 1000;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' +
      '<rect width="100%" height="100%" fill="#151619"/>' +
      '<path d="M0 0H' + w + 'M0 ' + (h / 2) + 'H' + w + 'M' + (w / 2) + ' 0V' + h + '" stroke="#ffffff" stroke-opacity=".06" stroke-width="2" fill="none"/>' +
      '<rect x="' + (w * 0.5 - 36) + '" y="' + (h * 0.5 - 70) + '" width="72" height="72" fill="none" stroke="#c9a87c" stroke-opacity=".7" stroke-width="3"/>' +
      '<text x="50%" y="' + (h * 0.5 + 44) + '" text-anchor="middle" font-family="Arial,sans-serif" font-size="' + Math.max(18, Math.round(w / 48)) + '" letter-spacing="' + Math.max(4, Math.round(w / 160)) + '" fill="#8f9094">FORMA ARCHITECTS</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  F.fallbackSrc = fallbackSrc;

  function markLoaded(img) { img.classList.add('loaded'); }
  function applyFallback(img) {
    if (img.getAttribute('data-fallback')) { markLoaded(img); return; }
    img.setAttribute('data-fallback', '1');
    img.removeAttribute('srcset');
    var w = parseInt(img.getAttribute('width'), 10) || 1600;
    var h = parseInt(img.getAttribute('height'), 10) || 1000;
    img.src = fallbackSrc(w, h);
    markLoaded(img);
  }
  function imgFade(scope) {
    var list = (scope || doc).querySelectorAll('img');
    for (var i = 0; i < list.length; i++) {
      var im = list[i];
      if (im.complete) {
        if (im.naturalWidth > 0) markLoaded(im);
        else if (im.getAttribute('src') && !im.getAttribute('data-fallback')) applyFallback(im);
      }
    }
  }
  function initImages() {
    doc.addEventListener('load', function (e) {
      var t = e.target;
      if (t && t.tagName === 'IMG') markLoaded(t);
    }, true);
    doc.addEventListener('error', function (e) {
      var t = e.target;
      if (t && t.tagName === 'IMG') applyFallback(t);
    }, true);
    imgFade(doc);
  }

  /* ---------- Boot ---------- */
  function init() {
    initImages();
    initScrollFx();
    initCursor();
    initMagnetic();
    observeReveals(doc);
    window.addEventListener('wheel', onWheel, { passive: false });
    doc.addEventListener('click', onAnchorClick);
    doc.addEventListener('keydown', function (e) {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].indexOf(e.key) !== -1) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; lastSet = -1; }
        cancelTween();
      }
    });
    window.addEventListener('touchstart', function () { cancelTween(); if (rafId) { cancelAnimationFrame(rafId); rafId = 0; lastSet = -1; } }, { passive: true });
    onMq(mqReduce, function () { if (isReduced()) observeReveals(doc); onScroll(); });
    if (location.hash && doc.getElementById(decodeURIComponent(location.hash.slice(1)))) {
      /* browsers handle initial hash natively */
    }
  }

  F.motion = {
    isFine: isFine,
    isReduced: isReduced,
    scrollToY: scrollToY,
    scrollToEl: scrollToEl,
    scrollToHash: scrollToHash,
    observeReveals: observeReveals,
    collectMagnets: collectMagnets,
    imgFade: imgFade,
    overlayIsOpen: overlayIsOpen,
    init: init
  };
  F.runFlip = runFlip;
  F.observeReveals = observeReveals;
  F.imgFade = imgFade;
  F.applyImgFallback = applyFallback;
  F.isFinePointer = isFine;
  F.prefersReducedMotion = isReduced;
})();
