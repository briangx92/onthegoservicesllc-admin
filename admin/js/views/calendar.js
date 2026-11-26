/* Calendar: a month to see the shape of things, a week to see the
   shape of a week, a day to see its jobs. Jobs are the shop's
   scheduled work. A job card says when it is, whose it is, and who it
   is assigned to; nobody's day is a column here. */
(function () {
  'use strict';
  var OA = window.OA, h = OA.h, S = OA.store, ui = OA.ui;

  var MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function monday(iso) { var d = OA.dow(iso); return OA.addDays(iso, d === 0 ? -6 : 1 - d); }

  /* Months are addressed by their key, 'YYYY-MM'; the anchor day for a
     month is always its first. */
  function monthKey(iso) { return String(iso).slice(0, 7); }
  function validMonthKey(m) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '') && OA.validISO(m + '-01'); }
  function shiftMonth(iso, n) { var d = OA.parse(iso); d.setDate(1); d.setMonth(d.getMonth() + n); return OA.iso(d); }
  function monthLabel(iso) { var d = OA.parse(iso); return MONTHS_FULL[d.getMonth()] + ' ' + d.getFullYear(); }

  function dayJobs(day) {
    return OA.scopeAppts(S.state.appts).filter(function (a) { return a.date === day && a.status !== 'cancelled' && OA.jobAtShop(a); })
      .sort(function (a, b) { return OA.mins(a.start) - OA.mins(b.start); });
  }

  function toolbar(mode, anchor) {
    function link(n) {
      if (mode === 'month') return '#/calendar' + OA.query({ m: monthKey(shiftMonth(anchor, n)) });
      var t = OA.addDays(anchor, n * (mode === 'week' ? 7 : 1));
      return mode === 'week' ? '#/calendar' + OA.query({ w: t }) : '#/calendar/' + t;
    }
    var label = mode === 'week' ? OA.fmtShort(anchor) + ' to ' + OA.fmtShort(OA.addDays(anchor, 6)) : mode === 'month' ? monthLabel(anchor) : OA.fmtLong(anchor);
    var todayLink = mode === 'week' ? '#/calendar' : mode === 'month' ? '#/calendar' + OA.query({ m: monthKey(OA.todayISO()) }) : '#/calendar/' + OA.todayISO();
    return h('div', {},
      h('div', { class: 'toolbar cal-tools' },
        h('div', { class: 'row tight' }, ui.link('Back', link(-1), 'btn small'), h('strong', { class: 'cal-label', text: label }), ui.link('Forward', link(1), 'btn small'), ui.link('Today', todayLink, 'btn small quiet')),
        h('div', { class: 'seg', role: 'group', 'aria-label': 'View' }, ui.link('Week', '#/calendar' + OA.query({ w: monday(anchor) }), 'seg-b' + (mode === 'week' ? ' on' : '')), ui.link('Month', '#/calendar' + OA.query({ m: monthKey(anchor) }), 'seg-b' + (mode === 'month' ? ' on' : '')), ui.link('Day', '#/calendar/' + (mode === 'day' ? anchor : (OA.diffDays(OA.todayISO(), anchor) >= 0 && OA.diffDays(OA.todayISO(), anchor) < 7 ? OA.todayISO() : anchor)), 'seg-b' + (mode === 'day' ? ' on' : '')))),
      OA.shopFilterControl(OA.rerender));
  }

  function jobCard(a, compact) {
    var flags = OA.jobFlags(a);
    return h('button', { type: 'button', class: 'cal-appt st-' + a.status + (a.type === 'diagnostic' ? ' consult' : ''), on: { click: function () { OA.jobDialog(a).then(function (r) { if (r) OA.rerender(); }); } }, 'aria-label': a.client + ', ' + OA.assigneeName(a) + ', drop-off ' + OA.fmtTime(a.start) + ', ' + OA.JOB_STATUS[a.status] },
      h('span', { class: 'ca-time', text: OA.fmtTime(a.start) }),
      h('span', { class: 'ca-name', text: a.client }),
      h('span', { class: 'ca-stage', text: OA.JOB_STATUS[a.status] }),
      h('span', { class: 'ca-meta', text: OA.assigneeName(a) + ' · ' + OA.shopName(a.location) + (a.type === 'diagnostic' ? ' · Diagnostics' : '') }),
      compact ? null : (OA.vehicleText(a.vehicle) ? h('span', { class: 'ca-piece', text: OA.vehicleText(a.vehicle) }) : null),
      compact ? null : (a.piece ? h('span', { class: 'ca-piece', text: a.piece }) : null),
      !compact && flags.length ? h('span', { class: 'chips' }, flags.slice(0, 2).map(function (f) { return ui.chip(f[1], f[0]); })) : null);
  }

  function gcalNote() {
    var st = OA.gcal.status();
    var txt = 'Google Calendar: ' + st.text.toLowerCase() + '. ' + (st.connected ? 'Scheduled jobs are placed on the shop calendar.' : st.reason);
    return h('p', { class: 'note gcal-chip', text: txt });
  }

  function weekView(start) {
    var root = h('div', { class: 'page wide' });
    root.appendChild(ui.pageHead('Calendar', null, [ui.btn('Schedule a job', function () { OA.jobDialog(null, { date: OA.todayISO() }).then(function (r) { if (r) OA.rerender(); }); }, 'primary')]));
    root.appendChild(toolbar('week', start)); root.appendChild(gcalNote());
    var grid = h('div', { class: 'weekgrid' }), today = OA.todayISO(), any = 0;
    for (var i = 0; i < 7; i++) {
      (function (day) {
        var open = OA.isOpenDay(day), hr = OA.hoursFor(day);
        var list = dayJobs(day);
        any += list.length;
        var col = h('section', { class: 'weekday' + (day === today ? ' today' : '') + (!open && !list.length ? ' closed' : ''), 'aria-label': OA.fmtLong(day) },
          h('header', {}, h('a', { href: '#/calendar/' + day, class: 'wd-link' }, h('b', { text: OA.DAYS[OA.dow(day)].slice(0, 3) }), h('span', { text: String(OA.parse(day).getDate()) })), h('small', { text: open ? OA.fmtRange(hr.open, hr.close).replace(/:00/g, '') : 'Closed' })));
        list.forEach(function (a) { col.appendChild(jobCard(a, false)); });
        if (open && !list.length) col.appendChild(h('p', { class: 'cal-none', text: 'No jobs scheduled' }));
        if (open || list.length) col.appendChild(h('button', { type: 'button', class: 'cal-add', 'aria-label': 'Schedule a job on ' + OA.fmtLong(day), text: '+ Add', on: { click: function () { OA.jobDialog(null, { date: day }).then(function (r) { if (r) OA.rerender(); }); } } }));
        grid.appendChild(col);
      })(OA.addDays(start, i));
    }
    root.appendChild(grid);
    if (!any) root.appendChild(h('p', { class: 'note', text: 'No jobs scheduled this week. Requests that reach the Scheduled stage land here.' }));
    return root;
  }

  function dayView(day) {
    var root = h('div', { class: 'page' }), open = OA.isOpenDay(day), hr = OA.hoursFor(day);
    var list = dayJobs(day);
    root.appendChild(ui.pageHead('Calendar', null, [ui.btn('Schedule a job', function () { OA.jobDialog(null, { date: day }).then(function (r) { if (r) OA.rerender(); }); }, 'primary')]));
    root.appendChild(toolbar('day', day)); root.appendChild(gcalNote());
    if (!open) root.appendChild(h('p', { class: 'note', text: 'The shop is closed on ' + OA.dayName(day) + 's by its usual hours.' + (list.length ? ' Jobs below were scheduled anyway.' : '') }));
    else if (hr) root.appendChild(h('p', { class: 'sub', text: 'Open ' + OA.fmtRange(hr.open, hr.close) }));
    var wrap = h('div', { class: 'board' });
    if (!list.length) wrap.appendChild(h('p', { class: 'lane-empty', text: 'No jobs scheduled.' }));
    else { var lane = h('section', { class: 'lane', 'aria-label': 'Scheduled jobs' }); list.forEach(function (a) { lane.appendChild(OA.jobRow(a, OA.rerender)); }); wrap.appendChild(lane); }
    root.appendChild(wrap);
    return root;
  }

  /* One job as a compact line inside a month cell: drop-off time and
     customer, carrying the same stage colors as the week cards. A tap
     opens the job itself, like a week card does. */
  function monthEntry(a) {
    return h('button', { type: 'button', class: 'cal-appt st-' + a.status + (a.type === 'diagnostic' ? ' consult' : '') + ' mentry', 'aria-label': a.client + ', ' + OA.assigneeName(a) + ', drop-off ' + OA.fmtTime(a.start) + ', ' + OA.JOB_STATUS[a.status], on: { click: function (e) { e.stopPropagation(); OA.jobDialog(a).then(function (r) { if (r) OA.rerender(); }); } } },
      h('span', { class: 'ca-time', text: OA.fmtTime(a.start) }),
      h('span', { class: 'ca-name', text: a.client }));
  }

  /* The narrow-screen stand-in for the entry lines: one dot per job,
     colored by its stage the same way. Shown and hidden by the
     stylesheet; the entries stay in the page for wider screens. */
  function monthDots(list) {
    var dots = h('span', { class: 'mdots', 'aria-hidden': 'true' });
    list.slice(0, 6).forEach(function (a) { dots.appendChild(h('i', { class: 'mdot st-' + a.status })); });
    if (list.length > 6) dots.appendChild(h('span', { class: 'mdot-more', text: '+' + (list.length - 6) }));
    return dots;
  }

  function monthCell(day, shownMonth, today) {
    var list = dayJobs(day);
    var cell = h('div', { class: 'mday' + (day === today ? ' today' : '') + (OA.parse(day).getMonth() !== shownMonth ? ' out' : ''), 'aria-label': OA.fmtLong(day) + (list.length ? ', ' + list.length + (list.length === 1 ? ' job' : ' jobs') : ''), on: { click: function (e) { if (e.target.closest('a,button')) return; OA.go('calendar/' + day); } } },
      h('a', { href: '#/calendar/' + day, class: 'md-link', 'aria-label': OA.fmtLong(day) }, h('span', { class: 'md-num', text: String(OA.parse(day).getDate()) })));
    if (list.length) {
      var entries = h('div', { class: 'mentries' });
      list.slice(0, 3).forEach(function (a) { entries.appendChild(monthEntry(a)); });
      if (list.length > 3) entries.appendChild(h('a', { href: '#/calendar/' + day, class: 'mmore', text: '+' + (list.length - 3) + ' more' }));
      cell.appendChild(entries);
      cell.appendChild(monthDots(list));
    }
    return { cell: cell, count: list.length };
  }

  function monthView(first) {
    var root = h('div', { class: 'page wide' });
    var today = OA.todayISO(), shownMonth = OA.parse(first).getMonth();
    root.appendChild(ui.pageHead('Calendar', null, [ui.btn('Schedule a job', function () { OA.jobDialog(null, { date: monthKey(first) === monthKey(today) ? today : first }).then(function (r) { if (r) OA.rerender(); }); }, 'primary')]));
    root.appendChild(toolbar('month', first)); root.appendChild(gcalNote());
    var head = h('div', { class: 'mhead', 'aria-hidden': 'true' });
    [1, 2, 3, 4, 5, 6, 0].forEach(function (d) { head.appendChild(h('span', { text: OA.DAYS[d].slice(0, 3) })); });
    root.appendChild(head);
    var grid = h('div', { class: 'monthgrid' });
    var lastDay = OA.addDays(shiftMonth(first, 1), -1);
    var end = OA.addDays(lastDay, (7 - OA.dow(lastDay)) % 7), any = 0;
    for (var day = monday(first); OA.diffDays(day, end) <= 0; day = OA.addDays(day, 1)) {
      var built = monthCell(day, shownMonth, today);
      any += built.count;
      grid.appendChild(built.cell);
    }
    root.appendChild(grid);
    if (!any) root.appendChild(h('p', { class: 'note', text: 'No jobs scheduled this month. Requests that reach the Scheduled stage land here.' }));
    return root;
  }

  OA.views.calendar = {
    title: function (p) { return p[0] ? OA.fmtLong(p[0]) : 'Calendar'; },
    render: function (parts, q) {
      if (parts[0]) {
        if (!OA.validISO(parts[0])) return ui.empty('That date is not valid', 'Dates in the address look like 2026-11-24.', ui.link('Open the calendar', '#/calendar', 'btn primary'));
        return dayView(parts[0]);
      }
      if (validMonthKey(q.m)) return monthView(q.m + '-01');
      return weekView(OA.validISO(q.w) ? monday(q.w) : monday(OA.todayISO()));
    }
  };
})();
