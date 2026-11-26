/* Analytics: how the website is doing.
   Nothing is counted for On The Go yet: Web Analytics is not attached
   to their site, and there is no shop server storing form requests.
   Both are launch setup steps. This page says so plainly and never
   fills the gap with made-up numbers. */
(function () {
  'use strict';
  var OA = window.OA, h = OA.h, ui = OA.ui;

  function render() {
    var page = h('div', { class: 'page' });
    page.appendChild(ui.pageHead('Analytics', 'How the website is doing: visits, speed, and how many visits turn into requests.'));
    page.appendChild(h('section', { class: 'card' }, h('h2', { text: 'Website visits' }),
      h('p', { text: 'Website visits are not counted yet. Turning on visit counting (Cloudflare Web Analytics) is part of the launch setup for the live site.' }),
      h('p', { class: 'note', text: 'Until then there are no visit numbers to show, and this page will not make any up.' })));
    page.appendChild(h('section', { class: 'card' }, h('h2', { text: 'Requests from the website form' }),
      h('p', { text: 'Requests sent from the website form will be stored on the shop server once the launch setup connects it, and counted here after that.' }),
      h('p', { class: 'note', text: 'Until then, the Requests tab only shows what the team adds by hand.' })));
    return page;
  }

  OA.views.analytics = { title: function () { return 'Analytics'; }, render: render };
})();
