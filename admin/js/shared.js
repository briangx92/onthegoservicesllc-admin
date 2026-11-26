/* Pieces more than one screen uses: the schedule-a-job dialog, a job row,
   quick status buttons, message hand-offs. */
(function () {
  'use strict';
  var OA = window.OA, h = OA.h, S = OA.store, ui = OA.ui, act = OA.act;

  function chairOptions() { var c = OA.chairs(); if (OA.role.kind === 'artist') c = c.filter(function (x) { return x.slug === OA.role.slug; }); return c.map(function (x) { return [x.slug, x.name]; }); }

  /* One dialog for scheduling a job and for changing one. The shop picks
     the date and time itself and assigns the job to whoever it chooses
     (or leaves it unassigned). There is no list of times to pick from
     and nothing is checked against anyone else's day. Resolves with
     the saved job or null. */
  OA.jobDialog = function (existing, defaults) {
    defaults = defaults || {};
    var a = existing || {};
    var av = a.vehicle || defaults.vehicle || {};
    var d = {
      client: a.client || defaults.client || '', phone: '', type: a.type || defaults.type || 'service',
      artist: a.artist !== undefined && a.artist !== null ? a.artist : (defaults.artist || ''),
      date: a.date || defaults.date || OA.todayISO(),
      start: a.start || defaults.start || '09:00', piece: a.piece || defaults.piece || '',
      location: a.location || defaults.location || 'harrisburg', waiting: !!a.waiting,
      vyear: av.year || '', vmake: av.make || '', vmodel: av.model || '',
      price: a.price || defaults.price || '', note: a.note || ''
    };
    var artistOpts = [['', 'Unassigned']].concat(chairOptions());
    if (a.artist && !artistOpts.some(function (o) { return o[0] === a.artist; })) { artistOpts = [['', 'Unassigned (' + OA.chairName(a.artist) + ' is no longer here)']].concat(chairOptions()); d.artist = ''; }
    var cl = a.clientId ? OA.client(a.clientId) : null; if (cl) d.phone = cl.phone; else if (defaults.phone) d.phone = defaults.phone;
    var dl = h('datalist', { id: 'client-names' }); S.state.clients.forEach(function (c) { dl.appendChild(h('option', { value: c.name })); });
    var shopOpts = (S.state.site.shops || []).map(function (s) { return [s.id, s.name]; });
    var waitBox = h('input', { type: 'checkbox' }); if (d.waiting) waitBox.checked = true;
    var f = {
      client: ui.input(d.client, { list: 'client-names', required: true, autofocus: true }),
      phone: OA.phoneInput(d.phone),
      type: ui.select(Object.keys(OA.JOB_TYPES).map(function (k) { return [k, OA.JOB_TYPES[k]]; }), d.type),
      artist: ui.select(artistOpts, d.artist),
      location: ui.select(shopOpts, d.location),
      date: ui.input(d.date, { type: 'date' }), start: ui.input(d.start, { type: 'time', step: 900 }),
      waiting: waitBox,
      vyear: ui.input(d.vyear, { placeholder: 'Year', inputmode: 'numeric' }), vmake: ui.input(d.vmake, { placeholder: 'Make' }), vmodel: ui.input(d.vmodel, { placeholder: 'Model' }),
      piece: ui.input(d.piece, { placeholder: 'What the vehicle needs' }),
      price: ui.input(d.price, { placeholder: 'e.g. $140' }), note: ui.area(d.note, { rows: 2 })
    };
    /* The shop's hours for the chosen day, as plain information. They
       never block the job: the shop can schedule outside them. */
    var hoursNote = h('p', { class: 'note span2' });
    function paintHours() {
      var v = f.date.value;
      if (!OA.validISO(v)) { hoursNote.textContent = ''; return; }
      if (!OA.isOpenDay(v)) { hoursNote.textContent = 'The shop is closed on ' + OA.dayName(v) + 's by its usual hours. The job can still be scheduled for then if the shop wants it.'; return; }
      var hr = OA.hoursFor(v);
      hoursNote.textContent = 'Shop hours that day: ' + OA.fmtRange(hr.open, hr.close) + '.';
    }
    f.date.addEventListener('change', paintHours);
    f.client.addEventListener('change', function () { var c = OA.findClient(f.client.value, ''); if (c && !f.phone.value) f.phone.value = c.phone; });
    var vehRow = h('div', { class: 'form-grid span2' }, ui.field('Year', f.vyear), ui.field('Make', f.vmake), ui.field('Model', f.vmodel));
    var waitRow = h('label', { class: 'check' }, f.waiting, h('span', { text: 'Customer waiting' }));
    var body = h('div', { class: 'form-grid' }, dl,
      ui.field('Customer', f.client, null, 'span2'), ui.field('Phone', f.phone, a.clientId ? null : 'Needed to text them from the portal.'),
      ui.field('What kind', f.type), ui.field('Assigned to', f.artist), ui.field('Shop', f.location),
      ui.field('Date', f.date), ui.field('Drop-off time', f.start), ui.field('Customer waiting', waitRow, 'The customer is waiting at the shop, so this job is urgent.'), hoursNote,
      ui.field('Vehicle', vehRow, null, 'span2'),
      ui.field('Work needed', f.piece, null, 'span2'), ui.field('Quote', f.price), ui.field('Note', f.note, null, 'span2'));
    paintHours();
    if (existing && existing.sync && existing.sync.state === 'failed') {
      body.appendChild(h('div', { class: 'form-live' }, h('div', { class: 'hint bad', text: 'This job is not on Google Calendar: ' + (existing.sync.error || 'the last push failed') + '. Tell the team, or retry.' }),
        ui.btn('Retry Google Calendar', function () { OA.gcal.push(existing).then(function () { ui.toast('Sent to Google Calendar'); }, function (e) { ui.fail(e.message); }); }, 'small')));
    }
    if (existing && existing.id) {
      var liveJob = OA.appt(existing.id);
      if (liveJob && liveJob.status === 'done' && !liveJob.reviewAsked) {
        body.appendChild(h('div', { class: 'span2' }, h('h3', { text: 'Review' }), h('p', { class: 'note', text: 'Ask ' + liveJob.client + ' for a Google review while the work is fresh.' }), ui.btn('Text: ask for a review', function () { OA.sendReviewAsk(liveJob); }, 'small')));
      }
    }
    var actions = [{ label: 'Cancel', kind: 'quiet', value: null }];
    if (existing && existing.status !== 'cancelled') {
      actions.push({ label: 'Cancel job', kind: 'danger-quiet', run: function () {
        return ui.confirm('Cancel this job?', existing.client + ', ' + OA.fmtLong(existing.date) + ' at ' + OA.fmtTime(existing.start) + '. It stays on the customer’s history as cancelled. Let them know separately.', 'Cancel job', true).then(function (ok) {
          if (!ok) return false; act.setJobStatus(existing, 'cancelled'); ui.toast('Job cancelled'); return 'cancelled';
        });
      } });
    }
    actions.push({ label: existing ? 'Save changes' : 'Schedule job', kind: 'primary', run: function () {
      var res = act.saveJob(read(), existing && existing.id);
      if (!res.ok) return { error: res.errors };
      ui.toast(existing ? 'Job saved' : 'Job scheduled'); return res.appt;
    } });
    function read() { return { client: f.client.value, phone: f.phone.value, type: f.type.value, artist: f.artist.value, location: f.location.value, date: f.date.value, start: f.start.value, waiting: f.waiting.checked, piece: f.piece.value, vehicle: { year: f.vyear.value.trim(), make: f.vmake.value.trim(), model: f.vmodel.value.trim() }, price: f.price.value, note: f.note.value, requestId: a.requestId || defaults.requestId || '' }; }
    return ui.dialog({ title: existing ? 'Job' : 'Schedule a job', body: body, actions: actions, wide: true });
  };

  OA.newRequestDialog = function () {
    var chairs = [['', 'No preference']].concat(OA.chairs().map(function (c) { return [c.slug, c.name]; }));
    var cats = (window.OA_SEED_SITE && window.OA_SEED_SITE.requestCategories) || [];
    var catBox = h('div', { class: 'daychips', role: 'group', 'aria-label': 'What does it need?' });
    cats.forEach(function (name) {
      var cb = h('input', { type: 'checkbox', value: name });
      catBox.appendChild(h('label', { class: 'daychip' }, cb, h('span', { text: name })));
    });
    var f = {
      name: ui.input('', { required: true, autofocus: true }), phone: OA.phoneInput(''),
      shop: ui.select((S.state.site.shops || []).map(function (s) { return [s.id, s.name]; }), 'harrisburg'),
      artist: ui.select(chairs, ''),
      vyear: ui.input('', { placeholder: 'Year', inputmode: 'numeric' }), vmake: ui.input('', { placeholder: 'Make' }), vmodel: ui.input('', { placeholder: 'Model' }),
      idea: ui.area('', { rows: 3 })
    };
    var timing = OA.timingField({ pref: { mode: 'flex' } });
    var vehRow = h('div', { class: 'form-grid' }, ui.field('Year', f.vyear), ui.field('Make', f.vmake), ui.field('Model', f.vmodel));
    return ui.dialog({
      title: 'Add a request', lead: 'For someone who called, texted or walked in. Requests from the website form arrive on their own once the portal is connected.',
      body: h('div', { class: 'form-grid' }, ui.field('Name', f.name), ui.field('Phone', f.phone, 'Ten digits, so you can text them from here.'), ui.field('Which shop?', f.shop), ui.field('Team member', f.artist), ui.field('What does it need?', catBox, null, 'span2'), ui.field('Vehicle', vehRow, null, 'span2'), ui.field('Describe it', f.idea, null, 'span2'), ui.field('Best days or times', timing.el, null, 'span2')),
      wide: true,
      actions: [{ label: 'Cancel', kind: 'quiet', value: null }, { label: 'Add request', kind: 'primary', run: function () {
        var errs = [];
        if (!f.name.value.trim()) errs.push('Add a name.');
        if (f.phone.value && !OA.phoneOk(f.phone.value)) errs.push(OA.PHONE_MSG);
        timing.validate().forEach(function (m) { errs.push(m); });
        if (errs.length) return { error: errs };
        var pref = timing.get();
        var picked = [].slice.call(catBox.querySelectorAll('input:checked')).map(function (i) { return i.value; });
        var r = act.addRequest({ name: f.name.value, phone: f.phone.value, shop: f.shop.value, services: picked, artist: f.artist.value, vehicle: { year: f.vyear.value.trim(), make: f.vmake.value.trim(), model: f.vmodel.value.trim() }, idea: f.idea.value, when: OA.prefText(pref), pref: pref });
        ui.toast('Request added'); return r;
      } }]
    });
  };

  /* Stage controls for a job, with Undo. A job moves through the
     stages in OA.JOB_STAGES: the big button takes it one stage
     forward, the list beside it jumps to any stage (work does not
     always move in a straight line), and No-show stays as a side exit
     while a job is still only scheduled. Every target is thumb-sized:
     these get tapped with the car already in the bay. */
  OA.jobStatusButtons = function (a, after) {
    var wrap = h('div', { class: 'jobstage' });
    function changed(status, prev) {
      ui.toast(a.client + ': ' + OA.JOB_STATUS[status].toLowerCase(), { action: { label: 'Undo', run: function () { act.setJobStatus(a, prev); after && after(); } } });
      after && after();
    }
    function move(status) { var prev = a.status; if (prev === status) return; act.setJobStatus(a, status); changed(status, prev); }
    if (OA.JOB_STAGES.indexOf(a.status) >= 0) {
      var idx = OA.JOB_STAGES.indexOf(a.status);
      var sel = ui.select(OA.JOB_STAGES.map(function (s) { return [s, OA.JOB_STATUS[s]]; }), a.status, { 'aria-label': 'Stage for ' + a.client, class: 'stage-select' });
      sel.addEventListener('change', function () { move(sel.value); });
      wrap.appendChild(sel);
      if (idx < OA.JOB_STAGES.length - 1) {
        var next = OA.JOB_STAGES[idx + 1];
        wrap.appendChild(ui.btn('Next: ' + OA.JOB_STATUS[next], function () { move(next); }, 'stage-next primary'));
      }
      if (a.status === 'scheduled') wrap.appendChild(ui.btn('No-show', function () { move('noshow'); }, 'stage-btn danger-quiet'));
    } else if (a.status === 'noshow' || a.status === 'cancelled') {
      wrap.appendChild(ui.btn('Back to Scheduled', function () { move('scheduled'); }, 'stage-btn'));
    }
    return wrap;
  };

  /* The shop filter (All shops, Harrisburg, Middletown) shared by
     Today and Calendar. The choice is kept in the portal's state. */
  OA.shopFilterControl = function (rerender) {
    var cur = OA.shopFilter();
    var opts = [['all', 'All shops']].concat((S.state.site.shops || []).map(function (s) { return [s.id, s.name]; }));
    var seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Filter by shop' });
    opts.forEach(function (o) {
      seg.appendChild(h('button', { type: 'button', class: 'seg-b' + (cur === o[0] ? ' on' : ''), text: o[1], on: { click: function () { if (OA.shopFilter() !== o[0]) { OA.setShopFilter(o[0]); if (rerender) rerender(); } } } }));
    });
    return h('div', { class: 'row tight shopfilter' }, h('span', { class: 'sub', text: 'Shop' }), seg);
  };

  OA.sendReminder = function (a, after) {
    var c = OA.client(a.clientId);
    return ui.message({ key: 'reminder', ctx: { name: a.client, artist: a.artist, date: a.date, start: a.start, location: a.location }, phone: c && c.phone, onOpened: function () { a.remindedAt = Date.now(); S.commit(); after && after(); } });
  };
  OA.sendFollowUp = function (a, after) {
    var c = OA.client(a.clientId);
    return ui.message({ key: 'aftercare', ctx: { name: a.client, artist: a.artist }, phone: c && c.phone, onOpened: function () { act.followUpSent(a); after && after(); } });
  };

  OA.sendReviewAsk = function (a, after) {
    var c = OA.client(a.clientId);
    return ui.message({ key: 'review', ctx: { name: a.client, artist: a.artist }, phone: c && c.phone, onOpened: function () { act.reviewAsked(a); after && after(); } });
  };

  /* The job's stage as a clear label, shown on every row and card. */
  OA.jobStageChip = function (a) {
    var kinds = { scheduled: 'draft', arrived: 'ok', diagnosing: 'warn', approval: 'warn', parts: 'warn', inprogress: 'draft', ready: 'ok', done: 'ok', noshow: 'bad', cancelled: 'quiet' };
    return ui.chip(OA.JOB_STATUS[a.status], 'stage ' + (kinds[a.status] || ''));
  };

  /* Extra flags on a job, on top of its stage label: a sync problem,
     or a customer waiting at the shop. */
  OA.jobFlags = function (a) {
    var flags = [];
    if (a.status === 'cancelled') return [['quiet', 'Cancelled']];
    if (a.sync && a.sync.state === 'failed') flags.push(['bad', 'Not on Google Calendar']);
    if (a.waiting && a.status !== 'done') flags.push(['warn', 'Customer waiting']);
    return flags;
  };

  /* One scheduled job as a row: drop-off time, customer, what it is,
     its stage, and the tags that say where it happens, in what
     vehicle, and who it is assigned to. Used by Today and by the
     Calendar day view, so a job looks the same wherever it shows. */
  OA.jobRow = function (a, rerender) {
    var flags = OA.jobFlags(a);
    return h('article', { class: 'appt st-' + a.status },
      h('div', { class: 'appt-time' }, h('b', { text: OA.fmtTime(a.start) })),
      h('div', { class: 'appt-main' },
        h('div', { class: 'appt-title' }, h('a', { href: '#/clients/' + a.clientId, text: a.client }), h('span', { class: 'type', text: OA.JOB_TYPES[a.type] }), OA.jobStageChip(a)),
        h('div', { class: 'appt-piece' }, h('span', { class: 'type', text: OA.shopName(a.location) }), OA.vehicleText(a.vehicle) ? h('span', { class: 'type', text: OA.vehicleText(a.vehicle) }) : null, h('span', { class: 'type', text: OA.assigneeName(a) })),
        a.piece ? h('div', { class: 'appt-piece', text: a.piece }) : null,
        flags.length ? h('div', { class: 'chips' }, flags.map(function (f) { return ui.chip(f[1], f[0]); })) : null,
        h('div', { class: 'row tight wrap' }, OA.jobStatusButtons(a, rerender), ui.btn('Edit', function () { OA.jobDialog(a).then(function (r) { if (r) rerender(); }); }, 'small quiet'))));
  };
})();
