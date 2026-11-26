/* Jobs whose assigned team member is no longer here. Never left to
   disappear: Today lists them until each is reassigned or cancelled.
   That is all this file does now. The old per-person schedule delivery
   (digests, calendar links, send-a-schedule messages) went with the old
   per-person model: this shop schedules jobs itself, and the schedule
   lives on the Today and Calendar screens for the whole team. */
(function () {
  'use strict';
  var OA = window.OA;

  OA.orphanJobs = function () {
    var live = {}; OA.chairs().forEach(function (c) { live[c.slug] = 1; });
    return OA.store.state.appts.filter(function (a) { return a.status === 'scheduled' && a.date >= OA.todayISO() && a.artist && !live[a.artist]; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : OA.mins(a.start) - OA.mins(b.start); });
  };
})();
