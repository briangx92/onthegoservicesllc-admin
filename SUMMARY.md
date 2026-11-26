# On The Go Services LLC admin portal — staging build

Built 2026-11-26, reworked the same day to the mechanic-shop scheduling
model. A staging copy of the Instattoosionalized owner portal, adapted
to On The Go Services LLC: their shops, their people, their words.
Front end only, local browser state. No backend, no deploy, nothing
outside this folder was changed, and the source repo was not modified.

## The scheduling model (Brian's ruling, 2026-11-26)

A mechanic shop does not take appointments against a person's
availability. There are no appointments in this portal, no open times,
no per-person lanes, and nobody's day is offered to anyone. There are
**jobs**: work the shop schedules itself. The shop picks the date and
time directly, picks the shop location, and assigns the job to whoever
it chooses (Carlos Lozada, ThoMas Mari, Pascual Martínez, or
Unassigned). Assignment can be changed later from the job. Two jobs at
the same time are the shop's call, never an error.

A job is a car moving through stages, not an event at a time:
**Scheduled, Checked in, Diagnosing, Waiting on approval, Waiting on
parts, In progress, Ready for pickup, Done.** No-show and Cancelled
are side exits, not stages. The stage changes right on the job row
(a big Next button for one step forward, a stage list for a jump to
any stage) and in the job dialog, and the current stage shows as a
label on every job row and calendar card. While a car is at the shop
(Checked in through Ready for pickup) it stays pinned on Today under
"In the shop now", whatever day it was scheduled for, until it is
Done. A job can be flagged "Customer waiting": the customer is at the
shop, so that job is urgent, and the flag shows as a tag on the row.
Scheduling asks for a **drop-off time** only: a repair job has no
known end, so there is no end field anywhere. Today and Calendar both
carry a shop filter (All shops, Harrisburg, Middletown); the last
choice is kept.

## What is here

- `admin/` — the full portal. Open `admin/index.html` through any static
  file server (it uses localStorage, so serve it over http, not file://).
- `shots/` — screenshots from the verification walk (below).

Tabs: Today, Calendar, Requests, Customers, Analytics, Settings
(Messages lives inside Settings, as in the source portal).

## Staging sign-in

There is no OTGS server yet, so sign-in is answered locally by one
isolated staging-only file, `admin/js/staging-auth.js`. It patches
`window.fetch` for the five auth paths only and passes everything else
through. Delete that file and its one script tag when the real server
step lands; nothing else depends on it. The lock screen carries a small
"Staging preview" line pointing here.

| Username  | Password    | Lands in |
|-----------|-------------|----------|
| `carlos`  | `staging123` | Owner view (all tabs, Settings, Analytics) |
| `thomas`  | `staging123` | Owner view |
| `pascual` | `staging123` | Service advisor view (Today, Requests, Calendar, Customers) |

## How it was adapted

- **Facts** come only from the record and from the shop's own site file:
  Harrisburg (1914 N Cameron St, (717) 602-9550) and Middletown
  (115 Cedar Ave, (717) 703-7854); hours Mon–Fri 8:00 AM – 5:00 PM,
  Sat/Sun closed, the same at both shops; the ten services from their
  site; the eleven request-form categories from their site.
- **Team**: Carlos Lozada (owner), ThoMas Mari (owner), Pascual Martínez
  (service advisor). Roles in the portal: owner, service advisor,
  technician. No invented staff. Team members exist so jobs can be
  assigned to them; nothing about their time is tracked or offered.
- **Jobs**: scheduled from the "Schedule a job" button (Today, Calendar,
  Customers) or from a request. The dialog takes customer, phone, kind
  of work, assigned team member (or Unassigned), shop, a date and a
  drop-off time the shop types in itself, a "Customer waiting" flag,
  vehicle (year/make/model), work needed, quote, note. There is no end
  time field: the shop's hours for the chosen day show as one plain
  note line ("Shop hours that day: 8:00 AM – 5:00 PM") and never block
  anything: a job on a closed day saves the same way, with the note
  saying the shop is closed that day. Saving a job also stamps the
  vehicle onto the customer record when it has none.
- **Today**: the "Needs you" list, then the shop filter, then "In the
  shop now" (every job from Checked in to Ready for pickup, pinned
  across days until Done), then the day's scheduled jobs as one list
  in time order. Each row shows the drop-off time, customer, kind of
  work, its stage label, and tags for shop, vehicle, and who it is
  assigned to, plus a "Customer waiting" tag when the flag is set.
  Day stepping is by calendar day. The numbers are Jobs this week,
  Requests last 30 days, Median first reply, and Jobs done last 30
  days, all counted from the portal's own records.
