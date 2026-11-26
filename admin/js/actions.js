/* Everything that changes shop data lives here, so each screen stays a thin view and a live backend has one seam to replace. */
(function () {
  'use strict';
  var OA = window.OA, S = OA.store, act = OA.act;
  OA.role = { kind: 'owner', slug: '' };
  function st() { return S.state; }

  /* ---------- lookups ---------- */
  OA.nick = function (a) { var m = (a.name.match(/["\u201c]([^"\u201d]+)["\u201d]/) || [])[1]; var n = m || OA.first(a.name); return n.charAt(0).toUpperCase() + n.slice(1); };
  /* The team, in the shape the schedule screens have always used:
     one entry per team member who can take appointments. */
  OA.chairs = function () {
    return st().site.artists.filter(function (a) { return !a.removedAt; }).map(function (a) { return { slug: a.slug, name: OA.nick(a), full: a.name }; });
  };
  OA.artist = function (slug) { return st().site.artists.filter(function (a) { return a.slug === slug; })[0] || null; };
  OA.chairName = function (slug) { if (!slug) return 'No preference'; var c = OA.chairs().filter(function (x) { return x.slug === slug; })[0]; if (c) return c.name; var a = OA.artist(slug); return a ? OA.nick(a) : slug; };
  OA.req = function (id) { return st().requests.filter(function (r) { return r.id === id; })[0] || null; };
  OA.appt = function (id) { return st().appts.filter(function (a) { return a.id === id; })[0] || null; };
  OA.client = function (id) { return st().clients.filter(function (c) { return c.id === id; })[0] || null; };

  /* ---------- who sees what ---------- */
  OA.scopeAppts = function (list) { return OA.role.kind === 'artist' ? list.filter(function (a) { return a.artist === OA.role.slug; }) : list; };
  OA.scopeReqs = function (list) { return OA.role.kind === 'artist' ? list.filter(function (r) { return r.artist === OA.role.slug || !r.artist; }) : list; };
  OA.scopeClients = function (list) {
    if (OA.role.kind !== 'artist') return list;
    var ids = {}; st().appts.forEach(function (a) { if (a.artist === OA.role.slug) ids[a.clientId] = 1; });
    st().requests.forEach(function (r) { if (r.artist === OA.role.slug && r.clientId) ids[r.clientId] = 1; });
    return list.filter(function (c) { return ids[c.id]; });
  };

  /* ---------- clients ---------- */
  OA.findClient = function (name, phone) {
    var d = OA.digits(phone), n = String(name || '').trim().toLowerCase();
    return st().clients.filter(function (c) { return (d.length >= 7 && OA.digits(c.phone) === d) || (!d && n && c.name.toLowerCase() === n); })[0] || null;
  };
  act.ensureClient = function (name, phone) {
    var c = OA.findClient(name, phone);
    if (c) { if (phone && !c.phone) c.phone = phone; return c; }
    c = { id: OA.uid('c'), name: String(name).trim(), phone: phone || '', email: '', notes: '', vehicle: '', created: Date.now() };
    st().clients.push(c); return c;
  };
  act.saveClient = function (c, patch) { Object.keys(patch).forEach(function (k) { c[k] = patch[k]; }); S.commit(); };

  /* ---------- requests ---------- */
  function log(r, text, extra) { var e = { t: Date.now(), text: text }; if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; }); r.log.unshift(e); }
  OA.logReq = log;
  act.addRequest = function (d) {
    var c = act.ensureClient(d.name, d.phone);
    var veh = d.vehicle || { year: '', make: '', model: '' };
    if (OA.vehicleText(veh) && !c.vehicle) c.vehicle = OA.vehicleText(veh);
    var r = { id: OA.uid('r'), name: d.name.trim(), clientId: c.id, phone: d.phone || '', email: '', artist: d.artist || '', kind: 'service', shop: d.shop || 'harrisburg', services: Array.isArray(d.services) ? d.services.slice() : [], vehicle: veh, size: '', place: '', idea: d.idea || '', when: d.when || '', pref: d.pref ? OA.cleanPref(d.pref) : null, note: '', status: 'New', created: Date.now(), log: [], quote: '', askedAt: null, closedReason: '', apptId: '', waitlist: !!d.waitlist, repliedAt: null };
    log(r, d.source || 'Added by hand (phone call or walk-in)');
    st().requests.unshift(r); S.commit(); return r;
  };
  /* Requests from the website form. Each carries the server's id, so pulling twice never makes a second copy. */
  act.importRemote = function (list, nextAfter) {
    var have = {}; st().requests.forEach(function (r) { if (r.remoteId) have[r.remoteId] = 1; });
    var artists = {}; st().site.artists.forEach(function (a) { artists[a.slug] = 1; });
    var n = 0;
    list.slice().sort(function (a, b) { return a.created_at - b.created_at; }).forEach(function (d) {
      if (!d || typeof d.id !== 'string' || have[d.id]) return;
      var c = act.ensureClient(String(d.name || 'Website visitor'), String(d.phone || ''));
      var picked = Array.isArray(d.services) && d.services.length ? ' Picked: ' + d.services.join(', ') + '.' : '';
      var veh = d.vehicle && typeof d.vehicle === 'object' ? { year: String(d.vehicle.year || ''), make: String(d.vehicle.make || ''), model: String(d.vehicle.model || '') } : { year: '', make: '', model: '' };
      if (OA.vehicleText(veh) && !c.vehicle) c.vehicle = OA.vehicleText(veh);
      var r = { id: OA.uid('r'), remoteId: d.id, name: String(d.name || '').trim() || 'Website visitor', clientId: c.id, phone: String(d.phone || ''), email: '', artist: artists[d.artist] ? d.artist : '',
        kind: 'service', shop: d.shop === 'middletown' ? 'middletown' : 'harrisburg', services: Array.isArray(d.services) ? d.services.map(String) : [], vehicle: veh, size: '', place: '', idea: String(d.idea || ''), when: String(d.when || ''), note: String(d.note || ''),
        status: 'New', created: Number(d.created_at) || Date.now(), log: [], quote: '', askedAt: null, closedReason: '', apptId: '', waitlist: false, repliedAt: null };
      log(r, 'Came in from the website (' + (d.source === 'guided' ? 'full request' : 'call-back request') + ').' + picked + (d.artist && !artists[d.artist] ? ' Asked for a team member who is not on the team: ' + d.artist + '.' : ''));
      st().requests.unshift(r); have[d.id] = 1; n++;
    });
    if (typeof nextAfter === 'number') { var a = OA.api.state(); if (nextAfter > (a.after || 0)) a.after = nextAfter; }
    S.commit(); return n;
  };
  act.setStatus = function (r, status, why) {
    if (r.status === status) return false;
    var from = r.status; r.status = status;
    if (status !== 'New' && !r.repliedAt) r.repliedAt = Date.now();
    log(r, 'Moved from ' + OA.STATUS_LABEL[from] + ' to ' + OA.STATUS_LABEL[status] + (why ? '. ' + why : ''), { kind: 'status', to: status });
    S.commit(); return true;
  };
  act.closeReq = function (r, reason) {
    if (r.status === 'Closed') return;
    r.closedReason = reason; r.waitlist = false;
    var was = r.status; r.closedFrom = was; r.status = 'Closed'; if (!r.repliedAt && reason !== 'No response') r.repliedAt = Date.now();
    log(r, 'Closed: ' + reason + ' (was ' + OA.STATUS_LABEL[was] + ')', { kind: 'status', to: 'Closed' }); S.commit();
  };
  act.reopen = function (r) { if (r.status !== 'Closed') return; var to = r.closedFrom && r.closedFrom !== 'Closed' && r.closedFrom !== 'New' ? r.closedFrom : (r.closedFrom === 'New' ? 'New' : 'Contacted'); r.status = to; r.closedReason = ''; r.closedFrom = ''; log(r, 'Reopened, back to ' + OA.STATUS_LABEL[to], { kind: 'status', to: to }); S.commit(); };
  act.updateReq = function (r, patch, note) {
    var changed = Object.keys(patch).filter(function (k) { return r[k] !== patch[k]; });
    if (!changed.length) return false;
    changed.forEach(function (k) { r[k] = patch[k]; });
    if (note) log(r, note);
    var c = OA.client(r.clientId); if (c && patch.phone && !c.phone) c.phone = patch.phone;
    S.commit(); return true;
  };
  act.markQuoted = function (r, quote) {
    if (r.askedAt && r.quote === quote) return false;
    r.quote = quote; var first = !r.askedAt; r.askedAt = r.askedAt || Date.now();
    log(r, first ? 'Quote sent' + (quote ? ': ' + quote : '') : 'Quote updated to ' + quote);
    if (r.status === 'New' || r.status === 'Contacted') act.setStatus(r, 'Quoted'); else S.commit();
    return true;
  };

  /* ---------- appointments ---------- */
  OA.apptConflicts = function (d, ignoreId) {
    var s = OA.mins(d.start), e = OA.mins(d.end), out = [];
    st().appts.forEach(function (a) {
      if (a.id === ignoreId || a.date !== d.date || a.artist !== d.artist || a.status === 'cancelled') return;
      if (s < OA.mins(a.end) && e > OA.mins(a.start)) out.push(a.client + ', ' + OA.fmtRange(a.start, a.end));
    });
    st().timeoff.forEach(function (t) {
      if (t.date !== d.date || t.artist !== d.artist) return;
      if (s < OA.mins(t.end) && e > OA.mins(t.start)) out.push('Time off' + (t.note ? ' (' + t.note + ')' : '') + ', ' + OA.fmtRange(t.start, t.end));
    });
    return out;
  };
  OA.validateAppt = function (d, ignoreId) {
    var errs = [];
    if (!String(d.client || '').trim()) errs.push('Add the customer’s name.');
    if (!d.artist) errs.push('Pick who it is with.');
    if (!OA.validISO(d.date)) errs.push('Pick a date.');
    if (!d.start || !d.end) errs.push('Set a start and end time.');
    else if (OA.mins(d.end) <= OA.mins(d.start)) errs.push('The end time has to be after the start time.');
    if (d.phone && !OA.phoneOk(d.phone, ignoreId && OA.appt(ignoreId) && (OA.client(OA.appt(ignoreId).clientId) || {}).phone)) errs.push(OA.PHONE_MSG);
    if (!errs.length && !ignoreId && OA.validISO(d.date) && d.date < OA.todayISO()) errs.push('That date has already passed. Pick today or later.');
    if (!errs.length) {
      var dup = st().appts.filter(function (x) { return x.id !== ignoreId && x.date === d.date && x.status !== 'cancelled' && x.artist !== d.artist && OA.mins(d.start) < OA.mins(x.end) && OA.mins(d.end) > OA.mins(x.start) && ((d.clientId && x.clientId === d.clientId) || (d.phone && OA.digits(x.client && OA.client(x.clientId) && OA.client(x.clientId).phone) === OA.digits(d.phone) && OA.digits(d.phone).length >= 7)); })[0];
      if (dup) errs.push('This customer is already booked then, with ' + OA.chairName(dup.artist) + ' (' + OA.fmtRange(dup.start, dup.end) + ').');
    }
    if (!errs.length) { var c = OA.apptConflicts(d, ignoreId); if (c.length) errs.push((OA.chairName(d.artist)) + ' is already busy then: ' + c.join('; ') + '.'); }
    return errs;
  };
  act.saveAppt = function (d, id) {
    var errs = OA.validateAppt(d, id); if (errs.length) return { ok: false, errors: errs };
    var c = act.ensureClient(d.client, d.phone), a = id ? OA.appt(id) : null;
    var veh = d.vehicle || { year: '', make: '', model: '' };
    if (OA.vehicleText(veh) && !c.vehicle) c.vehicle = OA.vehicleText(veh);
    var rec = { date: d.date, artist: d.artist, start: d.start, end: d.end, client: c.name, clientId: c.id, piece: d.piece || '', type: d.type || 'service', location: d.location || 'harrisburg', vehicle: veh, price: d.price || '', note: d.note || '' };
    if (a) Object.keys(rec).forEach(function (k) { a[k] = rec[k]; });
    else { a = Object.assign({ id: OA.uid('a'), status: 'booked', requestId: d.requestId || '', followUp: null }, rec); st().appts.push(a); }
    var r = a.requestId && OA.req(a.requestId);
    if (r && !r.apptId) r.apptId = a.id;
    if (OA.gcal) OA.gcal.onChange(a);
    S.commit(); return { ok: true, appt: a };
  };
  act.setApptStatus = function (a, status) {
    if (a.status === status) return false;
    a.status = status; if (OA.gcal) OA.gcal.onChange(a);
    var r = a.requestId && OA.req(a.requestId);
    if (r) {
      log(r, 'Appointment ' + OA.APPT_STATUS[status].toLowerCase() + ' (' + OA.fmtShort(a.date) + ')');
      if (status === 'cancelled' && r.apptId === a.id) {
        r.apptId = '';
        if (r.status === 'Booked') { var to = r.askedAt ? 'Quoted' : 'Contacted'; r.status = to; log(r, 'Back to ' + OA.STATUS_LABEL[to] + ' until a new time is set', { kind: 'status', to: to }); }
      }
    }
    S.commit(); return true;
  };
  act.linkAppt = function (r, a) {
    r.apptId = a.id; r.clientId = a.clientId; a.requestId = r.id;
    if (!r.artist) r.artist = a.artist;
    log(r, 'Booked ' + OA.fmtDow(a.date) + ' at ' + OA.fmtTime(a.start) + ' with ' + OA.chairName(a.artist) + ' at ' + OA.shopName(a.location));
    r.status = 'Booked';
    if (!r.repliedAt) r.repliedAt = Date.now();
    S.commit();
  };
  act.bookFromRequest = function (r, d) {
    var existing = r.apptId && OA.appt(r.apptId);
    if (existing && existing.status !== 'cancelled') return { ok: true, appt: existing, already: true };
    d.requestId = r.id;
    var res = act.saveAppt(d); if (!res.ok) return res;
    r.apptId = res.appt.id; r.clientId = res.appt.clientId;
    log(r, 'Booked ' + OA.fmtDow(d.date) + ' at ' + OA.fmtTime(d.start) + ' with ' + OA.chairName(d.artist)); act.setStatus(r, 'Booked');
    if (d.artist && !r.artist) r.artist = d.artist;
    S.commit(); return res;
  };
  act.addTimeoff = function (d) {
    if (!d.artist || !OA.validISO(d.date) || !d.start || !d.end || OA.mins(d.end) <= OA.mins(d.start)) return { ok: false, errors: ['Pick who, a date, and a start time before the end time.'] };
    var clash = st().appts.filter(function (a) { return a.date === d.date && a.artist === d.artist && a.status !== 'cancelled' && OA.mins(d.start) < OA.mins(a.end) && OA.mins(d.end) > OA.mins(a.start); });
    st().timeoff.push({ id: OA.uid('t'), artist: d.artist, date: d.date, start: d.start, end: d.end, note: d.note || '' });
    S.commit(); return { ok: true, clashes: clash };
  };
  act.removeTimeoff = function (id) { st().timeoff = st().timeoff.filter(function (t) { return t.id !== id; }); S.commit(); };
  act.followUpSent = function (a) { if (a.followUp) return false; a.followUp = 'sent'; S.commit(); return true; };
  act.reviewAsked = function (a) { if (a.reviewAsked) return false; a.reviewAsked = 'sent'; S.commit(); return true; };

  /* ---------- messages ---------- */
  /* The address of one shop, or of the shop an appointment belongs to. */
  OA.addressLine = function (locId) {
    var s = OA.shopOf(locId);
    if (s) return s.street + ', ' + s.town + ', ' + s.region;
    var sh = st().site.shop; return sh.street + ', ' + sh.town + ', ' + sh.region;
  };
  OA.compose = function (key, ctx) {
    var set = st().settings, shop = st().site.shop, body = (set.templates && set.templates[key]) || OA.TEMPLATES[key].body;
    ctx = ctx || {};
    var map = {
      first: OA.first(ctx.name), shop: shop.short, artist: ctx.artist ? OA.chairName(ctx.artist) : 'one of our team',
      quote: ctx.quote || '',
      date: ctx.date ? OA.fmtLong(ctx.date) : '', time: ctx.start ? OA.fmtTime(ctx.start) : '', address: OA.addressLine(ctx.location), reviewLink: set.reviewLink || ''
    };
    return body.replace(/\{(\w+)\}/g, function (m, k) { return map[k] ? map[k] : m; }).replace(/\s+$/g, '');
  };
  OA.blanks = function (text) { var m = text.match(/\{\w+\}/g) || []; return m.filter(function (x, i) { return m.indexOf(x) === i; }); };
  OA.BLANK_HINT = { '{reviewLink}': 'your Google review link (Settings, Messages)', '{quote}': 'the quote', '{date}': 'the date', '{time}': 'the time' };

  /* ---------- numbers shown on Today ---------- */
  OA.metrics = function () {
    var s = st(), now = Date.now(), D = 86400000, today = OA.todayISO();
    var recent = s.requests.filter(function (r) { return now - r.created <= 30 * D; });
    var replied = recent.filter(function (r) { return r.repliedAt && r.repliedAt >= r.created; });
    var hrs = replied.map(function (r) { return (r.repliedAt - r.created) / 3600000; }).sort(function (a, b) { return a - b; });
    var median = hrs.length ? hrs[Math.floor(hrs.length / 2)] : null;
    var decided = s.requests.filter(function (r) { return r.status === 'Booked' || (r.status === 'Closed'); });
    var booked = s.requests.filter(function (r) { return r.status === 'Booked' || r.apptId; });
    var pastAppts = s.appts.filter(function (a) { return OA.diffDays(today, a.date) > 0 && OA.diffDays(today, a.date) <= 60 && (a.status === 'done' || a.status === 'noshow'); });
    var ns = pastAppts.filter(function (a) { return a.status === 'noshow'; }).length;
    var week = s.appts.filter(function (a) { var d = OA.diffDays(a.date, today); return d >= 0 && d < 7 && a.status !== 'cancelled'; }).length;
    return { requests30: recent.length, medianReplyH: median, bookedOf: booked.length, decided: decided.length, noShows: ns, pastCount: pastAppts.length, week: week };
  };
  OA.followUpsDue = function () {
    var today = OA.todayISO();
    return st().appts.filter(function (a) { return a.status === 'done' && !a.followUp && OA.diffDays(today, a.date) >= 14; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  };
  OA.reviewAsksDue = function () {
    var today = OA.todayISO();
    return st().appts.filter(function (a) { return a.status === 'done' && !a.reviewAsked && OA.diffDays(today, a.date) >= 0 && OA.diffDays(today, a.date) <= 7; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  };
  OA.openRequests = function () { return st().requests.filter(function (r) { return r.status !== 'Closed' && r.status !== 'Booked'; }); };

})();
