/* FORMA ARCHITECTS: brief.js
 * 4-step project brief modal with per-step accessible validation, live duration
 * and phase-split estimate, localStorage draft persistence (forma_brief_draft_v2),
 * summary on submit, and reset. Classic script, shares window.FORMA.
 */
(function () {
  'use strict';
  var F = (window.FORMA = window.FORMA || {});
  var doc = document;
  var STORAGE_KEY = 'forma_brief_draft_v2';
  var TOTAL_STEPS = 4;

  var TYPOLOGY_META = {
    Residential: { baseMonths: 6, per1000: 2.2, split: [20, 25, 35, 20] },
    Cultural:    { baseMonths: 10, per1000: 2.6, split: [25, 25, 30, 20] },
    Commercial:  { baseMonths: 8, per1000: 1.9, split: [18, 24, 36, 22] },
    Pavilion:    { baseMonths: 4, per1000: 1.6, split: [25, 30, 30, 15] },
    Interior:    { baseMonths: 4, per1000: 1.8, split: [20, 25, 35, 20] }
  };

  var el = null;
  var bound = false;
  var state = defaultState();

  function defaultState() {
    return {
      step: 1,
      typology: '',
      area: 1000,
      location: '',
      siteStatus: '',
      timeline: '',
      name: '',
      email: '',
      phone: '',
      vision: '',
      submitted: false
    };
  }

  function $(id) { return doc.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatNumber(n) {
    var num = parseInt(n, 10) || 0;
    return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* ---------- safe localStorage ---------- */
  function readStorage() {
    try {
      if (!window.localStorage) return null;
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function writeStorage(data) {
    try {
      if (!window.localStorage) return false;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function removeStorage() {
    try {
      if (!window.localStorage) return;
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
  }

  function hasMeaningfulDraft(st) {
    return !!(
      st.typology ||
      st.area !== 1000 ||
      (st.location && st.location.trim()) ||
      st.siteStatus ||
      st.timeline ||
      (st.name && st.name.trim()) ||
      (st.email && st.email.trim()) ||
      (st.phone && st.phone.trim()) ||
      (st.vision && st.vision.trim())
    );
  }

  function updateDraftUI(visible, label) {
    if (!el) return;
    if (el.draftBadge) {
      el.draftBadge.hidden = !visible;
      if (label) el.draftBadge.textContent = label;
    }
    if (el.clearDraftBtn) {
      el.clearDraftBtn.hidden = !visible;
    }
  }

  function saveDraft() {
    if (state.submitted) return;
    if (!hasMeaningfulDraft(state)) {
      removeStorage();
      updateDraftUI(false);
      return;
    }
    var payload = {
      step: state.step,
      typology: state.typology,
      area: state.area,
      location: state.location,
      siteStatus: state.siteStatus,
      timeline: state.timeline,
      name: state.name,
      email: state.email,
      phone: state.phone,
      vision: state.vision,
      savedAt: Date.now()
    };
    var ok = writeStorage(payload);
    if (ok) updateDraftUI(true, 'DRAFT SAVED');
  }

  /* ---------- estimate calculation ---------- */
  function computeEstimate(typology, area) {
    var meta = TYPOLOGY_META[typology];
    if (!meta) return null;
    var sqm = Math.max(100, Math.min(10000, parseInt(area, 10) || 1000));
    var rawMonths = meta.baseMonths + (sqm / 1000) * meta.per1000;
    var minM = Math.max(3, Math.round(rawMonths));
    var maxM = minM + Math.max(2, Math.round(minM * 0.25));
    var sp = meta.split;
    return {
      minMonths: minM,
      maxMonths: maxM,
      summary: 'Est. design duration: ' + minM + '–' + maxM + ' months · Concept ' + sp[0] + '% · Schematic ' + sp[1] + '% · Technical ' + sp[2] + '% · Site ' + sp[3] + '%',
      shortText: minM + '–' + maxM + ' months (Concept ' + sp[0] + '% / Schematic ' + sp[1] + '% / Technical ' + sp[2] + '% / Site ' + sp[3] + '%)'
    };
  }

  function updateEstimateUI() {
    if (!el) return;
    if (el.areaValue) el.areaValue.textContent = formatNumber(state.area) + ' SQM';
    if (!el.estimateOutput) return;
    var est = computeEstimate(state.typology, state.area);
    if (!est) {
      el.estimateOutput.textContent = 'Select a typology for an estimate (' + formatNumber(state.area) + ' SQM).';
    } else {
      el.estimateOutput.textContent = est.summary;
    }
  }

  /* ---------- errors ---------- */
  function getErrorHost(fieldId) {
    if (!el || !el.form) return null;
    return el.form.querySelector('[data-error-for="' + fieldId + '"]');
  }

  function setFieldError(fieldId, msg) {
    var host = getErrorHost(fieldId);
    if (host) host.textContent = msg || '';
    var ctrl = $(fieldId);
    if (ctrl) {
      var wrap = ctrl.closest ? ctrl.closest('.field') : null;
      if (wrap) wrap.classList.toggle('has-error', !!msg);
      if (ctrl.tagName === 'INPUT' || ctrl.tagName === 'SELECT' || ctrl.tagName === 'TEXTAREA') {
        if (msg) ctrl.setAttribute('aria-invalid', 'true');
        else ctrl.removeAttribute('aria-invalid');
      } else {
        ctrl.classList.toggle('has-error', !!msg);
      }
    }
  }

  function clearStepErrors(stepNum) {
    if (!el || !el.steps) return;
    var fs = el.steps[stepNum - 1];
    if (!fs) return;
    var hosts = fs.querySelectorAll('[data-error-for]');
    for (var i = 0; i < hosts.length; i++) {
      var id = hosts[i].getAttribute('data-error-for');
      setFieldError(id, '');
    }
  }

  function validateStep(stepNum) {
    clearStepErrors(stepNum);
    var firstBad = null;
    function fail(id, msg) {
      setFieldError(id, msg);
      if (!firstBad) firstBad = id;
    }

    if (stepNum === 1) {
      if (!state.typology || !TYPOLOGY_META[state.typology]) {
        fail('briefTypologyGroup', 'Please select a project typology to continue.');
      }
    } else if (stepNum === 2) {
      var loc = (state.location || '').trim();
      if (loc.length < 2) {
        fail('briefSiteLocation', 'Enter a city, country or plot reference.');
      }
      if (!state.siteStatus) {
        fail('briefSiteStatus', 'Select the current status of the site.');
      }
      if (!state.timeline) {
        fail('briefTimeline', 'Select an indicative timeline.');
      }
    } else if (stepNum === 3) {
      var nm = (state.name || '').trim();
      if (nm.length < 2) {
        fail('briefName', 'Please enter your full name.');
      }
      var em = (state.email || '').trim();
      if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) {
        fail('briefEmail', 'Enter a valid email address.');
      }
      var ph = (state.phone || '').trim();
      if (ph) {
        var digits = ph.replace(/\D/g, '');
        if (digits.length < 7 || !/^[+\d\s().-]+$/.test(ph)) {
          fail('briefPhone', 'Enter a valid phone number or leave blank.');
        }
      }
    } else if (stepNum === 4) {
      var vis = (state.vision || '').trim();
      if (vis.length < 15) {
        fail('briefVision', 'Share at least a brief sentence (15+ characters) about the project.');
      }
    }

    if (firstBad) {
      var target = $(firstBad);
      if (target) {
        if (firstBad === 'briefTypologyGroup') {
          var firstPill = target.querySelector('.pill');
          if (firstPill) firstPill.focus();
        } else {
          target.focus();
        }
      }
      return false;
    }
    return true;
  }

  /* ---------- UI sync ---------- */
  function syncControlsFromState() {
    if (!el) return;
    if (el.typologyGroup) {
      var pills = el.typologyGroup.querySelectorAll('.pill[data-type]');
      for (var i = 0; i < pills.length; i++) {
        var active = pills[i].getAttribute('data-type') === state.typology;
        pills[i].setAttribute('aria-pressed', String(active));
        pills[i].classList.toggle('is-active', active);
      }
    }
    if (el.areaRange) el.areaRange.value = String(state.area);
    if (el.siteLocation) el.siteLocation.value = state.location;
    if (el.siteStatus) el.siteStatus.value = state.siteStatus;
    if (el.timeline) el.timeline.value = state.timeline;
    if (el.name) el.name.value = state.name;
    if (el.email) el.email.value = state.email;
    if (el.phone) el.phone.value = state.phone;
    if (el.vision) el.vision.value = state.vision;
    updateEstimateUI();
  }

  function renderStep(focusStep) {
    if (!el) return;
    var s = Math.max(1, Math.min(TOTAL_STEPS, state.step));
    state.step = s;
    for (var i = 0; i < el.steps.length; i++) {
      var num = parseInt(el.steps[i].getAttribute('data-step'), 10);
      var on = num === s;
      el.steps[i].classList.toggle('is-active', on);
      el.steps[i].hidden = !on;
    }
    if (el.stepLabel) {
      el.stepLabel.textContent = state.submitted ? 'COMPLETED' : ('STEP ' + s + ' OF ' + TOTAL_STEPS);
    }
    var pct = state.submitted ? 100 : Math.round((s / TOTAL_STEPS) * 100);
    if (el.progressBar) {
      el.progressBar.style.transform = 'scaleX(' + (pct / 100).toFixed(3) + ')';
      var barWrap = el.progressBar.parentElement;
      if (barWrap && barWrap.getAttribute('role') === 'progressbar') {
        barWrap.setAttribute('aria-valuenow', String(pct));
      }
    }
    if (el.prevBtn) el.prevBtn.hidden = s <= 1;
    if (el.nextBtn) el.nextBtn.hidden = s >= TOTAL_STEPS;
    if (el.submitBtn) el.submitBtn.hidden = s < TOTAL_STEPS;
    if (el.formContainer) el.formContainer.hidden = !!state.submitted;
    if (el.successState) el.successState.hidden = !state.submitted;

    if (focusStep && !state.submitted) {
      var activeFs = el.steps[s - 1];
      if (activeFs) {
        var focusable = activeFs.querySelector('button, input, select, textarea');
        if (focusable) focusable.focus();
      }
    }
  }

  function renderSummary() {
    if (!el || !el.summaryOutput) return;
    var est = computeEstimate(state.typology, state.area);
    var rows = [
      ['TYPOLOGY', state.typology],
      ['AREA', formatNumber(state.area) + ' SQM'],
      ['ESTIMATE', est ? est.shortText : '—'],
      ['SITE', state.location + ' (' + state.siteStatus + ')'],
      ['TIMELINE', state.timeline],
      ['CONTACT', state.name + ' · ' + state.email + (state.phone ? ' · ' + state.phone : '')],
      ['VISION', state.vision]
    ];
    var html = '<dl class="spec-list brief-summary-list">';
    for (var i = 0; i < rows.length; i++) {
      html += '<div class="spec"><dt>' + esc(rows[i][0]) + '</dt><dd>' + esc(rows[i][1]) + '</dd></div>';
    }
    html += '</dl>';
    el.summaryOutput.innerHTML = html;
  }

  /* ---------- actions ---------- */
  function goNext() {
    if (!validateStep(state.step)) return;
    if (state.step < TOTAL_STEPS) {
      state.step += 1;
      saveDraft();
      renderStep(true);
    }
  }

  function goPrev() {
    if (state.step > 1) {
      state.step -= 1;
      saveDraft();
      renderStep(true);
    }
  }

  function onSubmit(e) {
    if (e) e.preventDefault();
    for (var s = 1; s <= TOTAL_STEPS; s++) {
      if (!validateStep(s)) {
        state.step = s;
        renderStep(false);
        validateStep(s);
        return;
      }
    }
    state.submitted = true;
    removeStorage();
    updateDraftUI(false);
    renderSummary();
    renderStep(false);
    if (el.successState) el.successState.focus();
    if (F.toast) F.toast('Project brief received. We will reply within two working days.');
  }

  function reset(clearStorage) {
    state = defaultState();
    if (clearStorage !== false) removeStorage();
    updateDraftUI(false);
    for (var s = 1; s <= TOTAL_STEPS; s++) clearStepErrors(s);
    syncControlsFromState();
    renderStep(false);
  }

  function prefill(opts) {
    if (!opts) return;
    if (state.submitted) reset(false);
    if (opts.typology) {
      var normalized = opts.typology.charAt(0).toUpperCase() + opts.typology.slice(1).toLowerCase();
      if (TYPOLOGY_META[normalized]) state.typology = normalized;
    }
    if (opts.area) {
      var a = parseInt(String(opts.area).replace(/[^\d]/g, ''), 10);
      if (a >= 100 && a <= 10000) state.area = Math.round(a / 50) * 50;
    }
    if (opts.location && !state.location) state.location = opts.location;
    if (opts.vision) state.vision = opts.vision;
    state.step = 1;
    syncControlsFromState();
    saveDraft();
    renderStep(false);
  }

  function open(opts, opener) {
    if (!bind()) return;
    if (opts) prefill(opts);
    else renderStep(false);
    if (F.overlays && F.overlays.open) {
      F.overlays.open('briefModal', { opener: opener || doc.activeElement });
    } else if (el.modal) {
      el.modal.classList.add('open');
      el.modal.setAttribute('aria-hidden', 'false');
    }
  }

  /* ---------- binding ---------- */
  function bindField(node, key, fieldId, eventName) {
    if (!node) return;
    node.addEventListener(eventName || 'input', function () {
      state[key] = node.value;
      setFieldError(fieldId, '');
      saveDraft();
    });
  }

  function restoreDraft() {
    var saved = readStorage();
    if (!saved) return;
    if (saved.typology && TYPOLOGY_META[saved.typology]) state.typology = saved.typology;
    if (typeof saved.area === 'number' && saved.area >= 100 && saved.area <= 10000) state.area = saved.area;
    if (typeof saved.location === 'string') state.location = saved.location;
    if (typeof saved.siteStatus === 'string') state.siteStatus = saved.siteStatus;
    if (typeof saved.timeline === 'string') state.timeline = saved.timeline;
    if (typeof saved.name === 'string') state.name = saved.name;
    if (typeof saved.email === 'string') state.email = saved.email;
    if (typeof saved.phone === 'string') state.phone = saved.phone;
    if (typeof saved.vision === 'string') state.vision = saved.vision;
    if (typeof saved.step === 'number' && saved.step >= 1 && saved.step <= TOTAL_STEPS) state.step = saved.step;
    if (hasMeaningfulDraft(state)) {
      updateDraftUI(true, 'DRAFT RESTORED');
    }
  }

  function bind() {
    if (bound) return true;
    var modal = $('briefModal');
    var form = $('briefForm');
    if (!modal || !form) return false;
    bound = true;
    el = {
      modal: modal,
      form: form,
      formContainer: $('briefFormContainer'),
      successState: $('briefSuccessState'),
      summaryOutput: $('briefSummaryOutput'),
      progressBar: $('briefProgressBar'),
      stepLabel: $('briefStepLabel'),
      draftBadge: $('briefDraftBadge'),
      clearDraftBtn: $('briefClearDraftBtn'),
      typologyGroup: $('briefTypologyGroup'),
      areaRange: $('briefAreaRange'),
      areaValue: $('briefAreaValue'),
      estimateOutput: $('briefEstimateOutput'),
      siteLocation: $('briefSiteLocation'),
      siteStatus: $('briefSiteStatus'),
      timeline: $('briefTimeline'),
      name: $('briefName'),
      email: $('briefEmail'),
      phone: $('briefPhone'),
      vision: $('briefVision'),
      prevBtn: $('briefPrevBtn'),
      nextBtn: $('briefNextBtn'),
      submitBtn: $('briefSubmitBtn'),
      resetBtn: $('briefResetBtn'),
      steps: Array.prototype.slice.call(form.querySelectorAll('.brief-step[data-step]'))
    };

    if (el.typologyGroup) {
      el.typologyGroup.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.pill[data-type]') : null;
        if (!btn) return;
        state.typology = btn.getAttribute('data-type') || '';
        setFieldError('briefTypologyGroup', '');
        syncControlsFromState();
        saveDraft();
      });
    }

    if (el.areaRange) {
      el.areaRange.addEventListener('input', function () {
        state.area = parseInt(el.areaRange.value, 10) || 1000;
        updateEstimateUI();
        saveDraft();
      });
    }

    bindField(el.siteLocation, 'location', 'briefSiteLocation', 'input');
    bindField(el.siteStatus, 'siteStatus', 'briefSiteStatus', 'change');
    bindField(el.timeline, 'timeline', 'briefTimeline', 'change');
    bindField(el.name, 'name', 'briefName', 'input');
    bindField(el.email, 'email', 'briefEmail', 'input');
    bindField(el.phone, 'phone', 'briefPhone', 'input');
    bindField(el.vision, 'vision', 'briefVision', 'input');

    if (el.prevBtn) el.prevBtn.addEventListener('click', goPrev);
    if (el.nextBtn) el.nextBtn.addEventListener('click', goNext);
    el.form.addEventListener('submit', onSubmit);

    if (el.clearDraftBtn) {
      el.clearDraftBtn.addEventListener('click', function () {
        reset(true);
        if (F.toast) F.toast('Brief draft cleared.');
        var firstPill = el.typologyGroup && el.typologyGroup.querySelector('.pill');
        if (firstPill) firstPill.focus();
      });
    }

    if (el.resetBtn) {
      el.resetBtn.addEventListener('click', function () {
        reset(true);
        renderStep(true);
      });
    }

    restoreDraft();
    syncControlsFromState();
    renderStep(false);
    return true;
  }

  F.brief = {
    init: bind,
    open: open,
    prefill: prefill,
    reset: reset,
    computeEstimate: computeEstimate
  };
})();
