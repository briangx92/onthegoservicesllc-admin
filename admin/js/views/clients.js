/* Customers: who they are, their vehicle, and every visit. */
(function () {
  'use strict';
  var OA = window.OA, h = OA.h, S = OA.store, ui = OA.ui, act = OA.act;

  function visits(c) { return S.state.appts.filter(function (a) { return a.clientId === c.id; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); }
  function lastVisit(c) { var t = OA.todayISO(); var v = visits(c).filter(function (a) { return a.status === 'done'; })[0]; return v ? v.date : null; }
  function upcoming(c) { var t = OA.todayISO(); return visits(c).filter(function (a) { return a.date >= t && (a.status === 'booked' || a.status === 'arrived'); }).reverse()[0] || null; }

  function list(q) {
    var root = h('div', { class: 'page' }), all = OA.scopeClients(S.state.clients);
    root.appendChild(ui.pageHead('Customers', 'Everyone who has asked or booked, with the vehicle they bring in.', [ui.btn('New appointment', function () { OA.apptDialog(null, {}).then(function (r) { if (r) OA.go('clients/' + r.clientId); }); }, 'primary')]));
    var search = ui.input(q.q || '', { type: 'search', placeholder: 'Search name, phone or vehicle', 'aria-label': 'Search customers' });
    root.appendChild(h('div', { class: 'toolbar' }, search));
    var body = h('div', { class: 'ledger', role: 'list' }); root.appendChild(body);
    function draw() {
      OA.clear(body);
      var term = search.value.trim().toLowerCase(), digs = OA.digits(term);
      var rows = all.filter(function (c) {
        if (!term) return true;
        return c.name.toLowerCase().indexOf(term) >= 0 || (c.vehicle || '').toLowerCase().indexOf(term) >= 0 || (digs.length >= 3 && OA.digits(c.phone).indexOf(digs) >= 0);
      }).sort(function (a, b) { return a.name.localeCompare(b.name); });
      if (!rows.length) { body.appendChild(ui.empty(all.length ? 'No customers match' : 'No customers yet', all.length ? 'Try fewer letters.' : 'Customers appear here when a request or appointment is added.')); return; }
      rows.forEach(function (c) {
        var lv = lastVisit(c), up = upcoming(c);
        body.appendChild(h('a', { class: 'ledger-row cli', href: '#/clients/' + c.id, role: 'listitem' },
          ui.avatar(c.name),
          h('div', { class: 'lr-main' }, h('strong', { text: c.name }), h('span', { text: c.phone ? OA.fmtPhone(c.phone) : 'No phone number' })),
          h('div', { class: 'lr-next', text: up ? 'Next: ' + OA.fmtDow(up.date) + ', ' + OA.fmtTime(up.start) : lv ? 'Last visit ' + OA.fmtShort(lv) : 'No visits yet' }),
          h('div', { class: 'lr-side' }, c.vehicle ? h('span', { class: 'when', text: c.vehicle }) : null)));
      });
    }
    search.addEventListener('input', OA.debounce(draw, 120));
    draw(); return root;
  }

  function detail(id) {
    var c = OA.client(id);
    if (!c || OA.scopeClients([c]).length === 0) return ui.empty('That customer is not here', 'The link may be old.', ui.link('Back to customers', '#/clients', 'btn primary'));
    var root = h('div', { class: 'page' }), rer = OA.rerender;
    root.appendChild(h('nav', { class: 'crumbs' }, ui.link('Customers', '#/clients', 'link')));
    var actions = [];
    if (c.phone && OA.phoneOk(c.phone)) actions.push(h('a', { class: 'btn small', href: OA.telHref(c.phone), text: 'Call' }));
    actions.push(ui.btn('Write a text', function () { ui.message({ key: 'blank', ctx: { name: c.name }, phone: c.phone, title: 'Text ' + OA.first(c.name) }); }, 'small'));
    actions.push(ui.btn('New appointment', function () { OA.apptDialog(null, { client: c.name, phone: c.phone }).then(function (r) { if (r) rer(); }); }, 'small primary'));
    root.appendChild(ui.pageHead(c.name, c.phone ? OA.fmtPhone(c.phone) : 'No phone number on file', actions));

    var f = { name: ui.input(c.name), phone: OA.phoneInput(c.phone), email: ui.input(c.email, { type: 'email' }), vehicle: ui.input(c.vehicle || '', { placeholder: 'e.g. 2019 Honda CR-V' }), notes: ui.area(c.notes, { rows: 4, placeholder: 'What to remember about this customer and their vehicle. Only the shop sees this.' }) };
    var saved = h('div', { class: 'saved', 'aria-live': 'polite' });
    function save() {
      var errs = [];
      if (!f.name.value.trim()) errs.push('A customer needs a name.');
      if (f.phone.value && !OA.phoneOk(f.phone.value, c.phone)) errs.push(OA.PHONE_MSG);
      if (f.email.value && !/^\S+@\S+\.\S+$/.test(f.email.value)) errs.push('That email address does not look right.');
      if (errs.length) { saved.className = 'saved bad'; saved.textContent = errs[0] + ' Not saved.'; return; }
      act.saveClient(c, { name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), vehicle: f.vehicle.value.trim(), notes: f.notes.value });
      S.state.appts.forEach(function (a) { if (a.clientId === c.id) a.client = c.name; }); S.state.requests.forEach(function (r) { if (r.clientId === c.id) { r.name = c.name; if (c.phone) r.phone = c.phone; } }); S.commit();
      saved.className = 'saved'; saved.textContent = 'Saved';
    }
    Object.keys(f).forEach(function (k) { f[k].addEventListener('change', save); });
    root.appendChild(h('div', { class: 'two' },
      h('section', { class: 'card' }, h('h2', { text: 'Contact' }), h('div', { class: 'form-grid' }, ui.field('Name', f.name), ui.field('Phone', f.phone), ui.field('Email', f.email, null, 'span2'), ui.field('Vehicle', f.vehicle, 'The vehicle they usually bring in. Each appointment can carry its own.', 'span2')), saved),
      h('section', { class: 'card' }, h('h2', { text: 'Notes' }), f.notes, h('p', { class: 'note', text: 'Notes save as you type away from the box. Only the shop sees them.' }))));

    var tl = h('ol', { class: 'log wide' }), vs = visits(c);
    var reqs = S.state.requests.filter(function (r) { return r.clientId === c.id; });
    if (!vs.length && !reqs.length) tl.appendChild(h('li', {}, h('span', { text: 'No visits or requests yet.' })));
    vs.forEach(function (a) {
      tl.appendChild(h('li', {}, h('time', { text: OA.fmtLong(a.date) + ', ' + OA.fmtTime(a.start) }),
        h('span', {}, h('button', { type: 'button', class: 'link', text: (OA.APPT_TYPES[a.type] + (a.piece ? ': ' + a.piece : '')) + ' with ' + OA.chairName(a.artist), on: { click: function () { OA.apptDialog(a).then(function (r) { if (r) rer(); }); } } }), ' ', ui.chip(OA.APPT_STATUS[a.status], a.status === 'done' ? 'ok' : a.status === 'noshow' ? 'bad' : a.status === 'cancelled' ? 'quiet' : ''), a.price ? ' ' + a.price : '')));
    });
    reqs.forEach(function (r) { tl.appendChild(h('li', {}, h('time', { text: OA.fmtStamp(r.created) }), h('span', {}, h('a', { href: '#/requests/' + r.id, text: 'Request: ' + ((r.services && r.services.length ? r.services.join(', ') : '') || r.idea || 'no details').slice(0, 70) }), ' ', ui.statusChip(r.status)))); });
    root.appendChild(ui.section('History', tl));
    return root;
  }

  OA.views.clients = {
    title: function (p) { var c = p[0] && OA.client(p[0]); return c ? c.name : 'Customers'; },
    render: function (parts, q) { return parts[0] ? detail(parts[0]) : list(q); }
  };
})();
