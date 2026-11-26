# On The Go Services LLC admin portal — staging build

Built 2026-11-26. A staging copy of the Instattoosionalized owner portal,
adapted to On The Go Services LLC: their shops, their people, their words.
Front end only, local browser state. No backend, no deploy, nothing
outside this folder was changed, and the source repo was not modified.

## What is here

- `admin/` — the full portal. Open `admin/index.html` through any static
  file server (it uses localStorage, so serve it over http, not file://).
- `shots/` — 15 screenshots from the verification walk (below).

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
  technician. No invented staff.
- **Appointments** belong to a team member and now carry a shop
  (Harrisburg/Middletown) and a vehicle (year/make/model), set in the
  appointment dialog and shown as compact tags on Today and Calendar.
  Saving an appointment or request also stamps the vehicle onto the
  customer record when it has none.
- **Requests** are shaped like their website form: which shop, what it
  needs (the eleven categories as tap chips), vehicle, description,
  name, phone. Pipeline: New, Contacted, Quoted, Booked, Closed.
- **Customers** carry a vehicle note; the list shows it, search finds it.
- **Messages** keep the template system and the {blanks} meanings
  dropdown. Templates reworded for auto service (quote uses the shop's
  own pricing line; service follow-up; inspection reminder added). The
  {artist} blank's visible meaning now reads "the team member". No
  deposit blanks anywhere; this shop has no deposit.
- **Removed entirely**: the Site/publish view, the Artists view,
  portfolio/gallery machinery, reference-photo features, the Describe
  feature, QR panels, tattoo socials, consent/ID tracking, and all
  deposit flow. The matching source files were deleted, not hidden.
- **Analytics** is an honest card: visits are not counted yet and
  counting is a launch setup step. No numbers are shown.
- **Settings / Google Calendar** and the website connection both say,
  plainly, that they come with the launch setup and are not connected.
- **State** starts empty: no sample customers, appointments, or
  requests. Seeded: the two shops, hours, services, the three team
  members, and the message templates.

## Verification (all run 2026-11-26)

- `node --check` on every JS file in `admin/js/`: all pass.
- Playwright walk (VM venv, Chromium) at 412×915 and 1280×800 against a
  locally served copy: **34 of 34 checks passed, 0 page errors.**
  Covered: staging sign-in as owner and as service advisor (advisor
  correctly loses Settings/Analytics), Today, Calendar, adding a
  request with shop + vehicle and booking it through to Booked, the
  customer it created (vehicle on the row and the record), a Today
  appointment showing its Harrisburg and 2021 Toyota Camry tags, the
  Messages {blanks} dropdown, Settings people showing exactly Carlos,
  ThoMas and Pascual, the Schedules tab (team delivery wording, Google
  Calendar "Not connected", launch-setup copy), and the honest
  Analytics card.
- Screenshots in `shots/`: lock (phone + desktop), Today (phone,
  desktop, and with the tagged appointment), Calendar (phone +
  desktop), request detail, customer record, Messages with the blanks
  dropdown open, People and roles, Schedules, Analytics, and the
  service advisor's view.
- Leftover-word greps over the whole `admin/` tree:
  tattoo 0, Instattoosionalized 0, piercing 0, deposit 0, $40 0,
  Dawlface 0, Lex 0, Liv 0, Diana 0 (word matches). "artist" and
  "chair" still appear as internal code identifiers only (the record
  key `a.artist`, the `OA.chairName()` helper, the `?chair=` URL
  parameter): 0 hits inside any user-facing string; every rendered
  occurrence resolves to a person's name. Storage keys were kept
  stable on purpose, per the brief.

## Notes and follow-ups

- **Location filter not added.** Appointments record their shop and
  show it as a tag, but Today/Calendar do not filter by shop yet.
  Adding it cleanly wants its own pass; noted here as the follow-up.
- **One service blurb is empty.** Suspension & Steering ships with no
  blurb: the description text for that card could not be read from
  their site file with confidence, and inventing it was not an option.
  The service itself is listed everywhere it should be.
- **Test-clock note.** The VM browser runs on UTC, so during the walk
  the first open slot landed on the next open day (Fri Nov 27) and the
  tagged-appointment screenshot shows that day's board. On a phone set
  to Eastern time the same build offers same-day slots as expected.
- The walk's test data (Jamie Miller, Sam Carter) lived only in the
  test browser profile. The build itself still starts empty.
- No git commits were made; the repo in this folder is the main
  agent's to commit.