- **Calendar**: a week strip of day columns holding job cards
  (drop-off time, customer, stage label, assigned person, shop,
  vehicle, work), a day view that lists the day's jobs with the
  same rows Today uses, and a month grid (added in the month-view
  pass below): weeks as rows, seven day columns, each cell showing
  its date number and that day's jobs. The view control offers
  Week, Month, and Day; the month is addressed by a `?m=YYYY-MM`
  query on the calendar address, the same way the week uses `?w=`.
  In the grid, desktop cells carry compact job lines (drop-off
  time and customer, in the week cards' stage colors, up to three
  plus a "+N more" link to the day); on narrow screens the lines
  give way to one stage-colored dot per job. Today is ringed with
  its date in a filled badge, days outside the shown month are
  dimmed, Back and Forward step by month, and tapping a day opens
  its day view. A tap on a job line opens the job itself. The grid
  reads its jobs through the same `dayJobs` path as the week and
  day views, so the shop filter sits over all three views. No
  columns or lanes per person, no person filter, no legend.
- **Requests** are shaped like their website form: which shop, what it
  needs (the eleven categories as tap chips), vehicle, description,
  name, phone. Pipeline: New, Contacted, Quoted, Scheduled, Closed.
  "Schedule the job" is offered at every stage, New included, so a
  request can skip the quote step entirely. Scheduling from a request
  opens the same job dialog; saving moves the request to Scheduled
  and the two stay linked (the request shows its job, the customer
  history shows it too). The customer's "best days or times" is kept
  as data the shop reads, never as a check against anyone's day.
- **Customers** carry a vehicle note; the list shows it, search finds
  it, and their history lists each job with its assigned team member.
- **Messages** keep the template system and the {blanks} meanings
  dropdown. Templates are worded for scheduled jobs ("Job confirmation",
  "Job reminder"); the {artist} blank's visible meaning reads "the team
  member assigned to that request or job". No deposit blanks anywhere;
  this shop has no deposit.
- **Settings**: Messages, People and roles, Website connection, Google
  Calendar, Data and backup. The old per-person schedule-delivery card
  is gone; there are no per-person schedule settings. Shop hours are
  part of the shop's facts, shown as information. The Google Calendar
  card stays honest (not connected, part of launch setup) and now says
  that once connected, jobs scheduled here are placed on the shop
  calendar.
- **Removed entirely**: the Site/publish view, the Artists view,
  portfolio/gallery machinery, reference-photo features, the Describe
  feature, QR panels, tattoo socials, consent/ID tracking, all deposit
  flow, and (in the scheduling rework) the whole availability engine:
  open-time lists, slot checking, free/busy windows, time-off blocking,
  the waitlist, and per-person schedule delivery. The matching source
  files were deleted or cut down, not hidden.
- **Analytics** is an honest card: visits are not counted yet and
  counting is a launch setup step. No numbers are shown.
- **State** starts empty: no sample customers, jobs, or requests.
  Seeded: the two shops, hours, services, the three team members, and
  the message templates. Storage keys are OTGS's own (otgs:state:v1,
  otgs-images, otgs:session, otgs:theme, otgs:unlock:v1), separate from
  the tattoo portal's on the shared github.io origin.

## Verification (rework, all run 2026-11-26)

