# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

### Fixed

- The 17TRACK tracking page of a parcel opens on its carrier: the one chosen in Gladys (also after "Edit"), otherwise
  the one 17TRACK recognized. Without it, 17TRACK guessed from the number alone and offered unrelated carriers (an
  Amazon (FR) number went to Aramex or Fastway).

## [2.0.0] - 2026-12-09

### Added

- "Add" button on the "My parcels" widget: tracking number, delivery postal code, carrier (local carriers first:
  Vinted Go, Relais Colis, Colis Privé, Mondial Relay, Chronopost, Colissimo, Asendia, TNT, Geodis; then GLS, DPD,
  DHL Paket, Hermes, Bpost, Correos; then Amazon, UPS, FedEx, DHL Express) and name. The carrier is sent to 17TRACK,
  with the postal code for the carriers that take one (required by Mondial Relay). A number 17TRACK already knew gets the chosen carrier too. The
  answer says when no key is set yet or no source can read the number.
- "Edit" button on the widget: choose a parcel, then change its postal code, carrier or name in a form pre-filled
  with its current values; a new carrier alone is changed on the 17TRACK registration (`changecarrier`), a new postal
  code registers the parcel again only for a carrier that takes one (otherwise it is just kept for the form). Its "Stop tracking this parcel" box deletes it; the parcel chosen is forgotten
  after another action is sent, or after 3 minutes when the form is closed without being sent.
- "Tracking summary" widget setting (on by default): four tiles counting the parcels delivered, to pick up, out for
  delivery or in transit, coloured like the list's badges.
- A status line under the widget's list counts the parcels with a problem; it shows only when there are some.
- A parcel whose carrier 17TRACK cannot recognize says so on its card ("Not recognized"), with a pointer to "Edit"
  to choose the carrier, instead of "Not found yet" for a day.
- The widget shows the carrier next to each parcel.
- "Read my parcels" also gives the number of delivered parcels, like the device's "Delivered" counter.
- The forms, tiles, status line and answers of the widget exist in English, French, German and Spanish.
- Scene triggers "A parcel is shipped" (announced, then in transit; not for a parcel already on its way when added),
  "A delivery is expected today" (once, from 7 am, when the carrier gives today's date), "A parcel waits to be picked
  up" (after 3, 5 then 7 days), "A parcel no longer moves" (no new event for 5 days, on a parcel read in the last 12 hours) and "A
  key or a quota is in trouble" (key refused, quota reached or running low, DHL readings of the day used; once per
  problem and key, even across a restart). "Expected today" is the day the carrier wrote, whatever its time zone.
- A "Carrier" filter on every parcel trigger: the carrier chosen for the parcel, otherwise the one 17TRACK
  recognized, or "Others".
- "A parcel needs you" gives the reason in words ("To pick up" or "Problem") besides its code.
- The "Track a parcel" scene action takes the carrier and the delivery postal code, checked as in the widget: Mondial
  Relay parcels can be added from a scene.

### Changed

- One "Parcel tracking" device (« Suivi des colis ») with five counters (not delivered, out for delivery, to pick up,
  problems, delivered) replaces the device per parcel: nothing to create or delete parcel by parcel. The devices of
  earlier versions stay in Gladys without new states: delete them from their page.
- The scene triggers lose their "Parcel" filter (it listed the devices of the parcels): a scene that used it now
  runs for every parcel; its variables still give the parcel's name and number.
- A tracking number typed in a form or an action needs one digit, no longer five: Geodis numbers have three. A
  number found in a text (a mail subject) still needs five.
- 10 parcels tracked at most (the oldest delivered one makes room); the widget lists "to pick up" first, then
  problems, out for delivery, in transit, announced and delivered, and sums up the parcels it cannot show. Beyond 10
  parcels kept by an earlier version (40 at most), the delivered ones, then the oldest, are archived at start-up:
  adding the number again brings one back with its history, without spending 17TRACK quota.
- Gladys 5.2.0 or later (widget forms).

### Removed

- The "Track a parcel" and "Stop tracking a parcel" actions of the configuration page: the widget's "Add" and
  "Edit" buttons do it. The scene actions of the same names stay, and "Read the parcels now" too.

### Fixed

- A refused action ("Read the parcels now" with a refused key, a number that is no tracking number, 10 parcels
  already tracked, a postal code missing) shows in red with its explanation, no longer as a success.

## [1.0.1] - 2026-10-15

### Added

- Track parcels from every carrier worldwide: 17TRACK (carrier detected from the number) and the official DHL
  "Shipment Tracking - Unified" API, each turned on by its free key. "Track a parcel", "Stop tracking a parcel" and
  "Read the parcels now" in the configuration.
- One device per parcel: status normalized across carriers (registered, in transit, out for delivery, to pick up,
  problem, delivered), last event in the carrier's own words, its place and date, carrier, expected delivery date.
- Reading pace that follows the status (every 15 minutes out for delivery, every hour in transit, never once
  delivered), within the free quotas: 240 DHL requests a day at most, one 17TRACK registration per parcel.
- "My parcels" dashboard widget: status badge, last event and date, history and tracking link on tap.
- Scene triggers: a parcel is out for delivery, delivered, needs you (to pick up or a problem), each with an
  optional parcel filter.
- Scene actions: "Track a parcel" (also finds the number in a mail subject), "Stop tracking a parcel" and "Read my
  parcels".
- A delivered parcel is archived after 7 days (adjustable).
- English, French, German and Spanish everywhere.

[Unreleased]: https://github.com/guim31/gladys-colis/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/guim31/gladys-colis/compare/v1.0.1...v2.0.0
[1.0.1]: https://github.com/guim31/gladys-colis/releases/tag/v1.0.1
