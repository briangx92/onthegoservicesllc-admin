/* The shop server: pulls website requests into the portal. There is no
   server yet, so nothing here is configured: the base address is empty,
   every call declines politely, and the Requests header says the website
   form is not connected. The launch setup sets the address (the
   portal-api meta tag) and this file starts working as written. */
(function () {
  'use strict';
  var OA = window.OA, S = OA.store, act = OA.act, ui = OA.ui;
  var POLL_MS = 90000, MAX_PAGES = 20, busy = null, timer = null;

  function authHeaders(extra) {
    var hdrs = extra || {};
    var tok = (window.OA_LOCK && OA_LOCK.token) ? OA_LOCK.token() : '';
    if (tok) hdrs.Authorization = 'Bearer ' + tok;
    return hdrs;
  }

  function base() {
    var m = document.querySelector('meta[name="portal-api"]'), v = m ? (m.getAttribute('content') || '').trim() : '';
    if (!v) return '';
    try { var u = new URL(v), local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'; return (u.protocol === 'https:' || (u.protocol === 'http:' && local)) ? u.origin : ''; } catch (e) { return ''; }
  }
  function state() { var s = S.state.settings; if (!s.api) s.api = { after: 0, lastOk: null, lastError: '', added: 0 }; return s.api; }

  var api = OA.api = {
    base: base,
    configured: function () { return !!base(); },
    state: state,
    ready: function () { return api.configured(); },

    call: function (path) {
      if (!api.configured()) return Promise.reject(new Error('This portal is not pointed at a shop server yet.'));
      return fetch(base() + path, { credentials: 'include', cache: 'no-store', headers: authHeaders() }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (j) {
          if (r.ok && j) return j;
          if (r.status === 403) throw new Error('The shop server refused. Sign in to the portal first (the server door), then try again.');
          if (r.status === 429) throw new Error('Too many tries. Wait a few minutes.');
          throw new Error((j && typeof j.error === 'string' && j.error) || 'The shop server answered with an error (' + r.status + ').');
        });
      }, function () { throw new Error('Could not reach the shop server. Check the connection, then try again.'); });
    },

    /* Pull every request newer than the saved cursor. Safe to run twice: requests carry the server's id and are skipped if already here. */
    pull: function () {
      if (busy) return busy;
      var st = state(), added = 0;
      function page(n) {
        if (n >= MAX_PAGES) return Promise.resolve();
        return api.call('/api/requests?limit=100&after=' + encodeURIComponent(st.after || 0)).then(function (j) {
          if (!j || !Array.isArray(j.requests)) throw new Error('The shop server sent something this portal does not recognize.');
          added += act.importRemote(j.requests, j.next_after);
          return j.requests.length >= 100 ? page(n + 1) : undefined;
        });
      }
      busy = page(0).then(function () { st.lastOk = Date.now(); st.lastError = ''; S.commit(); return { added: added }; },
        function (e) { st.lastError = e.message; S.commit(); throw e; }).then(function (r) { busy = null; return r; }, function (e) { busy = null; throw e; });
      return busy;
    },

    callPost: function (path, body) {
      if (!api.configured()) return Promise.reject(new Error('This portal is not pointed at a shop server yet.'));
      return fetch(base() + path, { method: 'POST', credentials: 'include', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(body || {}), cache: 'no-store' }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (j) {
          if (r.ok && j) return j;
          if (r.status === 403) throw new Error('The shop server refused. Sign in to the portal first (the server door), then try again.');
          if (r.status === 429) throw new Error('Too many tries. Wait a few minutes.');
          throw new Error((j && typeof j.error === 'string' && j.error) || 'The shop server answered with an error (' + r.status + ').');
        });
      }, function () { throw new Error('Could not reach the shop server. Check the connection, then try again.'); });
    },

    /* One line for the Requests header. Never says all is well unless the last check worked. */
    status: function () {
      var st = state();
      if (!api.configured()) return { kind: 'quiet', text: 'Website form not connected', detail: 'Requests from the website will not show up here until the launch setup connects the portal to the shop server.' };
      if (st.lastError) return { kind: 'bad', text: 'Last check failed', detail: st.lastError };
      if (st.lastOk) return { kind: 'ok', text: 'Checked ' + OA.ago(st.lastOk), detail: '' };
      return { kind: 'quiet', text: 'Not checked yet', detail: '' };
    },

    startPolling: function () {
      if (timer) return;
      timer = setInterval(function () {
        if (document.hidden || !api.ready()) return;
        api.pull().then(function (r) {
          if (r.added) { ui.toast(OA.plural(r.added, 'new website request') + ' came in.'); var t = (location.hash.split('/')[1] || '').split('?')[0]; if (t === 'requests' || t === 'today') OA.rerender(); }
        }, function () { /* the failure shows in the Requests header */ });
      }, POLL_MS);
    }
  };
})();