- `node --check` on every JS file in `admin/js/`: all pass.
- Playwright walk (VM venv, Chromium) at 412×915 and 1280×800 against a
  locally served copy: **46 of 46 checks passed, 0 page errors.**
  Covered: staging sign-in as owner and as service advisor (advisor
  correctly loses Settings/Analytics and sees the jobs); the Schedule a
  job dialog (direct date/time entry, Assigned to with Unassigned, the
  plain shop-hours note); a job scheduled for today appearing on Today
  as one list (no per-person columns) with Middletown, vehicle, and
  assignee tags; reassigning that job from Carlos to ThoMas; a job
  scheduled on a Saturday (a closed day) saving without complaint;
  a request added by hand, replied to, and scheduled from its own
  screen, landing in Scheduled with its job block showing shop and
  assignee; the Scheduled stage of the pipeline listing it; the
  Calendar week showing all three jobs including the unassigned one;
  the Calendar day view listing the day's jobs; the customer record
  carrying the vehicle and the job in its history with the new
  assignee; the renamed message templates and the {blanks} dropdown
  ("the job date", "the job start time"); Settings people showing
  exactly Carlos, ThoMas and Pascual; the Google Calendar card in the
  new wording with no per-person delivery card; and a banned-word sweep
  of every screen visited (below).
- Screenshots in `shots/`: lock (phone + desktop), Today (phone,
  desktop, and the schedule-a-job dialog), Calendar (phone + desktop),
  request detail showing Scheduled, customer record, Messages with the
  blanks dropdown open, People and roles, Google Calendar settings,
  Analytics, the requests list, and the service advisor's view. The old
  per-person-board screenshot was deleted.
- Word greps over `admin/js` and `admin/index.html` (the portal's own
  code): appointment 1 (see below), availab 0, "open slot" 0,
  "Taking appointments" 0, Booked/booked 0. Tattoo set still zero:
  tattoo 0, Instattoosionalized 0, piercing 0, deposit 0, $40 0,
  Dawlface 0, Lex 0, Liv 0, Diana 0.

## Internal names that still carry the old model

Renaming these would risk breaking saved state or the server contract
for no visible gain, so they stay, and none of them ever reaches the
screen:

- The job records live in the state list `state.appts`, a job is looked
  up with `OA.appt(id)`, and a request links to its job through
  `apptId`. On a job record, `artist` holds the assigned team member's
  slug. `OA.chairs()` and `OA.chairName()` are the team lookups; what
  they return renders as a person's name, and a job with no assignee
  renders "Unassigned".
