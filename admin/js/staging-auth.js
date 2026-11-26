/* STAGING ONLY. This file is not part of the portal and never ships.
   There is no On The Go server yet, so the portal's sign-in calls would
   go nowhere. This shim answers just those calls, inside this browser,
   so the lock screen and the per-person views can be walked end to end.
   It patches window.fetch for the five auth paths and passes every
   other request through untouched. Delete this file (and its script
   tag) when the real server step lands; nothing else depends on it.

   Staging accounts (password for all three: staging123):
     carlos  -> owner view
     thomas  -> owner view
     pascual -> service advisor (front desk) view */
(function () {
  'use strict';
  var PASSWORD = 'staging123';
  var USERS = {
    carlos: { username: 'carlos', role: 'owner', artist: '' },
    thomas: { username: 'thomas', role: 'owner', artist: '' },
    pascual: { username: 'pascual', role: 'manager', artist: '' }
  };
  var PATHS = ['portal-auth-state', 'portal-unlock', 'portal-session', 'portal-register', 'portal-register-request'];
  var realFetch = window.fetch;

  function json(status, obj) {
    return new Response(JSON.stringify(obj), { status: status, headers: { 'Content-Type': 'application/json' } });
  }
  function userForToken(token) {
    var m = /^staging-([a-z]+)$/.exec(String(token || ''));
    return m ? USERS[m[1]] || null : null;
  }
  function answer(path, body) {
    if (path === 'portal-auth-state') return json(200, { users_exist: true });
    if (path === 'portal-unlock') {
      var u = USERS[String(body.username || '').trim().toLowerCase()];
      if (u && body.password === PASSWORD) return json(200, { ok: true, token: 'staging-' + u.username, username: u.username, role: u.role, artist: u.artist });
      return json(403, { ok: false, error: 'bad_credentials' });
    }
    if (path === 'portal-session') {
      var s = userForToken(body.token);
      if (s) return json(200, { ok: true, username: s.username, role: s.role, artist: s.artist });
      return json(200, { ok: false });
    }
    if (path === 'portal-register-request') return json(200, { ok: true });
    /* The setup form never shows in staging (accounts "exist"), and
       creating real accounts waits for the server. */
    return json(403, { ok: false, error: 'staging_preview' });
  }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var clean = url.split('?')[0].replace(/\/+$/, '');
    var hit = PATHS.filter(function (p) { return clean.slice(-p.length) === p; })[0];
    if (!hit) return realFetch.apply(this, arguments);
    var body = {};
    try { body = JSON.parse((init && init.body) || '{}'); } catch (e) { /* an unreadable body just fails the sign-in below */ }
    return Promise.resolve(answer(hit, body));
  };
})();
