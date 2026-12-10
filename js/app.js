/* FORMA ARCHITECTS: app.js
 * Application boot, iOS-safe scroll lock, shared overlay & bottom-sheet manager,
 * hero slider, smart catalog (section + archive), project modal, studio & journal
 * renderers, drawer tabs, toast, clipboard copy, and service worker registration.
 * Classic script, shares window.FORMA.
 */
(function () {
  'use strict';
  var F = (window.FORMA = window.FORMA || {});
  var doc = document;
  var root = doc.documentElement;

  function $(id) { return doc.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- Toast ---------- */
  function toast(msg) {
    var box = $('toastBox');
    if (!box || !msg) return;
    while (box.children.length >= 3) {
      box.removeChild(box.firstElementChild);
    }
    var item = doc.createElement('div');
    item.className = 'toast';
    item.textContent = String(msg);
    box.appendChild(item);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        item.classList.add('is-visible');
      });
    });
    setTimeout(function () {
      item.classList.remove('is-visible');
      setTimeout(function () {
        if (item.parentNode) item.parentNode.removeChild(item);
      }, 360);
    }, 3200);
  }
  F.toast = toast;

  /* ---------- iOS-safe Scroll Lock ---------- */
  var lockCount = 0;
  var lockedScrollY = 0;
  function lockScroll() {
    lockCount += 1;
    if (lockCount > 1) return;
    lockedScrollY = window.scrollY || window.pageYOffset || root.scrollTop || 0;
    doc.body.style.position = 'fixed';
    doc.body.style.top = (-lockedScrollY) + 'px';
    doc.body.style.left = '0';
    doc.body.style.right = '0';
    doc.body.style.width = '100%';
    doc.body.classList.add('scroll-locked');
    root.classList.add('scroll-locked');
  }
  function unlockScroll() {
    if (lockCount <= 0) return;
    lockCount -= 1;
    if (lockCount > 0) return;
    doc.body.style.position = '';
    doc.body.style.top = '';
    doc.body.style.left = '';
    doc.body.style.right = '';
    doc.body.style.width = '';
    doc.body.classList.remove('scroll-locked');
    root.classList.remove('scroll-locked');
    try {
      window.scrollTo({ top: lockedScrollY, left: 0, behavior: 'instant' });
    } catch (e) {
      window.scrollTo(0, lockedScrollY);
    }
  }

  /* ---------- Shared Overlay Manager ---------- */
  var FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var overlayStack = [];

  function isVisibleForFocus(node) {
    if (!node || node.hasAttribute('disabled') || node.hidden) return false;
    var cur = node;
    while (cur && cur !== doc.body) {
      if (cur.hidden) return false;
      cur = cur.parentElement;
    }
    var cs = window.getComputedStyle ? getComputedStyle(node) : null;
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
    return node.getClientRects().length > 0;
  }

  function getFocusable(container) {
    if (!container) return [];
    var raw = container.querySelectorAll(FOCUSABLE_SEL);
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      if (isVisibleForFocus(raw[i])) out.push(raw[i]);
    }
    return out;
  }

  function syncMenuButton(isOpen) {
    var btn = $('menuToggleBtn');
    if (!btn) return;
    btn.setAttribute('aria-expanded', String(!!isOpen));
    btn.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
    btn.classList.toggle('is-active', !!isOpen);
  }

  function resetSheetStyles(overlayEl) {
    if (!overlayEl) return;
    var panel = overlayEl.querySelector('.modal-sheet-panel');
    if (panel) {
      panel.classList.remove('dragging');
      panel.style.removeProperty('--sheet-drag-y');
    }
  }

  function findStackIndex(id) {
    for (var i = overlayStack.length - 1; i >= 0; i--) {
      if (overlayStack[i].id === id) return i;
    }
    return -1;
  }

  function openOverlay(id, opts) {
    opts = opts || {};
    var el = $(id);
    if (!el) return;
    var existingIdx = findStackIndex(id);
    if (existingIdx !== -1) {
      var existing = overlayStack.splice(existingIdx, 1)[0];
      overlayStack.push(existing);
      return;
    }
    var openClass = id === 'fullscreenMenu' ? 'is-open' : 'open';
    var dialog = el.querySelector('[role="dialog"]') || el;
    resetSheetStyles(el);
    el.classList.add(openClass);
    el.setAttribute('aria-hidden', 'false');
    if (id === 'fullscreenMenu') syncMenuButton(true);

    overlayStack.push({
      id: id,
      el: el,
      dialog: dialog,
      openClass: openClass,
      opener: opts.opener || doc.activeElement,
      onClose: opts.onClose || null
    });
    F.overlayOpen = overlayStack.length;
    lockScroll();

    requestAnimationFrame(function () {
      var target = opts.initialFocus;
      if (!target || !isVisibleForFocus(target)) {
        var focusables = getFocusable(dialog);
        target = focusables[0] || dialog;
      }
      if (target && target.focus) {
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
      }
    });
  }

  function closeOverlay(id, opts) {
    opts = opts || {};
    var idx = id ? findStackIndex(id) : overlayStack.length - 1;
    if (idx === -1) return;
    var entry = overlayStack.splice(idx, 1)[0];
    entry.el.classList.remove(entry.openClass);
    entry.el.setAttribute('aria-hidden', 'true');
    resetSheetStyles(entry.el);
    if (entry.id === 'fullscreenMenu') syncMenuButton(false);
    F.overlayOpen = overlayStack.length;
    unlockScroll();

    if (typeof entry.onClose === 'function') {
      entry.onClose();
    }
    if (!opts.skipRestoreFocus && entry.opener && doc.contains(entry.opener) && entry.opener.focus) {
      var opener = entry.opener;
      requestAnimationFrame(function () {
        if (doc.contains(opener) && isVisibleForFocus(opener)) {
          try { opener.focus({ preventScroll: true }); } catch (e) { opener.focus(); }
        }
      });
    }
  }

  function closeAllOverlays(opts) {
    opts = opts || {};
    while (overlayStack.length) {
      closeOverlay(overlayStack[overlayStack.length - 1].id, { skipRestoreFocus: !!opts.immediate || overlayStack.length > 1 });
    }
  }

  function initOverlays() {
    /* Close buttons and backdrop click */
    doc.addEventListener('click', function (e) {
      var closeBtn = e.target.closest ? e.target.closest('[data-close]') : null;
      if (closeBtn) {
        var cid = closeBtn.getAttribute('data-close');
        if (cid) closeOverlay(cid);
        return;
      }
      if (e.target && e.target.classList && e.target.classList.contains('modal-overlay') && e.target.classList.contains('open')) {
        closeOverlay(e.target.id);
      }
    });

    /* Esc and focus trap */
    doc.addEventListener('keydown', function (e) {
      if (!overlayStack.length) return;
      var top = overlayStack[overlayStack.length - 1];
      if (e.key === 'Escape') {
        e.preventDefault();
        closeOverlay(top.id);
        return;
      }
      if (e.key === 'Tab') {
        var focusables = getFocusable(top.dialog);
        if (!focusables.length) {
          e.preventDefault();
          if (top.dialog.focus) top.dialog.focus();
          return;
        }
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        var active = doc.activeElement;
        if (!top.dialog.contains(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    /* Bottom sheet swipe-down on mobile (<= 768px) */
    var zones = doc.querySelectorAll('.sheet-swipe-zone[data-swipe-close]');
    for (var i = 0; i < zones.length; i++) {
      (function (zone) {
        var overlayId = zone.getAttribute('data-swipe-close');
        var panel = zone.closest ? zone.closest('.modal-sheet-panel') : zone.parentElement;
        if (!panel) return;
        var activeId = null, startY = 0, lastY = 0, startT = 0;

        zone.addEventListener('pointerdown', function (e) {
          if (window.innerWidth > 768) return;
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          activeId = e.pointerId;
          startY = lastY = e.clientY;
          startT = performance.now();
          panel.classList.add('dragging');
          panel.style.setProperty('--sheet-drag-y', '0px');
          try { zone.setPointerCapture(e.pointerId); } catch (err) {}
        });

        zone.addEventListener('pointermove', function (e) {
          if (e.pointerId !== activeId) return;
          lastY = e.clientY;
          var dy = Math.max(0, lastY - startY);
          panel.style.setProperty('--sheet-drag-y', dy.toFixed(1) + 'px');
        });

        function finishDrag(e) {
          if (e.pointerId !== activeId) return;
          activeId = null;
          try { zone.releasePointerCapture(e.pointerId); } catch (err) {}
          panel.classList.remove('dragging');
          var dy = Math.max(0, lastY - startY);
          var dt = Math.max(1, performance.now() - startT);
          var velocity = dy / dt;
          if (e.type === 'pointerup' && (dy > 90 || (dy > 32 && velocity > 0.45))) {
            panel.style.removeProperty('--sheet-drag-y');
            closeOverlay(overlayId);
          } else {
            panel.style.setProperty('--sheet-drag-y', '0px');
          }
        }
        zone.addEventListener('pointerup', finishDrag);
        zone.addEventListener('pointercancel', finishDrag);
      })(zones[i]);
    }
  }

  F.overlays = {
    open: openOverlay,
    close: closeOverlay,
    closeAll: closeAllOverlays,
    top: function () { return overlayStack.length ? overlayStack[overlayStack.length - 1].id : null; },
    isOpen: function (id) { return findStackIndex(id) !== -1; }
  };

  /* ---------- Hero Slider ---------- */
  function initHero(slides) {
    var layer = $('heroSlidesLayer');
    var dotsWrap = $('heroDots');
    var heroSection = $('home');
    if (!layer || !slides || !slides.length) return;

    var cur = 0;
    var timer = 0;
    var pausedHover = false;
    var pausedFocus = false;
    var slideEls = [];
    var dotEls = [];

    var html = '';
    var dotsHtml = '';
    for (var i = 0; i < slides.length; i++) {
      var s = slides[i];
      var im = s.image || {};
      var eagerAttr = i === 0 ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"';
      html += '<div class="hero-slide' + (i === 0 ? ' is-active' : '') + '" data-slide="' + i + '" aria-hidden="' + (i === 0 ? 'false' : 'true') + '">' +
        '<img class="hero-slide-img img-fade" src="' + esc(im.src || '') + '" alt="' + esc(im.alt || '') + '" width="' + (im.width || 1920) + '" height="' + (im.height || 1080) + '"' + eagerAttr + ' decoding="async" referrerpolicy="no-referrer">' +
        '</div>';
      dotsHtml += '<button type="button" class="hero-dot tap-target' + (i === 0 ? ' is-active' : '') + '" data-slide="' + i + '" aria-label="Slide ' + pad(i + 1) + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '"></button>';
    }
    layer.innerHTML = html;
    if (dotsWrap) dotsWrap.innerHTML = dotsHtml;
    slideEls = Array.prototype.slice.call(layer.querySelectorAll('.hero-slide'));
    dotEls = dotsWrap ? Array.prototype.slice.call(dotsWrap.querySelectorAll('.hero-dot')) : [];

    var eyebrowEl = $('heroEyebrow');
    var title1El = $('heroTitle1');
    var title2El = $('heroTitle2');
    var subEl = $('heroSubtitle');
    var curNumEl = $('slideCurrentNum');
    var totNumEl = $('slideTotalNum');
    if (totNumEl) totNumEl.textContent = pad(slides.length);

    function preloadNext(idx) {
      var next = slides[(idx + 1) % slides.length];
      if (next && next.image && next.image.src) {
        var pre = new Image();
        pre.referrerPolicy = 'no-referrer';
        pre.src = next.image.src;
      }
    }

    function show(idx) {
      cur = (idx + slides.length) % slides.length;
      var s = slides[cur];
      for (var j = 0; j < slideEls.length; j++) {
        var active = j === cur;
        slideEls[j].classList.toggle('is-active', active);
        slideEls[j].setAttribute('aria-hidden', active ? 'false' : 'true');
      }
      for (var d = 0; d < dotEls.length; d++) {
        var dAct = d === cur;
        dotEls[d].classList.toggle('is-active', dAct);
        dotEls[d].setAttribute('aria-pressed', dAct ? 'true' : 'false');
      }
      if (eyebrowEl) eyebrowEl.textContent = s.eyebrow || '';
      if (title1El) title1El.textContent = s.title1 || '';
      if (title2El) title2El.textContent = s.title2 || '';
      if (subEl) subEl.textContent = s.subtitle || '';
      if (curNumEl) curNumEl.textContent = s.index || pad(cur + 1);
      preloadNext(cur);
    }

    function stopAuto() {
      if (timer) { clearInterval(timer); timer = 0; }
    }
    function startAuto() {
      stopAuto();
      if (F.prefersReducedMotion && F.prefersReducedMotion()) return;
      if (doc.hidden || pausedHover || pausedFocus) return;
      timer = setInterval(function () {
        if (doc.hidden || (F.motion && F.motion.overlayIsOpen && F.motion.overlayIsOpen())) return;
        show(cur + 1);
      }, 6500);
    }

    var prevBtn = $('heroPrevBtn');
    var nextBtn = $('heroNextBtn');
    var counterBtn = $('slideCounterBtn');
    if (prevBtn) prevBtn.addEventListener('click', function () { show(cur - 1); startAuto(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { show(cur + 1); startAuto(); });
    if (counterBtn) counterBtn.addEventListener('click', function () { show(cur + 1); startAuto(); });

    if (dotsWrap) {
      dotsWrap.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.hero-dot') : null;
        if (!b) return;
        show(parseInt(b.getAttribute('data-slide'), 10) || 0);
        startAuto();
      });
    }

    if (heroSection) {
      heroSection.addEventListener('mouseenter', function () { pausedHover = true; stopAuto(); });
      heroSection.addEventListener('mouseleave', function () { pausedHover = false; startAuto(); });
      heroSection.addEventListener('focusin', function () { pausedFocus = true; stopAuto(); });
      heroSection.addEventListener('focusout', function (e) {
        if (!heroSection.contains(e.relatedTarget)) { pausedFocus = false; startAuto(); }
      });
      heroSection.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1); startAuto(); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1); startAuto(); }
      });

      /* Swipe support */
      var sx = 0, sy = 0, tracking = false;
      heroSection.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'touch') return;
        sx = e.clientX; sy = e.clientY; tracking = true;
      }, { passive: true });
      heroSection.addEventListener('pointerup', function (e) {
        if (!tracking || e.pointerType !== 'touch') return;
        tracking = false;
        var dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          show(cur + (dx < 0 ? 1 : -1));
          startAuto();
        }
      }, { passive: true });
    }

    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) stopAuto();
      else startAuto();
    });

    if (F.imgFade) F.imgFade(layer);
    show(0);
    startAuto();
  }

  /* ---------- Smart Catalog (Section & Archive) ---------- */
  function createProjectCard(p) {
    var img = (p.images && p.images[0]) || {};
    var art = doc.createElement('article');
    art.className = 'project-card';
    art.setAttribute('data-project-id', String(p.id));
    art.setAttribute('data-category', p.category || '');
    art.setAttribute('data-year', String(p.year || ''));
    art.setAttribute('data-city', p.city || '');
    art.setAttribute('tabindex', '0');
    art.setAttribute('role', 'button');
    art.setAttribute('aria-label', p.number + ' ' + p.title + ', ' + p.location + ', ' + p.year);
    art.innerHTML =
      '<div class="pc-media">' +
        '<img class="img-fade" src="' + esc(img.src || '') + '" alt="' + esc(img.alt || p.title) + '" width="' + (img.width || 1600) + '" height="' + (img.height || 1000) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
      '</div>' +
      '<div class="pc-body">' +
        '<span class="pc-number">' + esc(p.number) + '</span>' +
        '<h3 class="pc-title">' + esc(p.title) + '</h3>' +
        '<span class="pc-city">' + esc(p.city || p.location) + '</span>' +
        '<span class="pc-category">' + esc(p.category) + '</span>' +
        '<span class="pc-year">' + esc(p.year) + '</span>' +
        '<span class="pc-arrow" aria-hidden="true">&#8594;</span>' +
      '</div>';
    return art;
  }

  function createCatalog(cfg, projects, onSelectProject) {
    if (!cfg.gridEl) return null;
    var state = { category: 'ALL', year: 'ALL', city: 'ALL', view: 'grid' };
    var cardMap = new Map();
    var projectMap = new Map();
    var yearsSet = {};
    var citiesSet = {};

    projects.forEach(function (p) {
      projectMap.set(String(p.id), p);
      cardMap.set(String(p.id), createProjectCard(p));
      if (p.year) yearsSet[String(p.year)] = true;
      if (p.city) citiesSet[p.city] = true;
    });

    if (cfg.yearEl) {
      var years = Object.keys(yearsSet).sort(function (a, b) { return Number(b) - Number(a); });
      var yHtml = '<option value="ALL">ALL YEARS</option>';
      years.forEach(function (y) { yHtml += '<option value="' + esc(y) + '">' + esc(y) + '</option>'; });
      cfg.yearEl.innerHTML = yHtml;
    }
    if (cfg.locationEl) {
      var cities = Object.keys(citiesSet).sort();
      var cHtml = '<option value="ALL">ALL LOCATIONS</option>';
      cities.forEach(function (c) { cHtml += '<option value="' + esc(c) + '">' + esc(c) + '</option>'; });
      cfg.locationEl.innerHTML = cHtml;
    }

    var emptyEl = doc.createElement('p');
    emptyEl.className = 'catalog-empty';
    emptyEl.textContent = 'No projects match the selected filters.';

    function matches(p) {
      if (state.category !== 'ALL' && p.category !== state.category) return false;
      if (state.year !== 'ALL' && String(p.year) !== state.year) return false;
      if (state.city !== 'ALL' && p.city !== state.city) return false;
      return true;
    }

    function hidePreview() {
      if (cfg.hoverPreviewEl) cfg.hoverPreviewEl.classList.remove('is-visible');
    }

    function render(animate) {
      var mutate = function () {
        cfg.gridEl.classList.toggle('is-grid', state.view === 'grid');
        cfg.gridEl.classList.toggle('is-list', state.view === 'list');
        var kept = [];
        projects.forEach(function (p) {
          var card = cardMap.get(String(p.id));
          if (matches(p)) {
            kept.push(card);
            cfg.gridEl.appendChild(card);
          } else if (card.parentNode === cfg.gridEl) {
            cfg.gridEl.removeChild(card);
          }
        });
        if (!kept.length) {
          cfg.gridEl.appendChild(emptyEl);
        } else if (emptyEl.parentNode === cfg.gridEl) {
          cfg.gridEl.removeChild(emptyEl);
        }
        if (cfg.countEl) {
          cfg.countEl.textContent = kept.length + (kept.length === 1 ? ' PROJECT' : ' PROJECTS');
        }
      };

      if (animate && F.runFlip) F.runFlip(cfg.gridEl, mutate);
      else mutate();

      if (F.imgFade) F.imgFade(cfg.gridEl);
      if (state.view !== 'list') hidePreview();
    }

    function syncFilterUI() {
      if (cfg.categoryEl) {
        var btns = cfg.categoryEl.querySelectorAll('[data-filter]');
        for (var i = 0; i < btns.length; i++) {
          var active = btns[i].getAttribute('data-filter') === state.category;
          btns[i].classList.toggle('is-active', active);
          btns[i].setAttribute('aria-pressed', String(active));
        }
      }
      if (cfg.yearEl) cfg.yearEl.value = state.year;
      if (cfg.locationEl) cfg.locationEl.value = state.city;
      if (cfg.gridBtn) {
        cfg.gridBtn.classList.toggle('is-active', state.view === 'grid');
        cfg.gridBtn.setAttribute('aria-pressed', String(state.view === 'grid'));
      }
      if (cfg.listBtn) {
        cfg.listBtn.classList.toggle('is-active', state.view === 'list');
        cfg.listBtn.setAttribute('aria-pressed', String(state.view === 'list'));
      }
    }

    if (cfg.categoryEl) {
      cfg.categoryEl.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-filter]') : null;
        if (!btn) return;
        state.category = btn.getAttribute('data-filter') || 'ALL';
        syncFilterUI();
        render(true);
      });
    }
    if (cfg.yearEl) {
      cfg.yearEl.addEventListener('change', function () {
        state.year = cfg.yearEl.value || 'ALL';
        render(true);
      });
    }
    if (cfg.locationEl) {
      cfg.locationEl.addEventListener('change', function () {
        state.city = cfg.locationEl.value || 'ALL';
        render(true);
      });
    }
    if (cfg.resetEl) {
      cfg.resetEl.addEventListener('click', function () {
        state.category = 'ALL';
        state.year = 'ALL';
        state.city = 'ALL';
        syncFilterUI();
        render(true);
      });
    }
    if (cfg.gridBtn) {
      cfg.gridBtn.addEventListener('click', function () {
        if (state.view === 'grid') return;
        state.view = 'grid';
        syncFilterUI();
        render(true);
      });
    }
    if (cfg.listBtn) {
      cfg.listBtn.addEventListener('click', function () {
        if (state.view === 'list') return;
        state.view = 'list';
        syncFilterUI();
        render(true);
      });
    }

    /* Card open (click + keyboard) */
    cfg.gridEl.addEventListener('click', function (e) {
      var card = e.target.closest ? e.target.closest('.project-card') : null;
      if (!card) return;
      hidePreview();
      var p = projectMap.get(card.getAttribute('data-project-id'));
      if (p) onSelectProject(p, card);
    });
    cfg.gridEl.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest ? e.target.closest('.project-card') : null;
      if (!card) return;
      e.preventDefault();
      hidePreview();
      var p = projectMap.get(card.getAttribute('data-project-id'));
      if (p) onSelectProject(p, card);
    });

    /* List hover preview on fine pointers */
    if (cfg.hoverPreviewEl) {
      var pvImg = doc.createElement('img');
      pvImg.className = 'img-fade';
      pvImg.alt = '';
      pvImg.decoding = 'async';
      pvImg.referrerPolicy = 'no-referrer';
      pvImg.width = 360;
      pvImg.height = 240;
      cfg.hoverPreviewEl.innerHTML = '';
      cfg.hoverPreviewEl.appendChild(pvImg);
      var currentPid = null;

      function positionPreview(cx, cy) {
        var pw = cfg.hoverPreviewEl.offsetWidth || 320;
        var ph = cfg.hoverPreviewEl.offsetHeight || 210;
        var x = Math.min(window.innerWidth - pw - 20, cx + 28);
        var y = Math.max(20, Math.min(window.innerHeight - ph - 20, cy - ph * 0.5));
        cfg.hoverPreviewEl.style.transform = 'translate3d(' + x.toFixed(0) + 'px,' + y.toFixed(0) + 'px,0)';
      }

      cfg.gridEl.addEventListener('pointermove', function (e) {
        if (state.view !== 'list' || (F.isFinePointer && !F.isFinePointer())) { hidePreview(); return; }
        if (e.pointerType && e.pointerType === 'touch') return;
        var card = e.target.closest ? e.target.closest('.project-card') : null;
        if (!card) { hidePreview(); return; }
        var pid = card.getAttribute('data-project-id');
        if (pid !== currentPid) {
          currentPid = pid;
          var p = projectMap.get(pid);
          var im = p && p.images && p.images[0];
          if (im && im.src) {
            pvImg.removeAttribute('data-fallback');
            pvImg.src = im.src;
            if (pvImg.complete && pvImg.naturalWidth) pvImg.classList.add('loaded');
          }
        }
        positionPreview(e.clientX, e.clientY);
        cfg.hoverPreviewEl.classList.add('is-visible');
      }, { passive: true });

      cfg.gridEl.addEventListener('pointerleave', hidePreview);
    }

    syncFilterUI();
    render(false);
    return { render: render, reset: function () { state.category = state.year = state.city = 'ALL'; syncFilterUI(); render(false); } };
  }

  /* ---------- Project Modal ---------- */
  function initProjectModal(projects) {
    var modal = $('projectModal');
    if (!modal || !projects || !projects.length) return { open: function () {} };

    var el = {
      heroImg: $('pmHeroImg'),
      counter: $('pmAngleCounter'),
      expandBtn: $('pmOpenLightboxBtn'),
      photoBtn: $('pmModePhotoBtn'),
      planBtn: $('pmModePlanBtn'),
      stagePhoto: $('pmStagePhoto'),
      stagePlan: $('pmStagePlan'),
      thumbs: $('pmThumbs'),
      category: $('pmCategory'),
      title: $('pmTitle'),
      desc: $('pmDesc'),
      year: $('pmYear'),
      location: $('pmLocation'),
      area: $('pmArea'),
      status: $('pmStatus'),
      team: $('pmTeam'),
      materials: $('pmMaterials'),
      inquireBtn: $('pmInquireBtn'),
      nextBtn: $('pmNextBtn'),
      scrollBox: modal.querySelector('.modal-scroll')
    };

    var curProject = null;
    var curAngle = 0;
    var curMode = 'photo';

    function setHeroImage(im) {
      if (!el.heroImg || !im) return;
      if (el.heroImg.getAttribute('data-src-cur') === im.src && el.heroImg.complete && el.heroImg.naturalWidth) {
        el.heroImg.classList.add('loaded');
        return;
      }
      el.heroImg.classList.remove('loaded');
      el.heroImg.removeAttribute('data-fallback');
      el.heroImg.setAttribute('data-src-cur', im.src);
      el.heroImg.width = im.width || 1600;
      el.heroImg.height = im.height || 1000;
      el.heroImg.alt = im.alt || '';
      el.heroImg.src = im.src;
      if (el.heroImg.complete && el.heroImg.naturalWidth) el.heroImg.classList.add('loaded');
    }

    function renderVisual() {
      if (!curProject) return;
      var imgs = curProject.images || [];
      var isPlan = curMode === 'plan';
      if (el.photoBtn) {
        el.photoBtn.classList.toggle('is-active', !isPlan);
        el.photoBtn.setAttribute('aria-pressed', String(!isPlan));
      }
      if (el.planBtn) {
        el.planBtn.classList.toggle('is-active', isPlan);
        el.planBtn.setAttribute('aria-pressed', String(isPlan));
      }
      if (el.stagePhoto) el.stagePhoto.hidden = isPlan;
      if (el.stagePlan) el.stagePlan.hidden = !isPlan;

      if (isPlan) {
        if (el.stagePlan && el.stagePlan.getAttribute('data-for') !== String(curProject.id)) {
          el.stagePlan.innerHTML = F.renderFloorplanSVG ? F.renderFloorplanSVG(curProject) : '';
          el.stagePlan.setAttribute('data-for', String(curProject.id));
        }
      } else {
        var im = imgs[curAngle] || imgs[0];
        setHeroImage(im);
        if (el.counter) el.counter.textContent = pad(curAngle + 1) + ' / ' + pad(imgs.length);
      }

      if (el.thumbs) {
        var btns = el.thumbs.querySelectorAll('.thumb-btn');
        for (var i = 0; i < btns.length; i++) {
          var on = !isPlan && i === curAngle;
          btns[i].classList.toggle('is-active', on);
          btns[i].setAttribute('aria-current', on ? 'true' : 'false');
        }
      }
    }

    function populate(project) {
      curProject = project;
      curAngle = 0;
      curMode = 'photo';
      if (el.stagePlan) el.stagePlan.removeAttribute('data-for');
      if (el.category) el.category.textContent = project.number + ' / ' + project.category;
      if (el.title) el.title.textContent = project.title;
      if (el.desc) el.desc.textContent = project.description || '';
      if (el.year) el.year.textContent = String(project.year || '');
      if (el.location) el.location.textContent = project.location || '';
      if (el.area) el.area.textContent = project.area || '';
      if (el.status) el.status.textContent = project.status || '';
      if (el.team) el.team.textContent = Array.isArray(project.team) ? project.team.join(', ') : (project.team || '');
      if (el.materials) el.materials.textContent = project.materials || '';

      if (el.thumbs) {
        var tHtml = '';
        (project.images || []).forEach(function (im, i) {
          tHtml += '<button type="button" class="thumb-btn' + (i === 0 ? ' is-active' : '') + '" data-angle="' + i + '" aria-label="View ' + esc(im.angle) + '" aria-current="' + (i === 0 ? 'true' : 'false') + '">' +
            '<img class="img-fade" src="' + esc(im.src) + '" alt="" width="' + (im.width || 160) + '" height="' + (im.height || 100) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
            '</button>';
        });
        el.thumbs.innerHTML = tHtml;
        if (F.imgFade) F.imgFade(el.thumbs);
      }
      renderVisual();
      if (el.scrollBox) el.scrollBox.scrollTop = 0;
    }

    if (el.thumbs) {
      el.thumbs.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.thumb-btn') : null;
        if (!b || !curProject) return;
        curAngle = parseInt(b.getAttribute('data-angle'), 10) || 0;
        curMode = 'photo';
        renderVisual();
      });
    }
    if (el.photoBtn) el.photoBtn.addEventListener('click', function () { curMode = 'photo'; renderVisual(); });
    if (el.planBtn) el.planBtn.addEventListener('click', function () { curMode = 'plan'; renderVisual(); });

    function openLb(opener) {
      if (curProject && F.lightbox) {
        F.lightbox.open(curProject, curAngle, curMode, opener || el.expandBtn);
      }
    }
    if (el.expandBtn) el.expandBtn.addEventListener('click', function () { openLb(el.expandBtn); });
    if (el.heroImg) {
      el.heroImg.style.cursor = 'zoom-in';
      el.heroImg.addEventListener('click', function () { openLb(el.expandBtn); });
    }
    if (el.stagePlan) {
      el.stagePlan.style.cursor = 'zoom-in';
      el.stagePlan.addEventListener('click', function () { openLb(el.planBtn); });
    }

    if (el.nextBtn) {
      el.nextBtn.addEventListener('click', function () {
        if (!curProject) return;
        var idx = projects.indexOf(curProject);
        var next = projects[(idx + 1) % projects.length];
        populate(next);
      });
    }

    if (el.inquireBtn) {
      el.inquireBtn.addEventListener('click', function () {
        if (!curProject) return;
        var p = curProject;
        closeOverlay('projectModal', { skipRestoreFocus: true });
        if (F.brief) {
          F.brief.open({
            typology: p.category,
            area: p.area,
            vision: 'Inspired by ' + p.number + ' ' + p.title + ' (' + p.location + '). We are interested in discussing a similar architectural approach.'
          }, el.inquireBtn);
        }
      });
    }

    doc.addEventListener('keydown', function (e) {
      if (F.overlays.top() !== 'projectModal' || !curProject || curMode !== 'photo') return;
      var imgs = curProject.images || [];
      if (imgs.length < 2) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        curAngle = (curAngle - 1 + imgs.length) % imgs.length;
        renderVisual();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        curAngle = (curAngle + 1) % imgs.length;
        renderVisual();
      }
    });

    return {
      open: function (project, opener) {
        populate(project);
        openOverlay('projectModal', { opener: opener });
      }
    };
  }

  /* ---------- Studio Section & Drawer ---------- */
  function initStudio(studioData) {
    if (!studioData) return;
    var processGrid = $('studioProcessGrid');
    if (processGrid && studioData.stages) {
      var pHtml = '';
      studioData.stages.forEach(function (st) {
        pHtml += '<article class="stage-card reveal">' +
          '<p class="stage-num">' + esc(st.n) + '</p>' +
          '<h3 class="stage-title">' + esc(st.title) + '</h3>' +
          '<p class="stage-text">' + esc(st.text) + '</p>' +
          '</article>';
      });
      processGrid.innerHTML = pHtml;
    }

    var swatchWrap = $('materialSwatches');
    var detailPanel = $('materialDetailPanel');
    if (swatchWrap && detailPanel && studioData.materials && studioData.materials.length) {
      var sHtml = '';
      studioData.materials.forEach(function (m, i) {
        sHtml += '<button type="button" class="material-swatch tap-target' + (i === 0 ? ' is-active' : '') + '" data-mat-idx="' + i + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' +
          '<span class="swatch-chip" style="background:' + esc(m.swatch) + '" aria-hidden="true"></span>' +
          '<span class="swatch-name">' + esc(m.name) + '</span>' +
          '</button>';
      });
      swatchWrap.innerHTML = sHtml;

      function selectMat(idx) {
        var m = studioData.materials[idx] || studioData.materials[0];
        var btns = swatchWrap.querySelectorAll('.material-swatch');
        for (var i = 0; i < btns.length; i++) {
          var on = i === idx;
          btns[i].classList.toggle('is-active', on);
          btns[i].setAttribute('aria-pressed', String(on));
        }
        detailPanel.innerHTML =
          '<h4 class="material-detail-name">' + esc(m.name) + '</h4>' +
          '<p class="material-detail-tone">' + esc(m.tone) + '</p>' +
          '<p class="material-detail-text">' + esc(m.text) + '</p>';
      }
      selectMat(0);
      swatchWrap.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.material-swatch') : null;
        if (!btn) return;
        selectMat(parseInt(btn.getAttribute('data-mat-idx'), 10) || 0);
      });
    }

    var galleryGrid = $('studioGalleryGrid');
    if (galleryGrid && studioData.gallery) {
      var gHtml = '';
      studioData.gallery.forEach(function (item) {
        gHtml += '<figure class="gallery-item reveal" data-role="' + esc(item.role || '') + '">' +
          '<img class="img-fade" src="' + esc(item.src) + '" alt="' + esc(item.alt || item.caption || '') + '" width="' + (item.width || 1200) + '" height="' + (item.height || 900) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
          '<figcaption>' + esc(item.caption || '') + '</figcaption>' +
          '</figure>';
      });
      galleryGrid.innerHTML = gHtml;
      if (F.imgFade) F.imgFade(galleryGrid);
    }
  }

  function initDrawer() {
    var tabAbout = $('tabAboutBtn');
    var tabStudio = $('tabStudioBtn');
    var panelAbout = $('tabAboutContent');
    var panelStudio = $('tabStudioContent');
    var startBtn = $('drawerStartBtn');

    function setTab(which) {
      var isAbout = which !== 'studio';
      if (tabAbout) {
        tabAbout.setAttribute('aria-selected', String(isAbout));
        tabAbout.setAttribute('tabindex', isAbout ? '0' : '-1');
      }
      if (tabStudio) {
        tabStudio.setAttribute('aria-selected', String(!isAbout));
        tabStudio.setAttribute('tabindex', !isAbout ? '0' : '-1');
      }
      if (panelAbout) panelAbout.hidden = !isAbout;
      if (panelStudio) panelStudio.hidden = isAbout;
    }

    if (tabAbout) tabAbout.addEventListener('click', function () { setTab('about'); });
    if (tabStudio) tabStudio.addEventListener('click', function () { setTab('studio'); });

    var tabs = [tabAbout, tabStudio].filter(Boolean);
    tabs.forEach(function (t, i) {
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          var next = tabs[(i + 1) % tabs.length];
          setTab(next === tabStudio ? 'studio' : 'about');
          next.focus();
        }
      });
    });

    if (startBtn) {
      startBtn.addEventListener('click', function () {
        closeOverlay('studioDrawerBackdrop', { skipRestoreFocus: true });
        if (F.brief) F.brief.open(null, startBtn);
      });
    }

    return {
      open: function (tab, opener) {
        setTab(tab || 'about');
        openOverlay('studioDrawerBackdrop', { opener: opener });
      }
    };
  }

  /* ---------- Journal Section & Reader ---------- */
  function initJournal(articles) {
    var grid = $('journalGrid');
    var modal = $('journalModal');
    if (!grid || !articles || !articles.length) return;

    var curIdx = 0;
    var html = '';
    articles.forEach(function (a, i) {
      var cv = a.cover || {};
      html += '<article class="journal-card reveal" data-journal-idx="' + i + '" tabindex="0" role="button" aria-label="Read ' + esc(a.title) + '">' +
        '<div class="jc-media">' +
          '<img class="img-fade" src="' + esc(cv.src || '') + '" alt="' + esc(cv.alt || a.title) + '" width="' + (cv.width || 1200) + '" height="' + (cv.height || 800) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
        '</div>' +
        '<div class="jc-body">' +
          '<p class="jc-issue">' + esc(a.issue) + '</p>' +
          '<h3 class="jc-title">' + esc(a.title) + '</h3>' +
          '<p class="jc-meta">' + esc(a.readTime) + '</p>' +
          '<p class="jc-excerpt">' + esc(a.excerpt) + '</p>' +
        '</div>' +
        '</article>';
    });
    grid.innerHTML = html;
    if (F.imgFade) F.imgFade(grid);

    var jmCover = $('jmCover');
    var jmIssue = $('jmIssue');
    var jmReadTime = $('jmReadTime');
    var jmTitle = $('jmTitle');
    var jmBody = $('jmBody');
    var jmNext = $('jmNextArticleBtn');
    var jmScroll = modal ? modal.querySelector('.modal-scroll') : null;

    function renderArticle(idx) {
      curIdx = (idx + articles.length) % articles.length;
      var a = articles[curIdx];
      var cv = a.cover || {};
      if (jmCover) {
        jmCover.classList.remove('loaded');
        jmCover.removeAttribute('data-fallback');
        jmCover.width = cv.width || 1600;
        jmCover.height = cv.height || 900;
        jmCover.alt = cv.alt || a.title;
        jmCover.src = cv.src || '';
        if (jmCover.complete && jmCover.naturalWidth) jmCover.classList.add('loaded');
      }
      if (jmIssue) jmIssue.textContent = a.issue || '';
      if (jmReadTime) jmReadTime.textContent = a.readTime || '';
      if (jmTitle) jmTitle.textContent = a.title || '';
      if (jmBody) {
        var bHtml = '';
        (a.body || []).forEach(function (para) { bHtml += '<p>' + esc(para) + '</p>'; });
        jmBody.innerHTML = bHtml;
      }
      if (jmScroll) jmScroll.scrollTop = 0;
    }

    function openArticle(idx, opener) {
      renderArticle(idx);
      openOverlay('journalModal', { opener: opener });
    }

    grid.addEventListener('click', function (e) {
      var card = e.target.closest ? e.target.closest('.journal-card') : null;
      if (!card) return;
      openArticle(parseInt(card.getAttribute('data-journal-idx'), 10) || 0, card);
    });
    grid.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest ? e.target.closest('.journal-card') : null;
      if (!card) return;
      e.preventDefault();
      openArticle(parseInt(card.getAttribute('data-journal-idx'), 10) || 0, card);
    });
    if (jmNext) {
      jmNext.addEventListener('click', function () { renderArticle(curIdx + 1); });
    }
    var archiveBtn = $('openJournalArchiveBtn');
    if (archiveBtn) {
      archiveBtn.addEventListener('click', function () { openArticle(0, archiveBtn); });
    }
  }

  /* ---------- Clipboard & Social ---------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); });
    }
    return fallbackCopy(text);
  }
  function fallbackCopy(text) {
    return new Promise(function (resolve, reject) {
      try {
        var ta = doc.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.left = '-9999px';
        doc.body.appendChild(ta);
        ta.select();
        var ok = doc.execCommand && doc.execCommand('copy');
        doc.body.removeChild(ta);
        if (ok) resolve(); else reject(new Error('copy failed'));
      } catch (e) {
        reject(e);
      }
    });
  }

  function initGlobalActions(drawerApi) {
    /* Menu toggle */
    var menuBtn = $('menuToggleBtn');
    if (menuBtn) {
      menuBtn.addEventListener('click', function () {
        if (F.overlays.isOpen('fullscreenMenu')) closeOverlay('fullscreenMenu');
        else openOverlay('fullscreenMenu', { opener: menuBtn });
      });
    }

    /* Delegated openers for drawer and brief */
    doc.addEventListener('click', function (e) {
      var drawerTrigger = e.target.closest ? e.target.closest('[data-open-drawer]') : null;
      if (drawerTrigger) {
        var tab = drawerTrigger.getAttribute('data-open-drawer') || 'about';
        if (F.overlays.isOpen('fullscreenMenu')) closeOverlay('fullscreenMenu', { skipRestoreFocus: true });
        drawerApi.open(tab, drawerTrigger);
        return;
      }
      var briefTrigger = e.target.closest ? e.target.closest('[data-open-brief], #openBriefBtn') : null;
      if (briefTrigger) {
        if (F.overlays.isOpen('fullscreenMenu')) closeOverlay('fullscreenMenu', { skipRestoreFocus: true });
        if (F.brief) F.brief.open(null, briefTrigger);
        return;
      }
      var socialBtn = e.target.closest ? e.target.closest('.social-toast-btn[data-social]') : null;
      if (socialBtn) {
        var net = socialBtn.getAttribute('data-social') || 'Social';
        toast('FORMA ARCHITECTS on ' + net + ' · @forma.architects');
      }
    });

    var studioDrawerBtn = $('openStudioDrawerBtn');
    if (studioDrawerBtn) {
      studioDrawerBtn.addEventListener('click', function () {
        drawerApi.open('studio', studioDrawerBtn);
      });
    }

    var archiveBtn = $('openArchiveBtn');
    if (archiveBtn) {
      archiveBtn.addEventListener('click', function () {
        openOverlay('archiveModal', { opener: archiveBtn });
      });
    }

    var copyBtn = $('copyEmailBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var email = copyBtn.getAttribute('data-email') || 'info@forma.studio';
        copyText(email).then(function () {
          toast('Copied ' + email);
        }, function () {
          toast('Email: ' + email);
        });
      });
    }
  }

  /* ---------- Service Worker ---------- */
  function registerSW() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  /* ---------- Boot ---------- */
  function boot() {
    var data = window.FORMA_DATA || {};
    var projects = Array.isArray(data.projects) ? data.projects : [];

    initOverlays();
    if (F.motion && F.motion.init) F.motion.init();
    if (F.lightbox && F.lightbox.init) F.lightbox.init();
    if (F.brief && F.brief.init) F.brief.init();

    initHero(data.hero || []);

    var projectModal = initProjectModal(projects);
    createCatalog({
      gridEl: $('selectedWorkGrid'),
      categoryEl: $('catalogCategoryFilters'),
      yearEl: $('catalogYearFilter'),
      locationEl: $('catalogLocationFilter'),
      resetEl: $('catalogResetBtn'),
      countEl: $('catalogCount'),
      gridBtn: $('viewGridBtn'),
      listBtn: $('viewListBtn'),
      hoverPreviewEl: $('listHoverPreview')
    }, projects, function (project, opener) {
      projectModal.open(project, opener);
    });

    createCatalog({
      gridEl: $('archiveGrid'),
      categoryEl: $('archiveCategoryFilters'),
      yearEl: $('archiveYearFilter'),
      locationEl: $('archiveLocationFilter'),
      resetEl: null,
      countEl: $('archiveCount'),
      gridBtn: $('archiveViewGridBtn'),
      listBtn: $('archiveViewListBtn'),
      hoverPreviewEl: null
    }, projects, function (project, opener) {
      projectModal.open(project, opener);
    });

    initStudio(data.studio);
    var drawerApi = initDrawer();
    initJournal(data.journal || []);

    /* CTA background */
    var ctaImg = $('ctaBgImg');
    if (ctaImg && data.cta && data.cta.src) {
      ctaImg.width = data.cta.width || 1600;
      ctaImg.height = data.cta.height || 900;
      ctaImg.alt = data.cta.alt || '';
      ctaImg.src = data.cta.src;
      if (ctaImg.complete && ctaImg.naturalWidth) ctaImg.classList.add('loaded');
    }

    initGlobalActions(drawerApi);

    if (F.observeReveals) F.observeReveals(doc);
    if (F.motion && F.motion.collectMagnets) F.motion.collectMagnets();
    if (F.imgFade) F.imgFade(doc);

    registerSW();
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
