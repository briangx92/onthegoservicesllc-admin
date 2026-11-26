/* Calendar: a week to see the shape of things, a day to see its jobs.
   Jobs are the shop's scheduled work. A job card says when it is, whose
   it is, and who it is assigned to; nobody's day is a column here. */
(function () {
  'use strict';
  var OA = window.OA, h = OA.h, S = OA.store, ui = OA.ui;

  function monday(iso) { var d = OA.dow(iso); return OA.addDays(iso, d === 0 ? -6 : 1 - d); }

  function dayJobs(day) {
    return OA.scopeAppts(S.state.appts).filter(function (a) { return a.date === day && a.status !== 'cancelled' && OA.jobAtShop(a); })
      .sort(function (a, b) { return OA.mins(a.start) - OA.mins(b.start); });
  }

  function toolbar(mode, anchor) {
    var step = mode === 'week' ? 7 : 1;
    function link(n) { var t = OA.addDays(anchor, n * step); return mode === 'week' ? '#/calendar' + OA.query({ w: t }) : '#/calendar/' + t; }
    var label = mode === 'week' ? OA.fmtShort(anchor) + ' to ' + OA.fmtShort(OA.addDays(anchor, 6)) : OA.fmtLong(anchor);
    return h('div', {},
      h('div', { class: 'toolbar cal-tools' },
        h('div', { class: 'row tight' }, ui.link('Back', link(-1), 'btn small'), h('strong', { class: 'cal-label', text: label }), ui.link('Forward', link(1), 'btn small'), ui.link('Today', mode === 'week' ? '#/calendar' : '#/calendar/' + OA.todayISO(), 'btn small quiet')),
        h('div', { class: 'seg', role: 'group', 'aria-label': 'View' }, ui.link('Week', '#/calendar' + OA.query({ w: monday(anchor) }), 'seg-b' + (mode === 'week' ? ' on' : '')), ui.link('Day', '#/calendar/' + (mode === 'day' ? anchor : (OA.diffDays(OA.todayISO(), anchor) >= 0 && OA.diffDays(OA.todayISO(), anchor) < 7 ? OA.todayISO() : anchor)), 'seg-b' + (mode === 'day' ? ' on' : '')))),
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

  OA.views.calendar = {
    title: function (p) { return p[0] ? OA.fmtLong(p[0]) : 'Calendar'; },
    render: function (parts, q) {
      if (parts[0]) {
        if (!OA.validISO(parts[0])) return ui.empty('That date is not valid', 'Dates in the address look like 2026-11-24.', ui.link('Open the calendar', '#/calendar', 'btn primary'));
        return dayView(parts[0]);
      }
      return weekView(OA.validISO(q.w) ? monday(q.w) : monday(OA.todayISO()));
    }
  };
})();
