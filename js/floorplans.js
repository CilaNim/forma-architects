/* FORMA ARCHITECTS — Deterministic Procedural Architectural CAD Floorplans */
(function (root) {
  'use strict';

  var FORMA = root.FORMA = root.FORMA || {};
  var BG = '#0f1012', FG = '#eae8e3', DIM = 'rgba(234,232,227,0.35)';
  var MID = 'rgba(234,232,227,0.62)', FAINT = 'rgba(234,232,227,0.12)';
  var SUBGRID = 'rgba(234,232,227,0.045)', ACCENT = '#c9a87c';
  var FONT = "'Inter',Arial,sans-serif";
  var PX_PER_M = 24; // Exact 1:200 metric scale (5m = 120 SVG units)

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function f(v) { return Math.round(v * 10) / 10; }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function hashStr(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function parseArea(areaStr) {
    if (typeof areaStr === 'number' && isFinite(areaStr)) return areaStr;
    var m = String(areaStr || '').replace(/,/g, '').match(/\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : 900;
  }

  function sanitizeId(raw) {
    return String(raw == null ? '0' : raw).replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  function resolveSeed(p) {
    if (p && p.plan && p.plan.seed != null) {
      if (typeof p.plan.seed === 'number' && isFinite(p.plan.seed)) return (p.plan.seed >>> 0) || 1;
      return hashStr(String(p.plan.seed));
    }
    var key = (p && (p.slug || p.title || p.number || p.id)) || 'forma';
    return hashStr(String(key) + '|' + String((p && p.year) || '2024') + '|' + String((p && p.number) || '01'));
  }

  function resolveKind(p, rand) {
    var rawKind = (p && p.plan && p.plan.kind) ? String(p.plan.kind).toLowerCase() : '';
    var title = (p && p.title) ? String(p.title).toLowerCase() : '';
    var cat = (p && p.category) ? String(p.category).toUpperCase() : 'RESIDENTIAL';
    function match(s) {
      if (!s) return null;
      if (/courtyard|court|patio|cloister|u-shape/.test(s)) return 'courtyard';
      if (/pavilion|water|desert|canopy|sanctuary/.test(s)) return 'pavilion';
      if (/cliff|basalt|cantilever|ridge|coastal|villa/.test(s)) return 'cliff';
      if (/gallery|cultural|museum|kunsthalle|atelier|exhibition/.test(s)) return 'gallery';
      if (/monolith|tower|hq|headquarters|office|core/.test(s)) return 'monolith';
      if (/linear|urban|bar|townhouse|strip/.test(s)) return 'linear';
      return null;
    }
    var k = match(rawKind) || match(title);
    if (k) return k;
    if (cat === 'PAVILION') return 'pavilion';
    if (cat === 'CULTURAL') return 'gallery';
    if (cat === 'COMMERCIAL') return 'monolith';
    return ['courtyard', 'linear', 'cliff'][Math.floor(rand() * 3)];
  }

  function makeGrid(rand, kind) {
    var hBase = kind === 'linear' ? [5.8, 6.8, 7.2, 6.4, 5.8]
      : kind === 'monolith' ? [6.4, 7.2, 7.0, 7.2, 6.4]
      : kind === 'gallery' ? [6.6, 7.4, 6.8, 7.2, 6.2]
      : kind === 'pavilion' ? [5.8, 6.8, 7.4, 6.8, 5.8]
      : kind === 'cliff' ? [6.2, 7.0, 7.4, 6.6, 6.0]
      : [6.0, 6.8, 7.2, 6.8, 6.0];
    var vBase = kind === 'monolith' ? [4.4, 4.5, 4.5, 4.4]
      : kind === 'gallery' ? [4.5, 4.4, 4.4, 4.3]
      : kind === 'linear' ? [4.1, 4.4, 4.4, 4.1]
      : [4.2, 4.5, 4.5, 4.2];
    var hM = [], vM = [], sumH = 0, sumV = 0, i;
    for (i = 0; i < 5; i++) {
      var hm = clamp(Math.round((hBase[i] + (rand() - 0.5) * 1.4) * 4) / 4, 5.0, 7.75);
      hM.push(hm); sumH += hm;
    }
    if (sumH > 35.5) {
      var sh = 35.5 / sumH; sumH = 0;
      for (i = 0; i < 5; i++) { hM[i] = Math.round(hM[i] * sh * 4) / 4; sumH += hM[i]; }
    }
    for (i = 0; i < 4; i++) {
      var vm = clamp(Math.round((vBase[i] + (rand() - 0.5) * 0.8) * 4) / 4, 3.75, 4.75);
      vM.push(vm); sumV += vm;
    }
    if (sumV > 17.75) {
      var sv = 17.75 / sumV; sumV = 0;
      for (i = 0; i < 4; i++) { vM[i] = Math.round(vM[i] * sv * 4) / 4; sumV += vM[i]; }
    }
    var startX = clamp(Math.round(616 - (sumH * PX_PER_M) / 2), 182, 260);
    var startY = clamp(Math.round(350 - (sumV * PX_PER_M) / 2), 134, 172);
    var xs = [startX], ys = [startY], acc = startX;
    for (i = 0; i < 5; i++) { acc += hM[i] * PX_PER_M; xs.push(Math.round(acc)); }
    acc = startY;
    for (i = 0; i < 4; i++) { acc += vM[i] * PX_PER_M; ys.push(Math.round(acc)); }
    return { xs: xs, ys: ys, hM: hM, vM: vM };
  }

  function gx(g, c) {
    var i = Math.floor(c), fr = c - i;
    if (i >= g.xs.length - 1) return g.xs[g.xs.length - 1];
    if (i < 0) return g.xs[0];
    return g.xs[i] + (g.xs[i + 1] - g.xs[i]) * fr;
  }
  function gy(g, r) {
    var i = Math.floor(r), fr = r - i;
    if (i >= g.ys.length - 1) return g.ys[g.ys.length - 1];
    if (i < 0) return g.ys[0];
    return g.ys[i] + (g.ys[i + 1] - g.ys[i]) * fr;
  }
  function box(g, c1, r1, c2, r2) {
    var x1 = gx(g, c1), y1 = gy(g, r1);
    return { x: x1, y: y1, w: gx(g, c2) - x1, h: gy(g, r2) - y1 };
  }
  function wl(g, c1, r1, c2, r2, type, ops) {
    return { x1: gx(g, c1), y1: gy(g, r1), x2: gx(g, c2), y2: gy(g, r2), type: type || 'ext', openings: ops || [] };
  }
  function rm(g, c1, r1, c2, r2, name, isExt) {
    var b = box(g, c1, r1, c2, r2);
    return { x: b.x, y: b.y, w: b.w, h: b.h, name: name, isExterior: !!isExt };
  }

  function pickRoomNames(cat, kind) {
    if (cat === 'CULTURAL') {
      return { main: 'MAIN GALLERY', secondary: 'EXHIBITION HALL', dining: 'READING LOUNGE', kitchen: 'ARCHIVE VAULT',
        foyer: 'ATRIUM FOYER', suite: 'NORTH GALLERY', study: 'CURATORIAL', court: 'SCULPTURE COURT',
        terrace: 'ARRIVAL PLAZA', spine: 'GALLERY WALK', lounge: 'AUDITORIUM' };
    }
    if (cat === 'COMMERCIAL') {
      return { main: 'OPEN STUDIO', secondary: 'CLIENT GALLERY', dining: 'BOARDROOM', kitchen: 'LOUNGE',
        foyer: 'ATRIUM LOBBY', suite: 'EXECUTIVE SUITE', study: 'MEETING ROOM', court: 'INTERNAL COURT',
        terrace: 'ENTRY LOGGIA', spine: 'CIRCULATION', lounge: 'DESIGN LAB' };
    }
    if (cat === 'PAVILION') {
      return { main: 'PAVILION HALL', secondary: 'SANCTUARY', dining: 'TEA DECK', kitchen: 'PREPARATION',
        foyer: 'ENTRY BRIDGE', suite: 'MEDITATION ROOM', study: 'ARCHIVE ALCOVE', court: 'WATER COURTYARD',
        terrace: 'COVERED VERANDA', spine: 'CLOISTER WALK', lounge: 'VIEWING DECK' };
    }
    return { main: kind === 'cliff' ? 'LIVING PAVILION' : 'LIVING HALL', secondary: 'FAMILY LOUNGE', dining: 'DINING',
      kitchen: 'KITCHEN', foyer: 'ENTRY FOYER', suite: 'PRIMARY SUITE', study: 'STUDY', court: 'COURTYARD',
      terrace: 'TERRACE', spine: 'GALLERY SPINE', lounge: 'GUEST SUITE' };
  }

  // --- ARCHETYPE 1: COURTYARD ---
  function buildCourtyard(g, rand, cat, kind) {
    var L = pickRoomNames(cat, kind);
    var notch = rand() > 0.35;
    var ts = notch ? 1 : 0;
    var rooms = [
      rm(g, ts, 0, 3, 1, L.foyer), rm(g, 3, 0, 5, 1, L.study),
      rm(g, 0, 1, 1, 3, L.spine), rm(g, 4, 1, 5, 3, L.kitchen),
      rm(g, 0, 3, 2.5, 4, L.main), rm(g, 2.5, 3, 5, 4, L.dining),
      rm(g, 1, 1, 4, 3, L.court, true)
    ];
    var walls = [
      wl(g, ts, 0, 5, 0, 'ext', [{ t0: 0.14, t1: 0.30, kind: 'double-door', side: 1 }, { t0: 0.62, t1: 0.88, kind: 'window' }]),
      wl(g, 5, 0, 5, 4, 'ext', [{ t0: 0.10, t1: 0.22, kind: 'window' }, { t0: 0.34, t1: 0.60, kind: 'window' }, { t0: 0.78, t1: 0.92, kind: 'window' }]),
      wl(g, 0, 4, 5, 4, 'ext', [{ t0: 0.08, t1: 0.42, kind: 'window' }, { t0: 0.58, t1: 0.90, kind: 'window' }]),
      wl(g, 0, notch ? 1 : 0, 0, 4, 'ext', [{ t0: 0.18, t1: 0.46, kind: 'window' }, { t0: 0.72, t1: 0.90, kind: 'window' }]),
      wl(g, 1, 1, 4, 1, 'ext', [{ t0: 0.10, t1: 0.42, kind: 'window' }, { t0: 0.50, t1: 0.64, kind: 'door', side: -1, hinge: 0 }, { t0: 0.70, t1: 0.92, kind: 'window' }]),
      wl(g, 1, 3, 4, 3, 'ext', [{ t0: 0.08, t1: 0.44, kind: 'window' }, { t0: 0.54, t1: 0.90, kind: 'window' }]),
      wl(g, 1, 1, 1, 3, 'ext', [{ t0: 0.14, t1: 0.46, kind: 'window' }, { t0: 0.56, t1: 0.86, kind: 'window' }]),
      wl(g, 4, 1, 4, 3, 'ext', [{ t0: 0.14, t1: 0.42, kind: 'window' }, { t0: 0.56, t1: 0.76, kind: 'door', side: 1, hinge: 0 }]),
      wl(g, 3, 0, 3, 1, 'int', [{ t0: 0.42, t1: 0.80, kind: 'door', side: 1, hinge: 1 }]),
      wl(g, 0, 3, 1, 3, 'int', [{ t0: 0.25, t1: 0.72, kind: 'open' }]),
      wl(g, 4, 3, 5, 3, 'int', [{ t0: 0.25, t1: 0.66, kind: 'door', side: -1, hinge: 0 }]),
      wl(g, 2.5, 3, 2.5, 4, 'int', [{ t0: 0.20, t1: 0.65, kind: 'open' }])
    ];
    if (notch) {
      walls.push(wl(g, 0, 1, 1, 1, 'ext', [{ t0: 0.25, t1: 0.75, kind: 'window' }]));
      walls.push(wl(g, 1, 0, 1, 1, 'ext', [{ t0: 0.30, t1: 0.75, kind: 'door', side: 1, hinge: 0 }]));
    }
    var cw = box(g, 1, 1, 4, 3);
    var waters = [{ x: cw.x + 24, y: cw.y + 20, w: cw.w - 48, h: cw.h - 40, label: 'REFLECTING BASIN' }];
    var pavings = [{ x: cw.x + 4, y: cw.y + 4, w: cw.w - 8, h: cw.h - 8 }];
    if (notch) { var ep = box(g, 0, 0, 1, 1); pavings.push({ x: ep.x + 4, y: ep.y + 4, w: ep.w - 8, h: ep.h - 8 }); }
    var st = box(g, 0, 1.35, 1, 2.55);
    var stairs = [{ x: st.x + 14, y: st.y + 10, w: Math.min(54, st.w - 28), h: st.h - 20, dir: 'S' }];
    var cantilevers = rand() > 0.5
      ? [{ x: gx(g, 0) - 10, y: gy(g, 4), w: gx(g, 5) - gx(g, 0) + 20, h: 28, label: 'CANTILEVER OVERHANG', side: 'bottom' }]
      : [{ x: gx(g, 5), y: gy(g, 0) - 8, w: 32, h: gy(g, 4) - gy(g, 0) + 16, label: 'ROOF OVERHANG', side: 'right' }];
    var columns = [{ c: 1, r: 1 }, { c: 2, r: 1 }, { c: 3, r: 1 }, { c: 4, r: 1 }, { c: 1, r: 3 }, { c: 2, r: 3 }, { c: 3, r: 3 }, { c: 4, r: 3 }];
    var entry = { x: gx(g, ts + (5 - ts) * 0.22), y: gy(g, 0) - 18, dir: 'S' };
    return { rooms: rooms, walls: walls, waters: waters, pavings: pavings, stairs: stairs, cantilevers: cantilevers, columns: columns, cores: [], contours: [], entry: entry };
  }

  // --- ARCHETYPE 2: LINEAR (STEPPED BAR) ---
  function buildLinear(g, rand, cat, kind) {
    var L = pickRoomNames(cat, kind);
    var hasPool = rand() > 0.25;
    var rooms = [
      rm(g, 0, 0, 1.5, 2, L.suite), rm(g, 1.5, 0, 3, 2, L.main), rm(g, 3, 0, 4, 2, L.foyer),
      rm(g, 1, 2, 2.5, 4, L.dining), rm(g, 2.5, 2, 4, 4, L.kitchen), rm(g, 4, 2, 5, 4, L.study)
    ];
    var walls = [
      wl(g, 0, 0, 4, 0, 'ext', [{ t0: 0.08, t1: 0.28, kind: 'window' }, { t0: 0.42, t1: 0.68, kind: 'window' }, { t0: 0.78, t1: 0.92, kind: 'double-door', side: 1 }]),
      wl(g, 0, 0, 0, 2, 'shear', [{ t0: 0.30, t1: 0.70, kind: 'window' }]),
      wl(g, 4, 0, 4, 2, 'ext', [{ t0: 0.25, t1: 0.72, kind: 'window' }]),
      wl(g, 0, 2, 1, 2, 'ext', [{ t0: 0.20, t1: 0.78, kind: 'window' }]),
      wl(g, 1, 2, 1, 4, 'ext', [{ t0: 0.16, t1: 0.56, kind: 'window' }, { t0: 0.66, t1: 0.86, kind: 'door', side: -1, hinge: 1 }]),
      wl(g, 1, 4, 5, 4, 'ext', [{ t0: 0.08, t1: 0.36, kind: 'window' }, { t0: 0.48, t1: 0.70, kind: 'window' }, { t0: 0.80, t1: 0.94, kind: 'window' }]),
      wl(g, 5, 2, 5, 4, 'shear', [{ t0: 0.28, t1: 0.72, kind: 'window' }]),
      wl(g, 4, 2, 5, 2, 'ext', [{ t0: 0.22, t1: 0.78, kind: 'window' }]),
      wl(g, 1, 2, 4, 2, 'int', [{ t0: 0.10, t1: 0.34, kind: 'open' }, { t0: 0.48, t1: 0.62, kind: 'door', side: 1, hinge: 0 }, { t0: 0.72, t1: 0.92, kind: 'open' }]),
      wl(g, 1.5, 0, 1.5, 2, 'int', [{ t0: 0.58, t1: 0.84, kind: 'door', side: -1, hinge: 1 }]),
      wl(g, 3, 0, 3, 2, 'int', [{ t0: 0.45, t1: 0.85, kind: 'open' }]),
      wl(g, 2.5, 2, 2.5, 4, 'int', [{ t0: 0.18, t1: 0.46, kind: 'open' }]),
      wl(g, 4, 2, 4, 4, 'int', [{ t0: 0.18, t1: 0.42, kind: 'door', side: 1, hinge: 0 }])
    ];
    var sw = box(g, 0, 2, 1, 4), ne = box(g, 4, 0, 5, 2);
    var pavings = [{ x: ne.x + 6, y: ne.y + 6, w: ne.w - 12, h: ne.h - 12 }], waters = [];
    if (hasPool) {
      waters.push({ x: sw.x + 12, y: sw.y + 18, w: sw.w - 24, h: sw.h - 32, label: 'LAP POOL' });
    } else {
      pavings.push({ x: sw.x + 6, y: sw.y + 6, w: sw.w - 12, h: sw.h - 12 });
      rooms.push(rm(g, 0, 2, 1, 4, 'POCKET COURT', true));
    }
    // Place stair in lower foyer zone well clear of top entry door swing
    var st = box(g, 3.12, 1.18, 3.88, 1.84);
    var stairs = [{ x: st.x, y: st.y, w: Math.min(110, st.w), h: Math.min(46, st.h), dir: 'W' }];
    var cantilevers = [
      { x: gx(g, 0) - 34, y: gy(g, 0) - 10, w: 34, h: gy(g, 2) - gy(g, 0) + 20, label: 'CANTILEVER', side: 'left' },
      { x: gx(g, 1) - 8, y: gy(g, 4), w: gx(g, 5) - gx(g, 1) + 16, h: 24, label: 'ROOF OVERHANG', side: 'bottom' }
    ];
    var columns = [{ c: 1, r: 2 }, { c: 2, r: 2 }, { c: 3, r: 2 }, { c: 4, r: 2 }];
    var entry = { x: gx(g, 3.4), y: gy(g, 0) - 18, dir: 'S' };
    return { rooms: rooms, walls: walls, waters: waters, pavings: pavings, stairs: stairs, cantilevers: cantilevers, columns: columns, cores: [], contours: [], entry: entry };
  }

  // --- ARCHETYPE 3: CLIFF (BEDROCK SHEAR WALL + VIEW CANTILEVER + CONTOURS) ---
  function buildCliff(g, rand, cat, kind) {
    var L = pickRoomNames(cat, kind);
    var rooms = [
      rm(g, 0, 0, 1.5, 2, L.suite), rm(g, 1.5, 0, 3.5, 2, L.main),
      rm(g, 3.5, 0, 5, 2, L.kitchen), rm(g, 0, 2, 2, 4, L.secondary),
      rm(g, 2, 2, 4.9, 3.05, L.terrace, true)
    ];
    var walls = [
      wl(g, 0, 0, 5, 0, 'shear', [{ t0: 0.44, t1: 0.56, kind: 'double-door', side: 1 }]),
      wl(g, 0, 0, 0, 4, 'shear', [{ t0: 0.14, t1: 0.36, kind: 'window' }, { t0: 0.62, t1: 0.88, kind: 'window' }]),
      wl(g, 5, 0, 5, 2, 'shear', [{ t0: 0.28, t1: 0.72, kind: 'window' }]),
      wl(g, 0, 4, 2, 4, 'ext', [{ t0: 0.08, t1: 0.92, kind: 'window' }]),
      wl(g, 2, 2, 2, 4, 'ext', [{ t0: 0.14, t1: 0.38, kind: 'door', side: 1, hinge: 0 }, { t0: 0.48, t1: 0.90, kind: 'window' }]),
      wl(g, 2, 2, 5, 2, 'ext', [{ t0: 0.08, t1: 0.46, kind: 'window' }, { t0: 0.56, t1: 0.72, kind: 'door', side: 1, hinge: 0 }, { t0: 0.78, t1: 0.94, kind: 'window' }]),
      wl(g, 1.5, 0, 1.5, 2, 'int', [{ t0: 0.55, t1: 0.82, kind: 'door', side: -1, hinge: 1 }]),
      wl(g, 3.5, 0, 3.5, 2, 'int', [{ t0: 0.45, t1: 0.82, kind: 'open' }]),
      wl(g, 0, 2, 2, 2, 'int', [{ t0: 0.46, t1: 0.84, kind: 'open' }])
    ];
    var pool = box(g, 2.15, 3.05, 4.9, 3.85);
    var waters = [{ x: pool.x, y: pool.y, w: pool.w, h: pool.h, label: 'INFINITY BASIN' }];
    var deck = box(g, 2, 2, 4.9, 3.05);
    var pavings = [{ x: deck.x + 4, y: deck.y + 4, w: deck.w - 8, h: deck.h - 8 }];
    var st = box(g, 3.65, 0.22, 4.82, 0.88);
    var stairs = [{ x: st.x, y: st.y, w: Math.min(116, st.w), h: 44, dir: 'E' }];
    var cantilevers = [
      { x: gx(g, 0) - 14, y: gy(g, 4), w: gx(g, 2) - gx(g, 0) + 28, h: 30, label: 'CANTILEVER PROJECTION', side: 'bottom' },
      { x: gx(g, 2), y: gy(g, 2), w: gx(g, 5) - gx(g, 2) + 16, h: 32, label: 'TERRACE OVERHANG', side: 'bottom' }
    ];
    var contours = [];
    for (var k = 0; k < 4; k++) {
      var dy = k * 14;
      contours.push({ x0: gx(g, 2.2) + k * 24, y0: gy(g, 3.92) + dy, qx: gx(g, 3.8), qy: gy(g, 4) + 22 + dy, x1: gx(g, 5) + 42, y1: gy(g, 3.2) + dy * 1.1 });
    }
    var columns = [{ c: 1, r: 2 }, { c: 2, r: 2 }, { c: 3, r: 2 }, { c: 4, r: 2 }, { c: 2, r: 4 }];
    var entry = { x: gx(g, 2.5), y: gy(g, 0) - 18, dir: 'S' };
    return { rooms: rooms, walls: walls, waters: waters, pavings: pavings, stairs: stairs, cantilevers: cantilevers, columns: columns, cores: [], contours: contours, entry: entry };
  }

  // --- ARCHETYPE 4: PAVILION (FLOATING CANOPY + CONCRETE PLANES + WATER) ---
  function buildPavilion(g, rand, cat, kind) {
    var L = pickRoomNames(cat, kind);
    var waterRight = rand() > 0.45;
    var rooms = [
      rm(g, 0.5, 0.5, 3, 2.8, L.main), rm(g, 3, 0.5, 4.5, 2, L.secondary),
      rm(g, 0.5, 2.8, 2.9, 3.28, L.terrace, true), rm(g, 3.2, 2.1, 4.55, 3.6, L.dining)
    ];
    var walls = [
      wl(g, 0.5, 0.5, 3.2, 0.5, 'shear', [{ t0: 0.42, t1: 0.86, kind: 'window' }]),
      wl(g, 0.5, 0.5, 0.5, 2.8, 'shear', [{ t0: 0.22, t1: 0.74, kind: 'window' }]),
      wl(g, 0.5, 2.8, 3, 2.8, 'ext', [{ t0: 0.08, t1: 0.44, kind: 'window' }, { t0: 0.52, t1: 0.70, kind: 'double-door', side: 1 }, { t0: 0.76, t1: 0.94, kind: 'window' }]),
      wl(g, 3, 0.5, 4.5, 0.5, 'ext', [{ t0: 0.16, t1: 0.82, kind: 'window' }]),
      wl(g, 4.5, 0.5, 4.5, 2, 'shear', [{ t0: 0.24, t1: 0.74, kind: 'window' }]),
      wl(g, 3, 2, 4.5, 2, 'ext', [{ t0: 0.12, t1: 0.34, kind: 'door', side: 1, hinge: 0 }, { t0: 0.46, t1: 0.88, kind: 'window' }]),
      wl(g, 3, 0.5, 3, 2.8, 'int', [{ t0: 0.30, t1: 0.62, kind: 'open' }]),
      wl(g, 3.2, 2.1, 3.2, 3.6, 'shear', [{ t0: 0.20, t1: 0.52, kind: 'open' }]),
      wl(g, 3.2, 3.6, 4.55, 3.6, 'ext', [{ t0: 0.14, t1: 0.86, kind: 'window' }]),
      wl(g, 4.55, 2.1, 4.55, 3.6, 'ext', [{ t0: 0.16, t1: 0.84, kind: 'window' }])
    ];
    // Clean non-overlapping L-flank water basins
    var wBot = box(g, waterRight ? 0.25 : 0.52, 3.30, 2.95, 3.92);
    var wFlank = waterRight ? box(g, 4.68, 0.32, 5.05, 3.92) : box(g, 0.0, 0.32, 0.38, 3.92);
    var waters = [
      { x: wBot.x, y: wBot.y, w: wBot.w, h: wBot.h, label: 'REFLECTING POOL', steppingStones: true },
      { x: wFlank.x, y: wFlank.y, w: Math.max(36, wFlank.w), h: wFlank.h, label: '' }
    ];
    var pavings = [box(g, 0.5, 2.8, 3.0, 3.28)];
    var st = box(g, 0.72, 0.72, 1.85, 1.32);
    var stairs = [{ x: st.x, y: st.y, w: Math.min(104, st.w), h: 42, dir: 'E' }];
    var cantilevers = [{ x: gx(g, 0.15), y: gy(g, 0.12), w: gx(g, 4.88) - gx(g, 0.15), h: gy(g, 3.88) - gy(g, 0.12), label: 'FLOATING ROOF CANOPY', side: 'top' }];
    var columns = [{ c: 1, r: 1 }, { c: 2, r: 1 }, { c: 3, r: 1 }, { c: 4, r: 1 }, { c: 1, r: 2 }, { c: 2, r: 2 }, { c: 3, r: 2 }, { c: 4, r: 2 }, { c: 1, r: 3 }, { c: 2, r: 3 }, { c: 3, r: 3 }, { c: 4, r: 3 }];
    var entry = { x: gx(g, 1.85), y: gy(g, 4) + 12, dir: 'N' };
    return { rooms: rooms, walls: walls, waters: waters, pavings: pavings, stairs: stairs, cantilevers: cantilevers, columns: columns, cores: [], contours: [], entry: entry };
  }

  // --- ARCHETYPE 5: GALLERY (ENFILADE MUSEUM HALLS + SCULPTURE COURT) ---
  function buildGallery(g, rand, cat, kind) {
    var L = pickRoomNames(cat, kind);
    var rooms = [
      rm(g, 0, 0, 2, 2, L.main), rm(g, 2, 0, 4, 1.8, L.suite), rm(g, 4, 0, 5, 2, L.kitchen),
      rm(g, 0, 2, 1.5, 4, L.foyer), rm(g, 1.5, 1.8, 3.5, 4, L.court, true), rm(g, 3.5, 2, 5, 4, L.secondary)
    ];
    var walls = [
      wl(g, 0, 0, 5, 0, 'shear', [{ t0: 0.12, t1: 0.28, kind: 'window' }, { t0: 0.54, t1: 0.72, kind: 'window' }]),
      wl(g, 0, 0, 0, 4, 'shear', [{ t0: 0.14, t1: 0.36, kind: 'window' }, { t0: 0.62, t1: 0.84, kind: 'double-door', side: 1 }]),
      wl(g, 5, 0, 5, 4, 'shear', [{ t0: 0.18, t1: 0.36, kind: 'window' }, { t0: 0.60, t1: 0.86, kind: 'window' }]),
      wl(g, 0, 4, 1.5, 4, 'ext', [{ t0: 0.18, t1: 0.82, kind: 'window' }]),
      wl(g, 3.5, 4, 5, 4, 'ext', [{ t0: 0.16, t1: 0.84, kind: 'window' }]),
      wl(g, 1.5, 2, 1.5, 4, 'ext', [{ t0: 0.12, t1: 0.44, kind: 'window' }, { t0: 0.52, t1: 0.74, kind: 'double-door', side: 1 }, { t0: 0.80, t1: 0.94, kind: 'window' }]),
      wl(g, 3.5, 2, 3.5, 4, 'ext', [{ t0: 0.14, t1: 0.50, kind: 'window' }, { t0: 0.60, t1: 0.90, kind: 'window' }]),
      wl(g, 1.5, 1.8, 3.5, 1.8, 'ext', [{ t0: 0.08, t1: 0.44, kind: 'window' }, { t0: 0.56, t1: 0.92, kind: 'window' }]),
      wl(g, 2, 0, 2, 1.8, 'int', [{ t0: 0.32, t1: 0.68, kind: 'open' }]),
      wl(g, 4, 0, 4, 2, 'int', [{ t0: 0.44, t1: 0.74, kind: 'door', side: 1, hinge: 0 }]),
      wl(g, 0, 2, 1.5, 2, 'int', [{ t0: 0.28, t1: 0.72, kind: 'open' }]),
      wl(g, 3.5, 2, 5, 2, 'int', [{ t0: 0.28, t1: 0.72, kind: 'open' }])
    ];
    var sc = box(g, 1.5, 1.8, 3.5, 4);
    var pavings = [{ x: sc.x + 6, y: sc.y + 6, w: sc.w - 12, h: sc.h - 12 }], waters = [];
    if (rand() > 0.3) waters.push({ x: sc.x + 26, y: sc.y + sc.h - 66, w: sc.w - 52, h: 46, label: 'WATER MIRROR' });
    var st = box(g, 0.2, 2.2, 1.32, 2.95);
    var stairs = [{ x: st.x, y: st.y, w: Math.min(118, st.w), h: 52, dir: 'E' }];
    var cb = box(g, 4.18, 0.25, 4.82, 0.92);
    var cores = [{ x: cb.x, y: cb.y, w: cb.w, h: cb.h, label: 'LIFT' }];
    var cantilevers = [{ x: gx(g, 0) - 36, y: gy(g, 2) - 10, w: 36, h: gy(g, 4) - gy(g, 2) + 20, label: 'CANOPY', side: 'below' }];
    var columns = [{ c: 1, r: 1 }, { c: 2, r: 1 }, { c: 3, r: 1 }, { c: 4, r: 1 }, { c: 1, r: 3 }, { c: 4, r: 3 }, { c: 2, r: 4 }, { c: 3, r: 4 }];
    var entry = { x: gx(g, 0) - 52, y: gy(g, 2.92), dir: 'E' };
    return { rooms: rooms, walls: walls, waters: waters, pavings: pavings, stairs: stairs, cantilevers: cantilevers, columns: columns, cores: cores, contours: [], entry: entry };
  }

  // --- ARCHETYPE 6: MONOLITH (PERIMETER FRAME + CENTRAL CORE + LOGGIA) ---
  function buildMonolith(g, rand, cat, kind) {
    var L = pickRoomNames(cat, kind);
    var rooms = [
      rm(g, 0, 0, 1.8, 2.2, L.main), rm(g, 1.8, 0, 3.2, 1.25, L.dining), rm(g, 3.2, 0, 5, 2.2, L.suite),
      rm(g, 0, 2.2, 1.8, 3.4, L.secondary), rm(g, 3.2, 2.2, 5, 3.4, L.lounge), rm(g, 1.2, 3.35, 3.8, 4, L.foyer)
    ];
    var walls = [
      wl(g, 0, 0, 5, 0, 'shear', [{ t0: 0.08, t1: 0.30, kind: 'window' }, { t0: 0.38, t1: 0.62, kind: 'window' }, { t0: 0.70, t1: 0.92, kind: 'window' }]),
      wl(g, 0, 0, 0, 3.4, 'shear', [{ t0: 0.14, t1: 0.44, kind: 'window' }, { t0: 0.60, t1: 0.88, kind: 'window' }]),
      wl(g, 5, 0, 5, 3.4, 'shear', [{ t0: 0.14, t1: 0.44, kind: 'window' }, { t0: 0.60, t1: 0.88, kind: 'window' }]),
      wl(g, 0, 3.4, 1.2, 3.4, 'ext', [{ t0: 0.16, t1: 0.84, kind: 'window' }]),
      wl(g, 3.8, 3.4, 5, 3.4, 'ext', [{ t0: 0.16, t1: 0.84, kind: 'window' }]),
      wl(g, 1.2, 3.4, 1.2, 4, 'ext', [{ t0: 0.22, t1: 0.78, kind: 'window' }]),
      wl(g, 3.8, 3.4, 3.8, 4, 'ext', [{ t0: 0.22, t1: 0.78, kind: 'window' }]),
      wl(g, 1.2, 4, 3.8, 4, 'ext', [{ t0: 0.08, t1: 0.34, kind: 'window' }, { t0: 0.42, t1: 0.58, kind: 'double-door', side: 1 }, { t0: 0.66, t1: 0.92, kind: 'window' }]),
      wl(g, 1.8, 1.25, 3.2, 1.25, 'shear', []),
      wl(g, 1.8, 2.75, 3.2, 2.75, 'shear', [{ t0: 0.36, t1: 0.64, kind: 'door', side: 1, hinge: 0 }]),
      wl(g, 1.8, 1.25, 1.8, 2.75, 'shear', []),
      wl(g, 3.2, 1.25, 3.2, 2.75, 'shear', []),
      wl(g, 1.8, 0, 1.8, 1.25, 'int', [{ t0: 0.56, t1: 0.88, kind: 'door', side: -1, hinge: 1 }]),
      wl(g, 3.2, 0, 3.2, 1.25, 'int', [{ t0: 0.56, t1: 0.88, kind: 'door', side: 1, hinge: 1 }]),
      wl(g, 0, 2.2, 1.8, 2.2, 'int', [{ t0: 0.62, t1: 0.88, kind: 'open' }]),
      wl(g, 3.2, 2.2, 5, 2.2, 'int', [{ t0: 0.12, t1: 0.38, kind: 'open' }])
    ];
    var cR = box(g, 1.8, 1.25, 3.2, 2.75);
    var hw = (cR.w - 28) / 2, ch = (cR.h - 28) * 0.48;
    var cores = [
      { x: cR.x + 11, y: cR.y + 11, w: hw - 3, h: ch, label: 'L1' },
      { x: cR.x + 11 + hw + 6, y: cR.y + 11, w: hw - 3, h: ch, label: 'L2' }
    ];
    var stairs = [{ x: cR.x + 12, y: cR.y + 16 + ch, w: cR.w - 24, h: cR.h - ch - 28, dir: 'E' }];
    var pavings = [box(g, 0, 3.4, 1.2, 4), box(g, 3.8, 3.4, 5, 4)], waters = [];
    if (rand() > 0.3) {
      var w1 = box(g, 0.12, 3.52, 1.08, 3.92), w2 = box(g, 3.92, 3.52, 4.88, 3.92);
      waters.push({ x: w1.x, y: w1.y, w: w1.w, h: w1.h, label: '' }, { x: w2.x, y: w2.y, w: w2.w, h: w2.h, label: '' });
    }
    var cantilevers = [{ x: gx(g, 0) - 10, y: gy(g, 0) - 24, w: gx(g, 5) - gx(g, 0) + 20, h: 24, label: 'UPPER FLOOR CANTILEVER', side: 'top' }];
    var columns = [{ c: 0, r: 4 }, { c: 1, r: 4 }, { c: 4, r: 4 }, { c: 5, r: 4 }, { c: 1, r: 1 }, { c: 4, r: 1 }, { c: 1, r: 3 }, { c: 4, r: 3 }];
    var entry = { x: gx(g, 2.5), y: gy(g, 4) + 32, dir: 'N' };
    return { rooms: rooms, walls: walls, waters: waters, pavings: pavings, stairs: stairs, cantilevers: cantilevers, columns: columns, cores: cores, contours: [], entry: entry };
  }

  // --- HORIZONTAL MIRROR TRANSFORM ---
  function mirrorPlanX(plan, g) {
    var minX = g.xs[0], maxX = g.xs[g.xs.length - 1];
    function mx(x) { return minX + maxX - x; }
    function flipR(r) { r.x = mx(r.x + r.w); }
    var i, j, w, op, t0, t1, tmp;
    for (i = 0; i < plan.rooms.length; i++) flipR(plan.rooms[i]);
    for (i = 0; i < plan.waters.length; i++) flipR(plan.waters[i]);
    for (i = 0; i < plan.pavings.length; i++) flipR(plan.pavings[i]);
    for (i = 0; i < plan.cores.length; i++) flipR(plan.cores[i]);
    for (i = 0; i < plan.stairs.length; i++) {
      flipR(plan.stairs[i]);
      if (plan.stairs[i].dir === 'E') plan.stairs[i].dir = 'W';
      else if (plan.stairs[i].dir === 'W') plan.stairs[i].dir = 'E';
    }
    for (i = 0; i < plan.cantilevers.length; i++) {
      flipR(plan.cantilevers[i]);
      if (plan.cantilevers[i].side === 'left') plan.cantilevers[i].side = 'right';
      else if (plan.cantilevers[i].side === 'right') plan.cantilevers[i].side = 'left';
    }
    for (i = 0; i < plan.walls.length; i++) {
      w = plan.walls[i]; w.x1 = mx(w.x1); w.x2 = mx(w.x2);
      if (Math.abs(w.y1 - w.y2) < 0.1 && w.x1 > w.x2) {
        tmp = w.x1; w.x1 = w.x2; w.x2 = tmp;
        for (j = 0; j < w.openings.length; j++) {
          op = w.openings[j]; t0 = 1 - op.t1; t1 = 1 - op.t0; op.t0 = t0; op.t1 = t1;
          if (op.hinge != null) op.hinge = op.hinge ? 0 : 1;
        }
      } else if (Math.abs(w.x1 - w.x2) < 0.1) {
        for (j = 0; j < w.openings.length; j++) if (w.openings[j].side != null) w.openings[j].side = -w.openings[j].side;
      }
    }
    for (i = 0; i < plan.columns.length; i++) plan.columns[i].c = (g.xs.length - 1) - plan.columns[i].c;
    if (plan.entry) {
      plan.entry.x = mx(plan.entry.x);
      if (plan.entry.dir === 'E') plan.entry.dir = 'W';
      else if (plan.entry.dir === 'W') plan.entry.dir = 'E';
    }
    for (i = 0; i < plan.contours.length; i++) {
      var ct = plan.contours[i];
      ct.x0 = mx(ct.x0); ct.qx = mx(ct.qx); ct.x1 = mx(ct.x1);
    }
  }

  // --- SVG PRIMITIVE RENDERERS ---
  function renderDefs(uid, waveWater) {
    var waterPat = waveWater
      ? '<pattern id="fp-water-' + uid + '" width="18" height="10" patternUnits="userSpaceOnUse">' +
          '<path d="M0 5 Q4.5 2.5 9 5 T18 5" fill="none" stroke="rgba(201,168,124,0.34)" stroke-width="0.8"/>' +
          '<path d="M0 10 Q4.5 7.5 9 10 T18 10" fill="none" stroke="rgba(234,232,227,0.16)" stroke-width="0.6"/>' +
        '</pattern>'
      : '<pattern id="fp-water-' + uid + '" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
          '<line x1="0" y1="0" x2="0" y2="10" stroke="rgba(201,168,124,0.30)" stroke-width="0.85"/>' +
          '<line x1="5" y1="0" x2="5" y2="10" stroke="rgba(234,232,227,0.13)" stroke-width="0.5"/>' +
        '</pattern>';
    return '<defs>' +
      '<pattern id="fp-subgrid-' + uid + '" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M 16 0 L 0 0 0 16" fill="none" stroke="' + SUBGRID + '" stroke-width="0.6"/></pattern>' +
      '<pattern id="fp-majgrid-' + uid + '" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="url(#fp-subgrid-' + uid + ')"/><path d="M 80 0 L 0 0 0 80" fill="none" stroke="rgba(234,232,227,0.085)" stroke-width="0.75"/></pattern>' +
      waterPat +
      '<pattern id="fp-pave-' + uid + '" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M 18 0 L 0 0 0 18" fill="none" stroke="rgba(234,232,227,0.085)" stroke-width="0.6"/></pattern>' +
    '</defs>';
  }

  function renderSheetFrame() {
    return '<rect x="14" y="14" width="1172" height="772" fill="none" stroke="' + DIM + '" stroke-width="1"/>' +
      '<rect x="20" y="20" width="1160" height="760" fill="none" stroke="rgba(234,232,227,0.22)" stroke-width="0.7"/>' +
      '<line x1="600" y1="14" x2="600" y2="24" stroke="' + DIM + '" stroke-width="0.8"/>' +
      '<line x1="600" y1="776" x2="600" y2="786" stroke="' + DIM + '" stroke-width="0.8"/>' +
      '<line x1="14" y1="400" x2="24" y2="400" stroke="' + DIM + '" stroke-width="0.8"/>' +
      '<line x1="1176" y1="400" x2="1186" y2="400" stroke="' + DIM + '" stroke-width="0.8"/>';
  }

  function renderStructuralGrid(g) {
    var cols = ['A', 'B', 'C', 'D', 'E', 'F'], rows = ['1', '2', '3', '4', '5'];
    var xs = g.xs, ys = g.ys, out = ['<g>'], i, x, y, mid;
    var lineBot = Math.min(606, ys[ys.length - 1] + 34), lineRight = Math.min(1148, xs[xs.length - 1] + 44);
    for (i = 0; i < xs.length; i++) {
      x = xs[i];
      out.push('<line x1="' + f(x) + '" y1="64" x2="' + f(x) + '" y2="' + f(lineBot) + '" stroke="' + DIM + '" stroke-width="0.75" stroke-dasharray="14 5 2 5"/>');
      out.push('<circle cx="' + f(x) + '" cy="50" r="12" fill="' + BG + '" stroke="' + MID + '" stroke-width="1"/>');
      out.push('<text x="' + f(x) + '" y="53.8" text-anchor="middle" fill="' + FG + '" font-family="' + FONT + '" font-size="10.5" font-weight="500">' + cols[i] + '</text>');
    }
    for (i = 0; i < ys.length; i++) {
      y = ys[i];
      out.push('<line x1="64" y1="' + f(y) + '" x2="' + f(lineRight) + '" y2="' + f(y) + '" stroke="' + DIM + '" stroke-width="0.75" stroke-dasharray="14 5 2 5"/>');
      out.push('<circle cx="50" cy="' + f(y) + '" r="12" fill="' + BG + '" stroke="' + MID + '" stroke-width="1"/>');
      out.push('<text x="50" y="' + f(y + 3.8) + '" text-anchor="middle" fill="' + FG + '" font-family="' + FONT + '" font-size="10.5" font-weight="500">' + rows[i] + '</text>');
    }
    out.push('<line x1="' + f(xs[0] - 6) + '" y1="84" x2="' + f(xs[xs.length - 1] + 6) + '" y2="84" stroke="' + DIM + '" stroke-width="0.7"/>');
    for (i = 0; i < xs.length; i++) {
      x = xs[i];
      out.push('<line x1="' + f(x - 3.5) + '" y1="87.5" x2="' + f(x + 3.5) + '" y2="80.5" stroke="' + MID + '" stroke-width="1"/>');
      if (i < xs.length - 1) {
        mid = (xs[i] + xs[i + 1]) / 2;
        out.push('<rect x="' + f(mid - 20) + '" y="72" width="40" height="10" fill="' + BG + '"/>');
        out.push('<text x="' + f(mid) + '" y="80" text-anchor="middle" fill="' + MID + '" font-family="' + FONT + '" font-size="8.5" letter-spacing="0.4">' + g.hM[i].toFixed(2) + 'm</text>');
      }
    }
    out.push('<line x1="84" y1="' + f(ys[0] - 6) + '" x2="84" y2="' + f(ys[ys.length - 1] + 6) + '" stroke="' + DIM + '" stroke-width="0.7"/>');
    for (i = 0; i < ys.length; i++) {
      y = ys[i];
      out.push('<line x1="80.5" y1="' + f(y + 3.5) + '" x2="87.5" y2="' + f(y - 3.5) + '" stroke="' + MID + '" stroke-width="1"/>');
      if (i < ys.length - 1) {
        mid = (ys[i] + ys[i + 1]) / 2;
        out.push('<rect x="71" y="' + f(mid - 18) + '" width="11" height="36" fill="' + BG + '"/>');
        out.push('<text x="79.5" y="' + f(mid) + '" text-anchor="middle" fill="' + MID + '" font-family="' + FONT + '" font-size="8.5" letter-spacing="0.4" transform="rotate(-90 79.5 ' + f(mid) + ')">' + g.vM[i].toFixed(2) + 'm</text>');
      }
    }
    out.push('</g>');
    return out.join('');
  }

  function renderDoorSwing(hx, hy, jx, jy, nx, ny, len) {
    var tx = hx + nx * len, ty = hy + ny * len;
    var cross = (tx - hx) * (jy - hy) - (ty - hy) * (jx - hx);
    return '<line x1="' + f(hx) + '" y1="' + f(hy) + '" x2="' + f(tx) + '" y2="' + f(ty) + '" stroke="' + FG + '" stroke-width="1.35"/>' +
      '<path d="M ' + f(tx) + ' ' + f(ty) + ' A ' + f(len) + ' ' + f(len) + ' 0 0 ' + (cross > 0 ? 1 : 0) + ' ' + f(jx) + ' ' + f(jy) + '" fill="none" stroke="rgba(234,232,227,0.52)" stroke-width="0.85" stroke-dasharray="3 2"/>';
  }

  function renderWalls(walls) {
    var out = ['<g>'], i, j, w, dx, dy, len, ux, uy, nx, ny, thick, fillOp, ops, cursor, segs, op, s, ax, ay, bx, by, extA, extB;
    for (i = 0; i < walls.length; i++) {
      w = walls[i]; dx = w.x2 - w.x1; dy = w.y2 - w.y1; len = Math.sqrt(dx * dx + dy * dy);
      if (len < 1) continue;
      ux = dx / len; uy = dy / len; nx = -uy; ny = ux;
      thick = w.type === 'shear' ? 13 : (w.type === 'ext' ? 10 : 6);
      fillOp = w.type === 'int' ? '0.82' : '0.92';
      ops = (w.openings || []).slice().sort(function (a, b) { return a.t0 - b.t0; });
      segs = []; cursor = 0;
      for (j = 0; j < ops.length; j++) {
        if (ops[j].t0 > cursor + 0.005) segs.push({ a: cursor, b: ops[j].t0, capA: cursor === 0, capB: false });
        cursor = Math.max(cursor, ops[j].t1);
      }
      if (cursor < 0.995) segs.push({ a: cursor, b: 1, capA: cursor === 0, capB: true });
      for (j = 0; j < segs.length; j++) {
        s = segs[j]; extA = s.capA ? thick / 2 : 0; extB = s.capB ? thick / 2 : 0;
        ax = w.x1 + dx * s.a - ux * extA; ay = w.y1 + dy * s.a - uy * extA;
        bx = w.x1 + dx * s.b + ux * extB; by = w.y1 + dy * s.b + uy * extB;
        out.push('<polygon points="' + f(ax + nx * thick / 2) + ',' + f(ay + ny * thick / 2) + ' ' +
          f(bx + nx * thick / 2) + ',' + f(by + ny * thick / 2) + ' ' + f(bx - nx * thick / 2) + ',' + f(by - ny * thick / 2) + ' ' +
          f(ax - nx * thick / 2) + ',' + f(ay - ny * thick / 2) + '" fill="' + FG + '" fill-opacity="' + fillOp + '" stroke="' + FG + '" stroke-width="0.6"/>');
      }
      for (j = 0; j < ops.length; j++) {
        op = ops[j]; ax = w.x1 + dx * op.t0; ay = w.y1 + dy * op.t0; bx = w.x1 + dx * op.t1; by = w.y1 + dy * op.t1;
        var opLen = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
        if (op.kind === 'window') {
          var off = thick * 0.34;
          out.push('<line x1="' + f(ax - nx * thick / 2) + '" y1="' + f(ay - ny * thick / 2) + '" x2="' + f(ax + nx * thick / 2) + '" y2="' + f(ay + ny * thick / 2) + '" stroke="' + FG + '" stroke-width="1"/>');
          out.push('<line x1="' + f(bx - nx * thick / 2) + '" y1="' + f(by - ny * thick / 2) + '" x2="' + f(bx + nx * thick / 2) + '" y2="' + f(by + ny * thick / 2) + '" stroke="' + FG + '" stroke-width="1"/>');
          out.push('<line x1="' + f(ax + nx * off) + '" y1="' + f(ay + ny * off) + '" x2="' + f(bx + nx * off) + '" y2="' + f(by + ny * off) + '" stroke="' + MID + '" stroke-width="0.75"/>');
          out.push('<line x1="' + f(ax) + '" y1="' + f(ay) + '" x2="' + f(bx) + '" y2="' + f(by) + '" stroke="' + FG + '" stroke-width="0.95"/>');
          out.push('<line x1="' + f(ax - nx * off) + '" y1="' + f(ay - ny * off) + '" x2="' + f(bx - nx * off) + '" y2="' + f(by - ny * off) + '" stroke="' + MID + '" stroke-width="0.75"/>');
        } else if (op.kind === 'door') {
          var dLen = clamp(opLen, 16, 44), sd = op.side || 1;
          out.push(op.hinge === 1
            ? renderDoorSwing(bx, by, bx - ux * dLen, by - uy * dLen, nx * sd, ny * sd, dLen)
            : renderDoorSwing(ax, ay, ax + ux * dLen, ay + uy * dLen, nx * sd, ny * sd, dLen));
        } else if (op.kind === 'double-door') {
          var hl = clamp(opLen / 2, 14, 32), ds = op.side || 1, mx = (ax + bx) / 2, my = (ay + by) / 2;
          out.push(renderDoorSwing(ax, ay, mx, my, nx * ds, ny * ds, hl));
          out.push(renderDoorSwing(bx, by, mx, my, nx * ds, ny * ds, hl));
        }
      }
    }
    out.push('</g>');
    return out.join('');
  }

  function renderWaterBasins(waters, uid) {
    if (!waters || !waters.length) return '';
    var out = ['<g>'];
    for (var i = 0; i < waters.length; i++) {
      var wb = waters[i];
      out.push('<rect x="' + f(wb.x) + '" y="' + f(wb.y) + '" width="' + f(wb.w) + '" height="' + f(wb.h) + '" fill="url(#fp-water-' + uid + ')" stroke="' + MID + '" stroke-width="1.2"/>');
      out.push('<rect x="' + f(wb.x + 3.5) + '" y="' + f(wb.y + 3.5) + '" width="' + f(Math.max(2, wb.w - 7)) + '" height="' + f(Math.max(2, wb.h - 7)) + '" fill="none" stroke="rgba(201,168,124,0.45)" stroke-width="0.7"/>');
      if (wb.steppingStones && wb.w > 120) {
        var cx = wb.x + wb.w * 0.62;
        for (var s = 0; s < 3; s++) {
          var sy = wb.y + 7 + s * ((wb.h - 22) / 2.3);
          out.push('<rect x="' + f(cx - 14) + '" y="' + f(sy) + '" width="28" height="9" fill="' + BG + '" stroke="' + MID + '" stroke-width="0.9"/>');
        }
      }
      if (wb.label && wb.w > 90 && wb.h > 28) {
        var lx = wb.x + (wb.steppingStones ? wb.w * 0.30 : wb.w / 2), ly = wb.y + wb.h / 2 + 3;
        var tw = wb.label.length * 5.6 + 12;
        out.push('<rect x="' + f(lx - tw / 2) + '" y="' + f(ly - 9) + '" width="' + f(tw) + '" height="12" fill="' + BG + '" fill-opacity="0.78"/>');
        out.push('<text x="' + f(lx) + '" y="' + f(ly) + '" text-anchor="middle" fill="' + ACCENT + '" font-family="' + FONT + '" font-size="8" letter-spacing="1.4">' + esc(wb.label) + '</text>');
      }
    }
    out.push('</g>');
    return out.join('');
  }

  function renderStairs(stairs) {
    if (!stairs || !stairs.length) return '';
    var out = ['<g>'];
    for (var i = 0; i < stairs.length; i++) {
      var st = stairs[i], horiz = st.dir === 'E' || st.dir === 'W', p;
      out.push('<rect x="' + f(st.x) + '" y="' + f(st.y) + '" width="' + f(st.w) + '" height="' + f(st.h) + '" fill="' + BG + '" stroke="' + FG + '" stroke-width="1.2"/>');
      if (horiz) {
        for (p = st.x + 8.5; p < st.x + st.w - 4; p += 8.5) {
          out.push('<line x1="' + f(p) + '" y1="' + f(st.y) + '" x2="' + f(p) + '" y2="' + f(st.y + st.h) + '" stroke="' + MID + '" stroke-width="0.75"/>');
        }
        var cy = st.y + st.h / 2, x0 = st.dir === 'E' ? st.x + 10 : st.x + st.w - 10, x1 = st.dir === 'E' ? st.x + st.w - 10 : st.x + 10, sg = st.dir === 'E' ? 1 : -1;
        out.push('<line x1="' + f(x0) + '" y1="' + f(cy) + '" x2="' + f(x1) + '" y2="' + f(cy) + '" stroke="' + ACCENT + '" stroke-width="1.2"/>');
        out.push('<circle cx="' + f(x0) + '" cy="' + f(cy) + '" r="2.4" fill="' + ACCENT + '"/>');
        out.push('<polyline points="' + f(x1 - sg * 6) + ',' + f(cy - 4) + ' ' + f(x1) + ',' + f(cy) + ' ' + f(x1 - sg * 6) + ',' + f(cy + 4) + '" fill="none" stroke="' + ACCENT + '" stroke-width="1.2"/>');
        var ux = (x0 + x1) / 2;
        out.push('<rect x="' + f(ux - 11) + '" y="' + f(cy - 6) + '" width="22" height="12" fill="' + BG + '" fill-opacity="0.92"/>');
        out.push('<text x="' + f(ux) + '" y="' + f(cy + 3) + '" text-anchor="middle" fill="' + FG + '" font-family="' + FONT + '" font-size="8" font-weight="500" letter-spacing="0.8">UP</text>');
      } else {
        for (p = st.y + 8.5; p < st.y + st.h - 4; p += 8.5) {
          out.push('<line x1="' + f(st.x) + '" y1="' + f(p) + '" x2="' + f(st.x + st.w) + '" y2="' + f(p) + '" stroke="' + MID + '" stroke-width="0.75"/>');
        }
        var cx = st.x + st.w / 2, y0 = st.dir === 'S' ? st.y + 10 : st.y + st.h - 10, y1 = st.dir === 'S' ? st.y + st.h - 10 : st.y + 10, ys = st.dir === 'S' ? 1 : -1;
        out.push('<line x1="' + f(cx) + '" y1="' + f(y0) + '" x2="' + f(cx) + '" y2="' + f(y1) + '" stroke="' + ACCENT + '" stroke-width="1.2"/>');
        out.push('<circle cx="' + f(cx) + '" cy="' + f(y0) + '" r="2.4" fill="' + ACCENT + '"/>');
        out.push('<polyline points="' + f(cx - 4) + ',' + f(y1 - ys * 6) + ' ' + f(cx) + ',' + f(y1) + ' ' + f(cx + 4) + ',' + f(y1 - ys * 6) + '" fill="none" stroke="' + ACCENT + '" stroke-width="1.2"/>');
        var uy = (y0 + y1) / 2;
        out.push('<rect x="' + f(cx - 11) + '" y="' + f(uy - 6) + '" width="22" height="12" fill="' + BG + '" fill-opacity="0.92"/>');
        out.push('<text x="' + f(cx) + '" y="' + f(uy + 3) + '" text-anchor="middle" fill="' + FG + '" font-family="' + FONT + '" font-size="8" font-weight="500" letter-spacing="0.8">UP</text>');
      }
    }
    out.push('</g>');
    return out.join('');
  }

  function renderCores(cores) {
    if (!cores || !cores.length) return '';
    var out = ['<g>'];
    for (var i = 0; i < cores.length; i++) {
      var c = cores[i];
      out.push('<rect x="' + f(c.x) + '" y="' + f(c.y) + '" width="' + f(c.w) + '" height="' + f(c.h) + '" fill="' + BG + '" stroke="' + FG + '" stroke-width="1.4"/>');
      out.push('<line x1="' + f(c.x) + '" y1="' + f(c.y) + '" x2="' + f(c.x + c.w) + '" y2="' + f(c.y + c.h) + '" stroke="' + DIM + '" stroke-width="0.8"/>');
      out.push('<line x1="' + f(c.x + c.w) + '" y1="' + f(c.y) + '" x2="' + f(c.x) + '" y2="' + f(c.y + c.h) + '" stroke="' + DIM + '" stroke-width="0.8"/>');
      if (c.label) {
        var cx = c.x + c.w / 2, cy = c.y + c.h / 2;
        out.push('<rect x="' + f(cx - 13) + '" y="' + f(cy - 6) + '" width="26" height="12" fill="' + BG + '"/>');
        out.push('<text x="' + f(cx) + '" y="' + f(cy + 3) + '" text-anchor="middle" fill="' + MID + '" font-family="' + FONT + '" font-size="7.5" letter-spacing="0.8">' + esc(c.label) + '</text>');
      }
    }
    out.push('</g>');
    return out.join('');
  }

  function renderCantilevers(cantilevers) {
    if (!cantilevers || !cantilevers.length) return '';
    var out = ['<g>'];
    for (var i = 0; i < cantilevers.length; i++) {
      var cv = cantilevers[i];
      out.push('<rect x="' + f(cv.x) + '" y="' + f(cv.y) + '" width="' + f(cv.w) + '" height="' + f(cv.h) + '" fill="none" stroke="' + ACCENT + '" stroke-opacity="0.72" stroke-width="1.15" stroke-dasharray="8 5"/>');
      if (cv.label) {
        var tx, ty, rot = '';
        if (cv.side === 'bottom') { tx = cv.x + cv.w / 2; ty = cv.y + cv.h - 7; }
        else if (cv.side === 'top') { tx = cv.x + cv.w / 2; ty = cv.y + 12; }
        else if (cv.side === 'below') { tx = cv.x + cv.w / 2; ty = cv.y + cv.h + 11; }
        else if (cv.side === 'left') { tx = cv.x + 13; ty = cv.y + cv.h / 2; rot = ' transform="rotate(-90 ' + f(tx) + ' ' + f(ty) + ')"'; }
        else { tx = cv.x + cv.w - 11; ty = cv.y + cv.h / 2; rot = ' transform="rotate(90 ' + f(tx) + ' ' + f(ty) + ')"'; }
        out.push('<text x="' + f(tx) + '" y="' + f(ty) + '" text-anchor="middle" fill="' + ACCENT + '" fill-opacity="0.85" font-family="' + FONT + '" font-size="7.5" letter-spacing="1.4"' + rot + '>' + esc(cv.label) + '</text>');
      }
    }
    out.push('</g>');
    return out.join('');
  }

  function hits(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function renderRoomLabels(rooms, stairs, cores, waters, colRects, projectArea) {
    var out = ['<g>'], totalInt = 0, i, k, r;
    for (i = 0; i < rooms.length; i++) if (!rooms[i].isExterior) totalInt += rooms[i].w * rooms[i].h;
    var targetArea = Math.max(240, Math.round(projectArea * (projectArea > 1600 ? 0.36 : 0.72)));
    var bigObs = (stairs || []).concat(cores || []).concat(waters || []);
    var allObs = bigObs.concat(colRects || []);

    for (i = 0; i < rooms.length; i++) {
      r = rooms[i];
      if (r.w < 54 || r.h < 32) continue;
      var fontSize = (r.w < 105 || r.name.length > 15) ? 8 : 9.2;
      var pillW = Math.min(r.w - 16, Math.max(58, r.name.length * (fontSize * 0.72) + 14));
      var pillH = 26;
      var cx = r.x + r.w / 2, cy = r.y + r.h / 2;

      // Candidate offsets: center first, then clean shifts inside the room
      var cands = [[cx, cy], [cx, cy + 20], [cx, cy - 20], [cx, cy + 34], [cx, cy - 34], [cx - 32, cy], [cx + 32, cy]];
      for (k = 0; k < bigObs.length; k++) {
        var ob = bigObs[k];
        if (hits(cx - pillW / 2, cy - pillH / 2, pillW, pillH, ob.x - 4, ob.y - 4, ob.w + 8, ob.h + 8)) {
          var topS = ob.y - r.y, botS = (r.y + r.h) - (ob.y + ob.h);
          var leftS = ob.x - r.x, rightS = (r.x + r.w) - (ob.x + ob.w);
          if (botS >= 34) cands.unshift([cx, ob.y + ob.h + botS / 2]);
          if (topS >= 34) cands.unshift([cx, r.y + topS / 2]);
          if (rightS >= pillW + 10) cands.unshift([ob.x + ob.w + rightS / 2, cy]);
          if (leftS >= pillW + 10) cands.unshift([r.x + leftS / 2, cy]);
        }
      }

      var placed = false;
      for (var cIdx = 0; cIdx < cands.length; cIdx++) {
        var tx = cands[cIdx][0], ty = cands[cIdx][1];
        if (tx - pillW / 2 < r.x + 6 || tx + pillW / 2 > r.x + r.w - 6) continue;
        if (ty - pillH / 2 < r.y + 4 || ty + pillH / 2 > r.y + r.h - 4) continue;
        var ok = true;
        for (k = 0; k < allObs.length; k++) {
          var o = allObs[k];
          if (hits(tx - pillW / 2, ty - pillH / 2, pillW, pillH, o.x - 3, o.y - 3, o.w + 6, o.h + 6)) { ok = false; break; }
        }
        if (ok) { cx = tx; cy = ty; placed = true; break; }
      }
      if (!placed) continue;

      var sqm = r.isExterior
        ? Math.max(18, Math.round((r.w * r.h) / (PX_PER_M * PX_PER_M)))
        : Math.max(14, Math.round(((r.w * r.h) / Math.max(1, totalInt)) * targetArea));
      out.push('<rect x="' + f(cx - pillW / 2) + '" y="' + f(cy - 12) + '" width="' + f(pillW) + '" height="25" fill="' + BG + '" fill-opacity="0.80"/>');
      out.push('<text x="' + f(cx) + '" y="' + f(cy - 1.5) + '" text-anchor="middle" fill="' + (r.isExterior ? MID : FG) + '" font-family="' + FONT + '" font-size="' + fontSize + '" font-weight="500" letter-spacing="1.2">' + esc(r.name) + '</text>');
      out.push('<text x="' + f(cx) + '" y="' + f(cy + 10) + '" text-anchor="middle" fill="' + DIM + '" font-family="' + FONT + '" font-size="8" letter-spacing="0.6">' + sqm + ' m&#178;</text>');
    }
    out.push('</g>');
    return out.join('');
  }

  function renderEntry(e) {
    if (!e) return '';
    var x = e.x, y = e.y, d = e.dir, pts, tx = x, ty = y;
    if (d === 'S') { pts = f(x) + ',' + f(y + 6) + ' ' + f(x - 5) + ',' + f(y - 3) + ' ' + f(x + 5) + ',' + f(y - 3); ty = y - 8; }
    else if (d === 'N') { pts = f(x) + ',' + f(y - 6) + ' ' + f(x - 5) + ',' + f(y + 3) + ' ' + f(x + 5) + ',' + f(y + 3); ty = y + 14; }
    else if (d === 'E') { pts = f(x + 6) + ',' + f(y) + ' ' + f(x - 3) + ',' + f(y - 5) + ' ' + f(x - 3) + ',' + f(y + 5); tx = x - 2; ty = y - 10; }
    else { pts = f(x - 6) + ',' + f(y) + ' ' + f(x + 3) + ',' + f(y - 5) + ' ' + f(x + 3) + ',' + f(y + 5); tx = x + 2; ty = y - 10; }
    return '<g><polygon points="' + pts + '" fill="' + ACCENT + '"/>' +
      '<text x="' + f(tx) + '" y="' + f(ty) + '" text-anchor="middle" fill="' + ACCENT + '" font-family="' + FONT + '" font-size="7.5" font-weight="500" letter-spacing="1.4">ENTRY</text></g>';
  }

  function renderNorthArrow(cx, cy, deg) {
    return '<g transform="translate(' + cx + ',' + cy + ')">' +
      '<circle cx="0" cy="0" r="26" fill="' + BG + '" stroke="' + DIM + '" stroke-width="0.9"/>' +
      '<circle cx="0" cy="0" r="21" fill="none" stroke="' + FAINT + '" stroke-width="0.7" stroke-dasharray="2 3"/>' +
      '<g transform="rotate(' + f(deg) + ')">' +
        '<line x1="0" y1="-26" x2="0" y2="26" stroke="' + DIM + '" stroke-width="0.7"/>' +
        '<line x1="-26" y1="0" x2="26" y2="0" stroke="' + DIM + '" stroke-width="0.7"/>' +
        '<polygon points="0,-19 6,4 0,0" fill="' + ACCENT + '"/>' +
        '<polygon points="0,-19 -6,4 0,0" fill="none" stroke="' + FG + '" stroke-width="0.9"/>' +
      '</g>' +
      '<rect x="-7" y="-38" width="14" height="11" fill="' + BG + '"/>' +
      '<text x="0" y="-30" text-anchor="middle" fill="' + FG + '" font-family="' + FONT + '" font-size="9.5" font-weight="500" letter-spacing="1">N</text>' +
    '</g>';
  }

  function renderScaleBar(x, y) {
    var m1 = PX_PER_M, m2 = PX_PER_M * 2, m5 = PX_PER_M * 5, h = 7;
    return '<g>' +
      '<text x="' + x + '" y="' + (y - 14) + '" fill="' + MID + '" font-family="' + FONT + '" font-size="8" letter-spacing="1.8">METRIC SCALE  1:200</text>' +
      '<rect x="' + x + '" y="' + y + '" width="' + m1 + '" height="' + h + '" fill="' + FG + '" stroke="' + FG + '" stroke-width="0.8"/>' +
      '<rect x="' + (x + m1) + '" y="' + y + '" width="' + m1 + '" height="' + h + '" fill="none" stroke="' + FG + '" stroke-width="0.8"/>' +
      '<rect x="' + (x + m2) + '" y="' + y + '" width="' + (m5 - m2) + '" height="' + (h / 2) + '" fill="' + FG + '" stroke="' + FG + '" stroke-width="0.6"/>' +
      '<rect x="' + (x + m2) + '" y="' + (y + h / 2) + '" width="' + (m5 - m2) + '" height="' + (h / 2) + '" fill="none" stroke="' + FG + '" stroke-width="0.6"/>' +
      '<line x1="' + x + '" y1="' + (y - 3) + '" x2="' + x + '" y2="' + (y + h + 3) + '" stroke="' + FG + '" stroke-width="0.9"/>' +
      '<line x1="' + (x + m1) + '" y1="' + y + '" x2="' + (x + m1) + '" y2="' + (y + h + 3) + '" stroke="' + MID + '" stroke-width="0.8"/>' +
      '<line x1="' + (x + m2) + '" y1="' + y + '" x2="' + (x + m2) + '" y2="' + (y + h + 3) + '" stroke="' + MID + '" stroke-width="0.8"/>' +
      '<line x1="' + (x + m5) + '" y1="' + (y - 3) + '" x2="' + (x + m5) + '" y2="' + (y + h + 3) + '" stroke="' + FG + '" stroke-width="0.9"/>' +
      '<text x="' + x + '" y="' + (y + 21) + '" text-anchor="middle" fill="' + MID + '" font-family="' + FONT + '" font-size="8.5">0</text>' +
      '<text x="' + (x + m1) + '" y="' + (y + 21) + '" text-anchor="middle" fill="' + MID + '" font-family="' + FONT + '" font-size="8.5">1</text>' +
      '<text x="' + (x + m2) + '" y="' + (y + 21) + '" text-anchor="middle" fill="' + MID + '" font-family="' + FONT + '" font-size="8.5">2</text>' +
      '<text x="' + (x + m5) + '" y="' + (y + 21) + '" text-anchor="middle" fill="' + FG + '" font-family="' + FONT + '" font-size="8.5">5 m</text>' +
    '</g>';
  }

  function renderLegend(x, y, uid) {
    return '<g>' +
      '<text x="' + x + '" y="' + (y - 14) + '" fill="' + MID + '" font-family="' + FONT + '" font-size="8" letter-spacing="1.8">LEGEND</text>' +
      '<rect x="' + x + '" y="' + y + '" width="22" height="7" fill="' + FG + '" fill-opacity="0.9"/>' +
      '<text x="' + (x + 30) + '" y="' + (y + 6.5) + '" fill="' + MID + '" font-family="' + FONT + '" font-size="8" letter-spacing="1">CONCRETE WALL</text>' +
      '<line x1="' + x + '" y1="' + (y + 19) + '" x2="' + (x + 22) + '" y2="' + (y + 19) + '" stroke="' + MID + '" stroke-width="0.7"/>' +
      '<line x1="' + x + '" y1="' + (y + 21.5) + '" x2="' + (x + 22) + '" y2="' + (y + 21.5) + '" stroke="' + FG + '" stroke-width="0.95"/>' +
      '<line x1="' + x + '" y1="' + (y + 24) + '" x2="' + (x + 22) + '" y2="' + (y + 24) + '" stroke="' + MID + '" stroke-width="0.7"/>' +
      '<text x="' + (x + 30) + '" y="' + (y + 24.5) + '" fill="' + MID + '" font-family="' + FONT + '" font-size="8" letter-spacing="1">GLAZING</text>' +
      '<line x1="' + (x + 148) + '" y1="' + (y + 3.5) + '" x2="' + (x + 172) + '" y2="' + (y + 3.5) + '" stroke="' + ACCENT + '" stroke-width="1.15" stroke-dasharray="6 3"/>' +
      '<text x="' + (x + 180) + '" y="' + (y + 6.5) + '" fill="' + MID + '" font-family="' + FONT + '" font-size="8" letter-spacing="1">CANTILEVER ABOVE</text>' +
      '<rect x="' + (x + 148) + '" y="' + (y + 16.5) + '" width="24" height="9" fill="url(#fp-water-' + uid + ')" stroke="' + MID + '" stroke-width="0.8"/>' +
      '<text x="' + (x + 180) + '" y="' + (y + 24.5) + '" fill="' + MID + '" font-family="' + FONT + '" font-size="8" letter-spacing="1">WATER BASIN</text>' +
    '</g>';
  }

  function renderTitleBlock(p) {
    var year = (p && p.year) ? String(p.year) : '2024';
    var numRaw = (p && p.number != null) ? String(p.number) : '01';
    var numPad = numRaw.length === 1 ? '0' + numRaw : numRaw;
    var title = ((p && p.title) ? String(p.title) : 'UNTITLED PROJECT').toUpperCase();
    var titleFont = title.length > 26 ? 11.5 : (title.length > 20 ? 12.8 : 14);
    var location = ((p && p.location) ? String(p.location) : 'LAHORE, PAKISTAN').toUpperCase();
    var area = ((p && p.area) ? String(p.area) : '840 SQM').toUpperCase();
    return '<g>' +
      '<rect x="766" y="620" width="404" height="148" fill="' + BG + '" stroke="' + FG + '" stroke-width="1.1"/>' +
      '<rect x="766" y="620" width="404" height="3" fill="' + ACCENT + '"/>' +
      '<line x1="766" y1="658" x2="1170" y2="658" stroke="' + DIM + '" stroke-width="0.8"/>' +
      '<line x1="766" y1="704" x2="1170" y2="704" stroke="' + DIM + '" stroke-width="0.8"/>' +
      '<line x1="766" y1="736" x2="1170" y2="736" stroke="' + DIM + '" stroke-width="0.8"/>' +
      '<line x1="1046" y1="704" x2="1046" y2="736" stroke="' + DIM + '" stroke-width="0.8"/>' +
      '<line x1="960" y1="736" x2="960" y2="768" stroke="' + DIM + '" stroke-width="0.8"/>' +
      '<line x1="1030" y1="736" x2="1030" y2="768" stroke="' + DIM + '" stroke-width="0.8"/>' +
      '<line x1="1100" y1="736" x2="1100" y2="768" stroke="' + DIM + '" stroke-width="0.8"/>' +
      '<text x="778" y="645" fill="' + FG + '" font-family="' + FONT + '" font-size="12.5" font-weight="500" letter-spacing="2.8">FORMA ARCHITECTS</text>' +
      '<text x="1158" y="644" text-anchor="end" fill="' + ACCENT + '" font-family="' + FONT + '" font-size="11" font-weight="500" letter-spacing="1.4">' + esc('FA-' + year + '-' + numPad) + '</text>' +
      '<text x="778" y="671" fill="' + DIM + '" font-family="' + FONT + '" font-size="7.2" letter-spacing="1.6">PROJECT</text>' +
      '<text x="778" y="692" fill="' + FG + '" font-family="' + FONT + '" font-size="' + titleFont + '" font-weight="500" letter-spacing="1.2">' + esc(title) + '</text>' +
      '<text x="778" y="715" fill="' + DIM + '" font-family="' + FONT + '" font-size="7.2" letter-spacing="1.6">LOCATION</text>' +
      '<text x="778" y="729" fill="' + FG + '" font-family="' + FONT + '" font-size="9.5" letter-spacing="0.9">' + esc(location) + '</text>' +
      '<text x="1056" y="715" fill="' + DIM + '" font-family="' + FONT + '" font-size="7.2" letter-spacing="1.6">AREA</text>' +
      '<text x="1056" y="729" fill="' + FG + '" font-family="' + FONT + '" font-size="9.5" letter-spacing="0.9">' + esc(area) + '</text>' +
      '<text x="778" y="747" fill="' + DIM + '" font-family="' + FONT + '" font-size="7.2" letter-spacing="1.5">DRAWING</text>' +
      '<text x="778" y="761" fill="' + FG + '" font-family="' + FONT + '" font-size="9.5" letter-spacing="0.8">GROUND FLOOR PLAN</text>' +
      '<text x="970" y="747" fill="' + DIM + '" font-family="' + FONT + '" font-size="7.2" letter-spacing="1.5">SCALE</text>' +
      '<text x="970" y="761" fill="' + FG + '" font-family="' + FONT + '" font-size="9.5" letter-spacing="0.8">1:200</text>' +
      '<text x="1040" y="747" fill="' + DIM + '" font-family="' + FONT + '" font-size="7.2" letter-spacing="1.5">SHEET</text>' +
      '<text x="1040" y="761" fill="' + ACCENT + '" font-family="' + FONT + '" font-size="9.5" font-weight="500" letter-spacing="0.8">A-101</text>' +
      '<text x="1110" y="747" fill="' + DIM + '" font-family="' + FONT + '" font-size="7.2" letter-spacing="1.5">DATE</text>' +
      '<text x="1110" y="761" fill="' + FG + '" font-family="' + FONT + '" font-size="9.5" letter-spacing="0.8">' + esc(year) + '</text>' +
    '</g>';
  }

  // --- MAIN PUBLIC API ---
  FORMA.renderFloorplanSVG = function (project) {
    var p = project || {};
    var seed = resolveSeed(p), rand = mulberry32(seed);
    var uid = sanitizeId(p.id != null ? p.id : (p.number || (seed & 0xffff)));
    var kind = resolveKind(p, rand);
    var cat = p.category ? String(p.category).toUpperCase() : 'RESIDENTIAL';
    var g = makeGrid(rand, kind);

    var plan = kind === 'courtyard' ? buildCourtyard(g, rand, cat, kind)
      : kind === 'linear' ? buildLinear(g, rand, cat, kind)
      : kind === 'cliff' ? buildCliff(g, rand, cat, kind)
      : kind === 'pavilion' ? buildPavilion(g, rand, cat, kind)
      : kind === 'gallery' ? buildGallery(g, rand, cat, kind)
      : buildMonolith(g, rand, cat, kind);

    if (rand() > 0.5) mirrorPlanX(plan, g);

    var waveWater = kind === 'pavilion' || kind === 'cliff' || rand() > 0.5;
    var northAngle = Math.round((rand() - 0.5) * 34);
    var titleText = (p.title || 'Project') + ' — Ground Floor Plan (1:200)';
    var ariaLabel = 'Architectural ground floor CAD blueprint for ' + (p.title || 'FORMA Architects project') + ', scale 1:200';
    var parts = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(ariaLabel) + '">',
      '<title>' + esc(titleText) + '</title>',
      renderDefs(uid, waveWater),
      '<rect x="0" y="0" width="1200" height="800" fill="' + BG + '"/>',
      '<rect x="20" y="20" width="1160" height="760" fill="url(#fp-majgrid-' + uid + ')"/>',
      renderSheetFrame(),
      renderStructuralGrid(g)
    ];

    var i;
    if (plan.contours.length) {
      parts.push('<g>');
      for (i = 0; i < plan.contours.length; i++) {
        var ct = plan.contours[i];
        parts.push('<path d="M ' + f(ct.x0) + ' ' + f(ct.y0) + ' Q ' + f(ct.qx) + ' ' + f(ct.qy) + ' ' + f(ct.x1) + ' ' + f(ct.y1) + '" fill="none" stroke="rgba(234,232,227,0.18)" stroke-width="0.8" stroke-dasharray="5 4"/>');
      }
      parts.push('</g>');
    }
    if (plan.pavings.length) {
      parts.push('<g>');
      for (i = 0; i < plan.pavings.length; i++) {
        var pr = plan.pavings[i];
        parts.push('<rect x="' + f(pr.x) + '" y="' + f(pr.y) + '" width="' + f(pr.w) + '" height="' + f(pr.h) + '" fill="url(#fp-pave-' + uid + ')" stroke="' + FAINT + '" stroke-width="0.6"/>');
      }
      parts.push('</g>');
    }

    parts.push(renderWaterBasins(plan.waters, uid), renderCantilevers(plan.cantilevers), renderWalls(plan.walls));

    var colRects = [];
    if (plan.columns.length) {
      parts.push('<g>');
      for (i = 0; i < plan.columns.length; i++) {
        var cx = gx(g, plan.columns[i].c), cy = gy(g, plan.columns[i].r);
        colRects.push({ x: cx - 6, y: cy - 6, w: 12, h: 12 });
        parts.push('<rect x="' + f(cx - 5.5) + '" y="' + f(cy - 5.5) + '" width="11" height="11" fill="' + FG + '"/>');
      }
      parts.push('</g>');
    }

    parts.push(
      renderCores(plan.cores), renderStairs(plan.stairs), renderEntry(plan.entry),
      renderRoomLabels(plan.rooms, plan.stairs, plan.cores, plan.waters, colRects, parseArea(p.area)),
      renderNorthArrow(88, 704, northAngle), renderScaleBar(158, 700),
      renderLegend(332, 696, uid), renderTitleBlock(p), '</svg>'
    );
    return parts.join('');
  };

  FORMA.floorplanDataUri = function (project) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(FORMA.renderFloorplanSVG(project));
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = FORMA;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
