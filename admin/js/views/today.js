/* Today: what needs you, then the day's scheduled jobs in time order. */
(function () {
  'use strict';
  var OA = window.OA, h = OA.h, S = OA.store, ui = OA.ui;

  function queue() {
    var s = S.state, items = [], now = Date.now(), H = 3600000, today = OA.todayISO();
    OA.scopeReqs(s.requests).filter(function (r) { return r.status === 'New'; }).sort(function (a, b) { return a.created - b.created; }).forEach(function (r) {
      var late = now - r.created > 24 * H;
      var about = (r.services && r.services.length) ? r.services.join(', ').toLowerCase() : (r.idea ? 'a service' : 'a visit');
      items.push({ pri: late ? 0 : 1, kind: late ? 'bad' : 'new', text: r.name + ' asked about ' + about + (OA.vehicleText(r.vehicle) ? ' (' + OA.vehicleText(r.vehicle) + ')' : ''), meta: 'Waiting ' + OA.ago(r.created).replace(' ago', '') + (late ? '. Over a day without a reply.' : ''), cta: 'Reply', href: '#/requests/' + r.id });
    });
    OA.scopeReqs(s.requests).filter(function (r) { return r.status === 'Quoted' && r.askedAt && now - r.askedAt > 48 * H; }).forEach(function (r) {
      items.push({ pri: 2, kind: 'warn', text: r.name + ' has not answered the quote', meta: 'Quoted ' + OA.ago(r.askedAt) + (r.quote ? ', quote ' + r.quote : ''), cta: 'Open', href: '#/requests/' + r.id });
    });
    var nd = OA.addDays(today, 1);
    OA.scopeAppts(s.appts).filter(function (a) { return a.date === nd && a.status === 'scheduled' && !a.remindedAt; }).forEach(function (a) {
      items.push({ pri: 3, kind: 'rem', text: 'Remind ' + a.client + ' about ' + OA.fmtDow(a.date) + ' at ' + OA.fmtTime(a.start), meta: OA.assigneeName(a) + (a.piece ? ', ' + a.piece : ''), cta: 'Write reminder', run: function (done) { OA.sendReminder(a, done); } });
    });
    OA.scopeAppts(OA.followUpsDue()).forEach(function (a) {
      items.push({ pri: 4, kind: 'care', text: 'Check in with ' + a.client + ' after the ' + (a.piece || 'work').toLowerCase(), meta: 'Done ' + OA.diffDays(today, a.date) + ' days ago.', cta: 'Write check-in', run: function (done) { OA.sendFollowUp(a, done); } });
    });
    OA.scopeAppts(OA.reviewAsksDue()).forEach(function (a) {
      items.push({ pri: 4, kind: 'care', text: 'Ask ' + a.client + ' for a Google review', meta: 'Job finished ' + OA.fmtDow(a.date) + '. A review helps the shop get found.', cta: 'Write review ask', run: function (done) { OA.sendReviewAsk(a, done); } });
    });
    OA.scopeAppts(OA.gcal.needsAttention()).forEach(function (a) {
      items.push({ pri: 2, kind: 'warn', text: a.client + '\u2019s job is not on Google Calendar', meta: OA.fmtDow(a.date) + ' at ' + OA.fmtTime(a.start) + ', ' + OA.assigneeName(a) + '. ' + ((a.sync && a.sync.error) || 'The last push failed.'), cta: 'Open', run: function (done) { OA.jobDialog(a).then(function () { done(); }); } });
    });
    if (OA.role.kind !== 'artist') OA.orphanJobs().forEach(function (a) {
      items.push({ pri: 0, kind: 'bad', text: a.client + '\u2019s job needs a new team member', meta: OA.fmtDow(a.date) + ' at ' + OA.fmtTime(a.start) + '. ' + OA.chairName(a.artist) + ' is no longer here.', cta: 'Reassign', run: function (rer) { OA.jobDialog(a).then(function (r) { if (r) rer(); }); } });
    });
    return items.sort(function (a, b) { return a.pri - b.pri; });
  }

  /* The day's jobs as one list, earliest first. Who a job is assigned to
     is a tag on the row, never a column of its own. */
  function board(day, rerender) {
    var list = OA.scopeAppts(S.state.appts).filter(function (a) { return a.date === day && a.status !== 'cancelled' && OA.jobAtShop(a); })
      .sort(function (a, b) { return OA.mins(a.start) - OA.mins(b.start); });
    var wrap = h('div', { class: 'board' });
    if (!list.length) { wrap.appendChild(h('p', { class: 'lane-empty', text: 'No jobs scheduled.' })); return wrap; }
    var lane = h('section', { class: 'lane', 'aria-label': 'Scheduled jobs' });
    list.forEach(function (a) { lane.appendChild(OA.jobRow(a, rerender)); });
    wrap.appendChild(lane);
    return wrap;
  }

  /* Cars that are physically at the shop stay on Today until the job
     is Done, whatever day they were scheduled for. A car checked in
     yesterday and waiting on parts is still here tomorrow; it only
     leaves this list when it leaves the shop. */
  function inShopNow(rerender) {
    var list = OA.scopeAppts(S.state.appts).filter(function (a) { return OA.JOB_IN_SHOP.indexOf(a.status) >= 0 && OA.jobAtShop(a); })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : OA.mins(a.start) - OA.mins(b.start); });
    if (!list.length) return null;
    var lane = h('section', { class: 'lane inshop', 'aria-label': 'In the shop now' });
    list.forEach(function (a) { lane.appendChild(OA.jobRow(a, rerender)); });
    return ui.section('In the shop now (' + list.length + ')', lane);
  }

  OA.views.today = {
    title: function () { return 'Today'; },
    render: function (parts, q) {
      var today = OA.todayISO(), day = OA.validISO(q.d) ? q.d : today;
      var shown = day !== today, notOpen = !OA.isOpenDay(day);
      var hr = OA.hoursFor(day);
      var prev = OA.addDays(day, -1), next = OA.addDays(day, 1);
      var m = OA.metrics(), items = queue(), rer = OA.rerender;
      var root = h('div', { class: 'page' });
      var greet = OA.role.kind === 'artist' ? 'Hi ' + OA.chairName(OA.role.slug) : 'Good ' + (new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening');
      root.appendChild(ui.pageHead(greet, OA.fmtLong(today) + (OA.isOpenDay(today) ? '. Open ' + OA.fmtRange(OA.hoursFor(today).open, OA.hoursFor(today).close) + '.' : '. The shop is closed today.'), [
        ui.btn('Add request', function () { OA.newRequestDialog().then(function (r) { if (r) OA.go('requests/' + r.id); }); }, ''),
        ui.btn('Schedule a job', function () { OA.jobDialog(null, { date: day }).then(function (r) { if (r) rer(); }); }, 'primary')
      ]));

      /* needs you */
      var needs = h('div', { class: 'needs' });
      if (!items.length) needs.appendChild(ui.empty('Nothing is waiting on you', 'New requests, unanswered quotes, reminders and service check-ins show up here.'));
      items.slice(0, 8).forEach(function (it) {
        var go = it.href ? ui.link(it.cta, it.href, 'btn small') : ui.btn(it.cta, function () { it.run(rer); }, 'small');
        needs.appendChild(h('div', { class: 'need ' + it.kind }, h('div', { class: 'need-t' }, h('strong', { text: it.text }), h('span', { text: it.meta })), go));
      });
      if (items.length > 8) needs.appendChild(h('p', { class: 'sub', text: 'And ' + (items.length - 8) + ' more. Work through these first.' }));
      root.appendChild(ui.section('Needs you' + (items.length ? ' (' + items.length + ')' : ''), needs));

      /* shop filter, then the cars that are in the shop now */
      root.appendChild(OA.shopFilterControl(rer));
      var inShop = inShopNow(rer);
      if (inShop) root.appendChild(inShop);

      /* day board */
      var head = h('div', { class: 'daynav' },
        ui.link('Earlier', '#/today' + OA.query({ d: prev }), 'btn small quiet'),
        h('h2', { text: shown ? OA.fmtLong(day) : 'Today’s scheduled jobs' }),
        ui.link('Later', '#/today' + OA.query({ d: next }), 'btn small quiet'),
        shown ? ui.link('Back to today', '#/today', 'btn small quiet') : null);
      var sec = h('section', { class: 'sec' }, head);
      if (notOpen) sec.appendChild(h('p', { class: 'note', text: 'The shop is closed on ' + OA.dayName(day) + 's by its usual hours.' }));
      else if (hr) sec.appendChild(h('p', { class: 'sub', text: 'Open ' + OA.fmtRange(hr.open, hr.close) }));
      sec.appendChild(board(day, rer));
      root.appendChild(sec);

      /* numbers */
      var stats = h('dl', { class: 'stats' });
      function stat(label, val, note) { stats.appendChild(h('div', {}, h('dt', { text: label }), h('dd', { text: val }), note ? h('dd', { class: 'note', text: note }) : null)); }
      stat('Jobs this week', String(m.week), 'Next 7 days');
      stat('Requests, last 30 days', String(m.requests30));
      stat('Median first reply', m.medianReplyH == null ? 'No replies yet' : m.medianReplyH < 1 ? Math.max(1, Math.round(m.medianReplyH * 60)) + ' min' : Math.round(m.medianReplyH) + ' hr', 'From the request’s first move out of New');
      stat('Jobs done, last 30 days', String(m.done30));
      root.appendChild(ui.section('The numbers', [stats, h('p', { class: 'note', text: 'These come from what you mark in the portal. They are only as good as the statuses you keep up to date.' })]));
      return root;
    }
  };
})();