- `admin/js/gcal.js` reads the calendar Worker's answer field
  `appointments` (the server's own name for its bookings list, verified
  against the live Worker in the portal's record). It is a data field,
  never displayed. This is the one "appointment" hit in the grep above.
- Request records still carry a `waitlist` field, always false now; no
  screen reads it. `state.timeoff` stays as an empty list because
  backup files are shape-checked for it; nothing reads or writes it.
- Job stage marks: Scheduled, Checked in, Diagnosing, Waiting on
  approval, Waiting on parts, In progress, Ready for pickup, Done,
  with No-show and Cancelled as side exits. They say where a car is in
  the work, nothing about anyone's time; the old no-show statistic is
  gone.
- A job record still carries an `end` value, worked out from the
  drop-off time and the kind of work (OA.JOB_DUR) when the job is
  saved. Nothing asks for it and nothing shows it; it exists because
  the shop calendar copy (gcal.js) builds its event with an end.
  Records saved by older builds, which asked for an end, load as they
  always did.
- The stylesheet keeps a few now-unused classes from the old day grid
  and time lists (`.dg-*`, `.opentimes`, `.slot`). No markup uses them.
- The Archivo font license (`admin/fonts/OFL-Archivo.txt`) contains
  the word "available" in its license text. It is the font's license
  file, not portal copy.

## Verification (stage-flow pass, all run 2026-11-26)

- `node --check` on every JS file in `admin/js/`: all pass.
- Playwright walk (VM venv, Chromium) at 412×915 and 1280×800 against
  a locally served copy: **27 of 27 checks passed, 0 page errors.**
  Covered: staging sign-in as owner and as service advisor; two jobs
  scheduled through the dialog (one per shop); the shop filter hiding
  the Harrisburg job under Middletown and restoring it under All
  shops; a job walked through three stages from its Today row
  (Checked in and Diagnosing by the Next button, Waiting on parts by
  the stage list) with the label updating each time; the job dialog
  showing "Drop-off time" and no Ends field; the Customer waiting flag
  set in the dialog and showing as a tag on the row; the same job,
  dated the day before and sitting at Waiting on parts, still pinned
  under "In the shop now" after a reload, with its stage label and
  tag; the shop filter surviving a reload and hiding the pinned
  Harrisburg car while set to Middletown; a request scheduled straight
  from the New stage, landing in Scheduled with its job block reading
  "Drop-off"; the Calendar carrying the shop filter and stage labels
  on its cards, including the carry-over card at Waiting on parts.
- Screenshots refreshed in `shots/`: Today (phone, with the "In the
  shop now" group, a stage label, and the Customer waiting tag;
  desktop), the schedule-a-job dialog (Drop-off time, Customer
  waiting, no Ends field), Calendar (phone, with the shop filter),
  and the service advisor's view.
- Word greps over `admin/js` and `admin/index.html` after this pass:
  appointment 1 (the gcal.js Worker field named above), availab 0,
  "open slot" 0, "Taking appointments" 0, Booked/booked 0. The walk's
  test data (Jamie Miller, Sam Carter, Pat Quinn) lived only in the
  test browser profile; the build itself still starts empty.

## Verification (month grid pass, all run 2026-11-26)

- `node --check` on every JS file in `admin/js/`: all pass.
- Playwright walk (VM venv, Chromium) at 1280×800 and 412×915
  against a locally served copy: **22 of 22 checks passed, 0 page
  errors.** Covered: staging sign-in as owner; two jobs scheduled
  through the dialog (one on the current day, one on the 15th of
  next month, both Harrisburg); the month grid rendering whole
  weeks with the toolbar reading the current month and year;
  out-of-month cells dimmed; today's cell highlighted with the
  job's entry (drop-off time and customer) inside it; the
  next-month job absent from this month's grid; Forward stepping
  to next month with the second job in its correct cell, Back
  returning; the shop filter set to Middletown emptying the
  Harrisburg job from the grid and All shops restoring it; the
  week and day list views still working with the job listed; at
  phone width, the entry lines hidden and one stage dot shown for
  the job, and tapping the day opening its day view with the job
  listed.
- Screenshots added in `shots/`: `17-calendar-month-desktop.png`
  (month grid, the test job in today's cell) and
  `18-calendar-month-phone.png` (compact grid, stage dot under
  today's date). Both eyeballed: layout, dimming, highlight, and
  controls read correctly.
- Word greps over the two touched files
  (`admin/js/views/calendar.js`, `admin/css/portal.css`):
  appointment 0, availab 0, "open slot" 0, Booked/booked 0. The
  walk's test data (Grid Alpha, Grid Beta) lived only in the test
  browser profile; the build itself still starts empty.
- Code: the grid lives in `admin/js/views/calendar.js`
  (`monthView`, `monthCell`, `monthEntry`, `monthDots`, plus the
  month helpers and the extended shared `toolbar`); its styles
  are the `.mhead`/`.monthgrid`/`.mday` block in
  `admin/css/portal.css`, with the narrow-screen rules in a
  max-width 860px block beside them. No storage keys or state
  shape changed. No git commits were made in this pass.

## Notes and follow-ups

- **One service blurb is empty.** Suspension & Steering ships with no
  blurb: the description text for that card could not be read from
  their site file with confidence, and inventing it was not an option.
  The service itself is listed everywhere it should be.
- **Test-clock note.** The VM browser runs on UTC. During the walk,
  "today" was Thursday Nov 26, and the closed-day proof used Saturday
  Nov 28. On a phone set to Eastern time the same build behaves the
  same way.
- The walk's test data (Jamie Miller, Sam Carter, Pat Quinn) lived only
  in the test browser profile. The build itself still starts empty.
- No git commits were made; the repo in this folder is the main
  agent's to commit.
