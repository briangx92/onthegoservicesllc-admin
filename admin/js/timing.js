/* When a customer would like to come in, as they said it on the website
   form or on the phone. Stored as data (days, time of day, or an exact
   date and time), not as a sentence, so the shop can read it at a glance.
   It is the customer's wish, nothing more: the shop schedules the job
   itself, so nothing here is checked against anyone's day and no times
   are offered or held. */
(function () {
  'use strict';
  var OA = window.OA, h = OA.h, ui = OA.ui;
  var DAY_ORDER = [1, 2, 3, 4, 5, 6, 0], DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], DAY_LONG = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  var PARTS = { any: { label: 'Any time', from: '00:00', to: '24:00' }, morning: { label: 'Mornings', from: '00:00', to: '12:00' }, afternoon: { label: 'Afternoons', from: '12:00', to: '17:00' }, evening: { label: 'Evenings', from: '17:00', to: '24:00' } };
  var DURS = [[30, '30 minutes'], [60, '1 hour'], [90, '1½ hours'], [120, '2 hours'], [180, '3 hours'], [240, '4 hours'], [360, '6 hours']];

  OA.defaultDur = function (kind, size) { return 60; };
  OA.cleanPref = function (p) {
    p = p || {};
    var mode = ['flex', 'days', 'exact'].indexOf(p.mode) >= 0 ? p.mode : 'flex';
    var days = (Array.isArray(p.days) ? p.days : []).map(Number).filter(function (d, i, a) { return d >= 0 && d <= 6 && a.indexOf(d) === i; }).sort(function (a, b) { return DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b); });
    return { mode: mode, days: days, part: PARTS[p.part] ? p.part : 'any', date: p.date || '', start: p.start || '', dur: +p.dur || 60 };
  };

  /* The sentence shown in lists and sent in texts. Always built from the data, so the two cannot disagree. */
  OA.prefText = function (p) {
    p = OA.cleanPref(p);
    if (p.mode === 'exact') return OA.validISO(p.date) && p.start ? OA.fmtDow(p.date) + ', ' + OA.fmtRange(p.start, OA.hhmm(OA.mins(p.start) + p.dur)) : 'A specific time (not set)';
    var part = p.part === 'any' ? '' : ', ' + PARTS[p.part].label.toLowerCase();
    if (p.mode === 'flex') return 'Flexible' + part;
    var d = p.days.slice().sort(function (a, b) { return a - b; }).join(',');
    var names = d === '0,6' ? 'Weekends' : d === '1,2,3,4,5' ? 'Weekdays' : p.days.map(function (x) { return DAY_LONG[x]; }).join(', ').replace(/, ([^,]*)$/, ' and $1');
    return (names || 'Certain days') + part;
  };

  /* The form control: what the customer asked for, recorded as data.
     Call refresh() when the form around it changes. */
  OA.timingField = function (o) {
    var p = OA.cleanPref(o.pref), touched = false;
    var mode = ui.select([['flex', 'Flexible, any day'], ['days', 'Certain days'], ['exact', 'A specific date and time']], p.mode, { 'aria-label': 'When' });
    var part = ui.select(Object.keys(PARTS).map(function (k) { return [k, PARTS[k].label]; }), p.part, { 'aria-label': 'Time of day' });
    var days = h('div', { class: 'daychips', role: 'group', 'aria-label': 'Days' });
    DAY_ORDER.forEach(function (d) {
      var cb = h('input', { type: 'checkbox', value: String(d), checked: p.days.indexOf(d) >= 0 }); cb.addEventListener('change', changed);
      days.appendChild(h('label', { class: 'daychip' }, cb, h('span', { text: DAY_SHORT[d] })));
    });
    var date = ui.input(p.date, { type: 'date', 'aria-label': 'Date' }), start = ui.input(p.start || '13:00', { type: 'time', step: 900, 'aria-label': 'Start time' });
    var dur = ui.select(DURS.map(function (x) { return [String(x[0]), x[1]]; }), String(p.dur), { 'aria-label': 'How long' });
    var durTouched = !!o.pref && !!o.pref.dur;
    var exact = h('div', { class: 'timing-exact' }, ui.field('Date', date), ui.field('Starts', start), ui.field('Length', dur));
    var status = h('div', { class: 'timing-status', 'aria-live': 'polite' });
    var legacy = o.legacyText ? h('p', { class: 'note', text: 'The website form said: “' + o.legacyText + '”. Choosing a time here replaces it.' }) : null;
    var el = h('div', { class: 'timing' }, h('div', { class: 'row' }, mode, part), days, exact, status, legacy);

    function read() {
      var vals = { mode: mode.value, part: part.value, days: [].slice.call(days.querySelectorAll('input:checked')).map(function (i) { return +i.value; }), date: date.value, start: start.value, dur: +dur.value };
      return OA.cleanPref(vals);
    }
    function validate() {
      var v = read();
      if (v.mode === 'days' && !v.days.length) return ['Pick at least one day, or choose Flexible.'];
      if (v.mode === 'exact' && !OA.validISO(v.date)) return ['Pick the date they asked for, or choose Flexible.'];
      return [];
    }
    function paint() {
      var v = read();
      days.hidden = v.mode !== 'days'; part.hidden = v.mode === 'exact'; exact.hidden = v.mode !== 'exact';
      OA.clear(status);
      var errs = touched ? validate() : [];
      errs.forEach(function (m) { status.appendChild(h('div', { class: 'hint bad', text: m })); });
    }
    function changed() { touched = true; paint(); o.onChange && o.onChange(); }
    mode.addEventListener('change', changed); part.addEventListener('change', changed); date.addEventListener('change', changed); start.addEventListener('change', changed);
    dur.addEventListener('change', function () { durTouched = true; changed(); });
    paint();
    return {
      el: el,
      get: function () { return read(); },
      text: function () { return OA.prefText(read()); },
      touched: function () { return touched; },
      validate: validate,
      refresh: function () { paint(); }
    };
  };
})();
