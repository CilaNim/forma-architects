/* FORMA ARCHITECTS: lightbox.js
 * Fullscreen viewer on #lightboxModal. Photo / Architectural Drawing toggle,
 * zoom 1-3.5x (buttons, dblclick/dbltap, ctrl+wheel, pinch), pan, swipe, keys, thumbs.
 * Focus trap, Esc and focus return come from the shared overlay manager (F.overlays).
 */
(function () {
  'use strict';
  var F = (window.FORMA = window.FORMA || {});
  var MIN = 1, MAX = 3.5;
  var doc = document;
  var el = null;
  var bound = false;
  var st = { project: null, idx: 0, mode: 'photo', s: 1, x: 0, y: 0, isOpen: false };
  var pointers = new Map();
  var gesture = null;
  var lastTap = { t: 0, x: 0, y: 0 };
  var lastTouchDbl = 0;
  var wheelAcc = 0, wheelLock = 0;
  var wcTimer = 0;

  function $(id) { return doc.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function active() { return st.mode === 'plan' ? el.plan : el.img; }

  function bind() {
    if (bound) return true;
    el = {
      root: $('lightboxModal'), stage: $('lbStage'), img: $('lbImg'), plan: $('lbPlanHost'),
      caption: $('lbCaption'), meta: $('lbAngleMeta'), counter: $('lbCounter'),
      prev: $('lbPrevBtn'), next: $('lbNextBtn'), photoBtn: $('lbModePhotoBtn'), planBtn: $('lbModePlanBtn'),
      zout: $('lbZoomOutBtn'), zreset: $('lbZoomResetBtn'), zin: $('lbZoomInBtn'), zlevel: $('lbZoomLevel'),
      thumbs: $('lbThumbs'), close: $('lbCloseBtn')
    };
    if (!el.root || !el.stage || !el.img) return false;
    bound = true;
    el.stage.style.touchAction = 'none';
    el.stage.style.userSelect = 'none';
    el.stage.style.webkitUserSelect = 'none';
    el.img.draggable = false;
    el.img.addEventListener('dragstart', function (e) { e.preventDefault(); });

    on(el.prev, 'click', function () { step(-1); });
    on(el.next, 'click', function () { step(1); });
    on(el.photoBtn, 'click', function () { setMode('photo'); });
    on(el.planBtn, 'click', function () { setMode('plan'); });
    on(el.zin, 'click', function () { zoomBy(1.5); });
    on(el.zout, 'click', function () { zoomBy(1 / 1.5); });
    on(el.zreset, 'click', function () { resetZoom(); });
    on(el.close, 'click', function () { close(); });

    el.stage.addEventListener('pointerdown', onPointerDown);
    el.stage.addEventListener('pointermove', onPointerMove);
    el.stage.addEventListener('pointerup', onPointerUp);
    el.stage.addEventListener('pointercancel', onPointerUp);
    el.stage.addEventListener('dblclick', onDblClick);
    el.stage.addEventListener('wheel', onWheel, { passive: false });
    doc.addEventListener('keydown', onKey);
    window.addEventListener('resize', function () { if (st.isOpen) { clampPan(); apply(); } });
    return true;
  }
  function on(n, ev, fn) { if (n) n.addEventListener(ev, fn); }

  /* ---------- state -> DOM ---------- */
  function images() { return (st.project && st.project.images) || []; }

  function renderThumbs() {
    if (!el.thumbs) return;
    var html = '';
    images().forEach(function (im, i) {
      html += '<button type="button" class="thumb-btn" data-i="' + i + '" aria-label="View ' + esc(im.angle) + '" aria-current="false">' +
        '<img class="img-fade" src="' + esc(im.src) + '" alt="" width="' + (im.width || 160) + '" height="' + (im.height || 100) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer"></button>';
    });
    el.thumbs.innerHTML = html;
    el.thumbs.onclick = function (e) {
      var b = e.target.closest ? e.target.closest('.thumb-btn') : null;
      if (!b) return;
      var i = parseInt(b.getAttribute('data-i'), 10);
      st.mode = 'photo';
      go(i, true);
    };
    if (F.imgFade) F.imgFade(el.thumbs);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function setSrc(im) {
    var img = el.img;
    var src = im.src;
    if (img.getAttribute('data-src-cur') === src && img.complete && img.naturalWidth) { img.classList.add('loaded'); return; }
    img.classList.remove('loaded');
    img.removeAttribute('data-fallback');
    img.setAttribute('data-src-cur', src);
    img.width = im.width || 1600; img.height = im.height || 1000;
    img.alt = im.alt || '';
    img.src = src;
    if (img.complete && img.naturalWidth) img.classList.add('loaded');
  }

  function render() {
    var p = st.project;
    if (!p) return;
    var imgs = images();
    var im = imgs[st.idx] || imgs[0];
    var isPlan = st.mode === 'plan';
    el.root.setAttribute('data-mode', st.mode);
    if (el.photoBtn) {
      el.photoBtn.setAttribute('aria-pressed', String(!isPlan));
      el.photoBtn.classList.toggle('is-active', !isPlan);
    }
    if (el.planBtn) {
      el.planBtn.setAttribute('aria-pressed', String(isPlan));
      el.planBtn.classList.toggle('is-active', isPlan);
    }
    if (el.img) el.img.hidden = isPlan;
    if (el.plan) el.plan.hidden = !isPlan;
    if (isPlan) {
      if (el.plan.getAttribute('data-for') !== String(p.id)) {
        el.plan.innerHTML = F.renderFloorplanSVG ? F.renderFloorplanSVG(p) : '';
        el.plan.setAttribute('data-for', String(p.id));
      }
      el.plan.setAttribute('role', 'img');
      el.plan.setAttribute('aria-label', 'Architectural ground floor plan of ' + p.title);
      el.img.style.transform = '';
    } else if (im) {
      setSrc(im);
      el.plan.style.transform = '';
    }
    var total = imgs.length;
    if (el.counter) el.counter.textContent = isPlan ? 'PLAN' : pad(st.idx + 1) + ' / ' + pad(total);
    if (el.caption) el.caption.textContent = p.title + (isPlan ? ': Ground Floor Plan' : ': ' + (im ? im.angle : ''));
    if (el.meta) el.meta.textContent = p.number + ' / ' + p.location + ' / ' + p.year + ' / ' + p.area;
    if (el.prev) el.prev.disabled = isPlan || total < 2;
    if (el.next) el.next.disabled = isPlan || total < 2;
    if (el.thumbs) {
      var bs = el.thumbs.querySelectorAll('.thumb-btn');
      for (var i = 0; i < bs.length; i++) {
        var a = !isPlan && i === st.idx;
        bs[i].classList.toggle('is-active', a);
        bs[i].setAttribute('aria-current', a ? 'true' : 'false');
        if (a) {
          var t = el.thumbs, b = bs[i];
          var left = b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2;
          if (t.scrollTo) t.scrollTo({ left: left, behavior: 'auto' }); else t.scrollLeft = left;
        }
      }
    }
    preloadNeighbours();
    apply();
  }

  function preloadNeighbours() {
    var imgs = images();
    if (imgs.length < 2) return;
    [1, -1].forEach(function (d) {
      var n = imgs[(st.idx + d + imgs.length) % imgs.length];
      if (n) { var i = new Image(); i.referrerPolicy = 'no-referrer'; i.src = n.src; }
    });
  }

  /* ---------- zoom / pan ---------- */
  function clampPan() {
    var a = active();
    if (!a || !el.stage) return;
    if (st.s <= 1.001) { st.s = 1; st.x = 0; st.y = 0; return; }
    var sw = el.stage.clientWidth, sh = el.stage.clientHeight;
    var w = a.offsetWidth * st.s, h = a.offsetHeight * st.s;
    var mx = Math.max(0, (w - sw) / 2), my = Math.max(0, (h - sh) / 2);
    st.x = clamp(st.x, -mx, mx);
    st.y = clamp(st.y, -my, my);
  }
  function apply() {
    var a = active();
    if (!a) return;
    a.style.transformOrigin = '50% 50%';
    a.style.transform = (st.s === 1 && !st.x && !st.y) ? '' : 'translate3d(' + st.x.toFixed(1) + 'px,' + st.y.toFixed(1) + 'px,0) scale(' + st.s.toFixed(3) + ')';
    a.style.willChange = 'transform';
    clearTimeout(wcTimer);
    wcTimer = setTimeout(function () { a.style.willChange = ''; }, 220);
    var z = st.s > 1.001;
    el.stage.classList.toggle('is-zoomed', z);
    el.stage.style.cursor = gesture && gesture.type === 'pan' ? 'grabbing' : (z ? 'grab' : 'zoom-in');
    if (el.zlevel) el.zlevel.textContent = Math.round(st.s * 100) + '%';
    setDisabled(el.zin, st.s >= MAX - 0.001);
    setDisabled(el.zout, st.s <= MIN + 0.001);
    setDisabled(el.zreset, !z);
  }
  function setDisabled(b, v) {
    if (!b) return;
    if (v && doc.activeElement === b) {
      var alt = (b === el.zin ? el.zout : el.zin);
      if (alt && !alt.disabled) alt.focus(); else if (el.close) el.close.focus();
    }
    b.disabled = v;
  }
  function stagePoint(cx, cy) {
    var r = el.stage.getBoundingClientRect();
    return { x: cx - (r.left + r.width / 2), y: cy - (r.top + r.height / 2) };
  }
  function zoomAt(s2, px, py) {
    s2 = clamp(s2, MIN, MAX);
    var r = s2 / st.s;
    st.x = px - (px - st.x) * r;
    st.y = py - (py - st.y) * r;
    st.s = s2;
    clampPan();
    apply();
  }
  function zoomBy(f) { zoomAt(st.s * f, 0, 0); }
  function resetZoom() { st.s = 1; st.x = 0; st.y = 0; apply(); }

  /* ---------- navigation ---------- */
  function go(i, force) {
    var n = images().length;
    if (!n) return;
    i = (i + n) % n;
    if (i === st.idx && !force && st.mode === 'photo') return;
    st.idx = i;
    st.s = 1; st.x = 0; st.y = 0;
    render();
  }
  function step(d) {
    if (st.mode === 'plan') return;
    go(st.idx + d, true);
  }
  function setMode(m) {
    if (st.mode === m) return;
    st.mode = m;
    st.s = 1; st.x = 0; st.y = 0;
    render();
  }

  /* ---------- pointer gestures ---------- */
  function onPointerDown(e) {
    if (!st.isOpen) return;
    if (e.target.closest && e.target.closest('button, a, input')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { el.stage.setPointerCapture(e.pointerId); } catch (err) {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), type: e.pointerType });
    if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      gesture = { type: 'pinch', dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1, mx: (pts[0].x + pts[1].x) / 2, my: (pts[0].y + pts[1].y) / 2 };
    } else if (pointers.size === 1) {
      gesture = { type: st.s > 1.001 ? 'pan' : 'swipe', ox: st.x, oy: st.y, moved: false };
      if (gesture.type === 'pan') { el.stage.classList.add('is-panning'); apply(); }
    }
  }
  function onPointerMove(e) {
    var p = pointers.get(e.pointerId);
    if (!p || !gesture) return;
    p.x = e.clientX; p.y = e.clientY;
    if (gesture.type === 'pinch' && pointers.size >= 2) {
      var pts = Array.from(pointers.values());
      var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      var mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      var c = stagePoint(mx, my);
      var s2 = clamp(st.s * (d / gesture.dist), MIN, MAX);
      var r = s2 / st.s;
      st.x = c.x - (c.x - st.x) * r + (mx - gesture.mx);
      st.y = c.y - (c.y - st.y) * r + (my - gesture.my);
      st.s = s2;
      gesture.dist = d; gesture.mx = mx; gesture.my = my;
      clampPan(); apply();
      e.preventDefault();
    } else if (gesture.type === 'pan') {
      var dx = e.clientX - p.sx, dy = e.clientY - p.sy;
      if (Math.abs(dx) + Math.abs(dy) > 3) gesture.moved = true;
      st.x = gesture.ox + dx; st.y = gesture.oy + dy;
      clampPan(); apply();
    } else if (gesture.type === 'swipe') {
      if (Math.abs(e.clientX - p.sx) + Math.abs(e.clientY - p.sy) > 6) gesture.moved = true;
    }
  }
  function onPointerUp(e) {
    var p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    try { el.stage.releasePointerCapture(e.pointerId); } catch (err) {}
    var g = gesture;
    if (pointers.size === 0) {
      el.stage.classList.remove('is-panning');
      gesture = null;
      if (g && g.type === 'swipe' && e.type === 'pointerup') {
        var dx = e.clientX - p.sx, dy = e.clientY - p.sy, dt = performance.now() - p.t;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3 && dt < 700 && st.s <= 1.001) {
          step(dx < 0 ? 1 : -1);
          return;
        }
        if (dy > 120 && Math.abs(dy) > Math.abs(dx) * 1.5 && dt < 700 && p.type === 'touch') { close(); return; }
      }
      if (p.type === 'touch' && e.type === 'pointerup' && (!g || !g.moved)) {
        var now = performance.now();
        if (now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 36) {
          lastTouchDbl = now;
          toggleZoomAt(e.clientX, e.clientY);
          lastTap.t = 0;
        } else { lastTap = { t: now, x: e.clientX, y: e.clientY }; }
      }
      apply();
    } else if (pointers.size === 1) {
      var rest = Array.from(pointers.values())[0];
      rest.sx = rest.x; rest.sy = rest.y;
      gesture = { type: st.s > 1.001 ? 'pan' : 'swipe', ox: st.x, oy: st.y, moved: true };
    }
  }
  function toggleZoomAt(cx, cy) {
    var c = stagePoint(cx, cy);
    if (st.s > 1.05) { st.s = 1; st.x = 0; st.y = 0; apply(); }
    else zoomAt(2.5, c.x, c.y);
  }
  function onDblClick(e) {
    if (!st.isOpen) return;
    if (performance.now() - lastTouchDbl < 600) return;
    if (e.target.closest && e.target.closest('button')) return;
    toggleZoomAt(e.clientX, e.clientY);
  }
  function onWheel(e) {
    if (!st.isOpen) return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      var c = stagePoint(e.clientX, e.clientY);
      var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomAt(st.s * Math.exp(-dy * 0.012), c.x, c.y);
      return;
    }
    if (st.s > 1.001) {
      e.preventDefault();
      st.x -= e.deltaX; st.y -= e.deltaY;
      clampPan(); apply();
      return;
    }
    var now = performance.now();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      e.preventDefault();
      if (now < wheelLock) return;
      wheelAcc += e.deltaX;
      if (Math.abs(wheelAcc) > 70) {
        step(wheelAcc > 0 ? 1 : -1);
        wheelAcc = 0; wheelLock = now + 480;
      }
      clearTimeout(onWheel._t);
      onWheel._t = setTimeout(function () { wheelAcc = 0; }, 180);
    } else {
      e.preventDefault();
    }
  }

  /* ---------- keyboard ---------- */
  function isTop() {
    if (F.overlays && F.overlays.top) return F.overlays.top() === 'lightboxModal';
    return true;
  }
  function onKey(e) {
    if (!st.isOpen || !isTop()) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowLeft': e.preventDefault(); step(-1); break;
      case 'ArrowRight': e.preventDefault(); step(1); break;
      case '+': case '=': e.preventDefault(); zoomBy(1.4); break;
      case '-': case '_': e.preventDefault(); zoomBy(1 / 1.4); break;
      case '0': e.preventDefault(); resetZoom(); break;
      default: break;
    }
  }

  /* ---------- open / close ---------- */
  function open(project, angleIndex, mode, opener) {
    if (!project || !bind()) return;
    st.project = project;
    st.idx = clamp(parseInt(angleIndex, 10) || 0, 0, Math.max(0, (project.images || []).length - 1));
    st.mode = mode === 'plan' ? 'plan' : 'photo';
    st.s = 1; st.x = 0; st.y = 0;
    st.isOpen = true;
    if (el.plan) el.plan.removeAttribute('data-for');
    renderThumbs();
    render();
    if (F.overlays && F.overlays.open) {
      F.overlays.open('lightboxModal', { opener: opener || doc.activeElement, onClose: onClosed, initialFocus: el.close });
    } else {
      el.root.classList.add('open');
      el.root.setAttribute('aria-hidden', 'false');
    }
  }
  function onClosed() {
    st.isOpen = false;
    pointers.clear(); gesture = null;
    if (el) {
      el.stage.classList.remove('is-panning', 'is-zoomed');
      el.img.style.transform = ''; el.plan.style.transform = '';
    }
  }
  function close() {
    if (!st.isOpen) return;
    if (F.overlays && F.overlays.close) F.overlays.close('lightboxModal');
    else { el.root.classList.remove('open'); el.root.setAttribute('aria-hidden', 'true'); onClosed(); }
  }

  F.lightbox = {
    init: bind,
    open: open,
    close: close,
    isOpen: function () { return st.isOpen; },
    state: st
  };
})();
