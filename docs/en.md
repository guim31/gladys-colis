# Parcel tracking (17TRACK, DHL)

Track your parcels from **every carrier** in Gladys, at home and abroad: UPS, FedEx, USPS, DHL, Deutsche Post, GLS,
DPD, Mondial Relay, Royal Mail, the postal services of the whole world, the parcels shipped from China and more than
3,000 others, like the parcel tracking apps.

> **Developed without a 17TRACK or DHL account**: the answers of both APIs were first simulated from their
> documentation. Tracking through 17TRACK has since been tested on a real account (December 2026); DHL still awaits
> its first feedback. Feedback welcome on the [Gladys forum](https://community.gladysassistant.com/).

For your **La Poste, Colissimo and Chronopost** parcels, prefer the
[La Poste](https://github.com/guim31/gladys-laposte) integration (`guim31/gladys-laposte`), which reads the official
La Poste API.

This integration is not affiliated with the carriers or 17TRACK.

## What it does

- You add, change and remove your parcels **from the "My parcels" widget** of your dashboard: tracking number,
  delivery postal code, carrier and name ("Running shoes"). The "Track a parcel" action of the configuration or of a
  scene adds one too, from the subject of a mail for instance.
- The carrier is recognized from the number, or chosen in a list. The postal code is **required for Mondial Relay**
  and helps GLS, DPD, Colis Privé, Geodis, Asendia, DHL Paket and Bpost.
- Two sources, each enabled by its free key:
  - **DHL**, through its official API, for DHL and Deutsche Post numbers;
  - **17TRACK** for everything else: it recognizes the carrier and gathers the events of every carrier on the way
    into one timeline.
- The status is **the same for every carrier**: registered, in transit, out for delivery, to pick up, problem,
  delivered. The carrier's own text stays visible in the details.
- Each parcel becomes a **device** in Gladys: status, last event, place, date, carrier and expected delivery date.
- Three scene triggers (out for delivery, delivered, parcel that needs you) and three scene actions (track a parcel,
  stop tracking a parcel, read my parcels).
- 10 parcels tracked at most. A delivered parcel is archived on its own after 7 days (adjustable).

## Requirements

- Gladys 5.2.0 or later (the widget forms), with Internet access.
- At least one of the two free keys:
  - **17TRACK** (every carrier): create an account on [api.17track.net](https://api.17track.net/en), then copy the
    key from **Settings → Security → Access key**. If you turn on the IP allowlist, add the public address of your
    router to it, or 17TRACK refuses the key.
  - **DHL** (DHL and Deutsche Post parcels): create an account on [developer.dhl.com](https://developer.dhl.com/),
    create an app with the **Shipment Tracking - Unified** API, and copy its **API Key** (not the secret).
- Both together give the best result: DHL reads its parcels directly, 17TRACK does the rest.

## Configuration

Install the integration from **Integrations → Install from GitHub** with the address
`https://github.com/guim31/gladys-colis`, then open its configuration.

| Setting                | Default | Role                                                                           |
| ---------------------- | ------- | ------------------------------------------------------------------------------ |
| 17TRACK API key        | (empty) | Your 17TRACK key. It never appears in the logs.                                |
| DHL API key            | (empty) | The API Key of your DHL app. It never appears in the logs.                     |
| Keep delivered parcels | 7 days  | A delivered parcel is archived after this delay (1 to 30 days).                |
| Language               | French  | Language of the statuses, of the feature names of new devices and of messages. |

The configuration actions:

- **Track a parcel**: the tracking number (spaces, dots and dashes are fine) and an optional name. The parcel is
  read at once. The same number with another name renames the parcel. Then create its device in the **Discover**
  tab.
- **Stop tracking a parcel**: by its name or number. Its device stays in Gladys: delete it from the device page.
- **Read the parcels now**: reads every parcel on the way at once, checks the keys, and shows the 17TRACK quota left
  and the DHL requests used today.

The "Track a parcel" action has no carrier or postal code: for Mondial Relay, use the widget's "Add" button.

## Quotas and reading pace

The integration reads each parcel at a pace that follows its status, never beyond the free plans:

| Status                    | Reading                                                        |
| ------------------------- | -------------------------------------------------------------- |
| Just added                | at once, then every 15 minutes for 2 hours while it is unknown |
| Out for delivery          | every 15 minutes                                               |
| In transit, problem       | every hour                                                     |
| To pick up, not found yet | every 2 hours                                                  |
| Registered                | every 3 hours                                                  |
| Delivered                 | never again                                                    |

- **17TRACK** asks the carriers itself: the first result comes a few seconds after the registration (sometimes more
  than 5 minutes), then 17TRACK goes back to the carrier only **every 6 to 12 hours** (24 hours once delivered). A
  parcel can stay "Not found yet" for several hours.
- **17TRACK quota**: only the **registration** of a number uses quota, once per parcel; the following readings are
  free and grouped (40 numbers per request, 3 requests per second at most). The free plan gives a limited number of
  registrations: according to the 17TRACK help center, 200 numbers once for accounts opened since January 2026 (100 a
  month on older accounts). The "Read the parcels now" action shows what is left.
- **"Edit" and the quota**: changing the carrier alone is free (17TRACK changes it on the registration, 5 times at
  most). Adding, changing or removing the postal code, going back to automatic detection, or a carrier change
  17TRACK refuses deletes the number on 17TRACK and registers it again: **1 number of the quota**.
- **DHL**: the free plan allows 250 requests a day and one every 5 seconds. The integration stops at 240 a day,
  spaces its requests by 5 seconds, and slows down when many DHL parcels share the day. Once the 240 requests are
  made, the DHL parcels wait for the next day (midnight UTC).

## The devices

One device per parcel, named after the parcel ("Running shoes (1Z999AA10123456784)"), to create in the **Discover**
tab. Its features, all read only:

| Feature           | Content                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| Status            | Not read yet, Not found yet, Registered, In transit, Out for delivery, To pick up, Problem, Delivered |
| Last event        | The carrier's text, as it sends it                                                                    |
| Place             | The place of the last event                                                                           |
| Event date        | Date and time of the last event                                                                       |
| Carrier           | UPS, DHL Paket, La Poste, Cainiao…                                                                    |
| Expected delivery | The date the carrier announces, if any                                                                |

A dash (—) stands for what the carrier does not say. The feature names take the language chosen when the device is
created.

When the parcel is archived, it leaves the Discover tab but its device stays in Gladys with its last values: delete
it when you no longer need it (Gladys does not let an integration delete a device).

## The widget

Add the **My parcels** widget to your dashboard. From top to bottom:

- **Four tiles**: the parcels delivered, to pick up, out for delivery and in transit. The **Tracking summary** setting
  of the widget hides them, to leave room for everything else.
- **The list**, 8 parcels at most: those to pick up, with a problem and out for delivery first, then the others. Each
  line gives "name · carrier", the date of the last event and a coloured status badge. A tap opens the details:
  carrier, number, expected delivery date, history of the events and a link to the tracking page.
- **A text line**: the parcels the list cannot show, or a refused key, a quota reached, a service that does not
  answer.
- **A "Parcels with a problem" line** with their number, only when there are some.
- **The buttons**:
  - **Add**: tracking number, delivery postal code, carrier (automatic detection, or a carrier of the list: French
    ones first, then European ones, then Amazon, UPS, FedEx and DHL Express) and an optional name. A number already
    tracked is changed with "Edit".
  - **Edit**: choose a parcel; an **Edit <name>** button then shows for 3 minutes, with its form already filled in:
    postal code, carrier, name, and the **Stop tracking this parcel** box.

Gladys limits a widget to 8 items: with the tiles, one place is left under the list. It goes, in this order, to the
"Edit <name>" button, to the text line when a key or a quota is in trouble, to the "Parcels with a problem" line,
then to the line of the parcels not shown. Without the tiles, everything shows.

A parcel whose carrier 17TRACK does not recognize has the **Not recognized** badge and the line 'Unknown carrier:
see "Edit"': choose its carrier with "Edit", it is registered again at once. Otherwise the integration tries again
24 hours later.

## Scene triggers

| Trigger                      | When                                                                                                        |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| A parcel is out for delivery | The courier has the parcel for today's round.                                                               |
| A parcel is delivered        | The carrier reports the parcel delivered (not for a parcel already delivered when added).                   |
| A parcel needs you           | The parcel waits at a pickup point or a locker, or has a problem (failed delivery, customs, delay, return). |

Each trigger can be limited to one parcel (empty: every parcel). "A parcel needs you" can also be limited to one
reason: "To pick up" or "Problem". The information passed to the scene actions: parcel name, number, carrier,
status, last event, place and tracking page (and the reason).

A trigger fires once per status change: a restart of Gladys or of the integration does not fire it again.

## Scene actions

- **Track a parcel**: adds a parcel. The number field also takes a whole text, such as the subject of an order
  confirmation mail: the first tracking number in it is used. Results: number, name, status, carrier, and "New
  parcel" (1 or 0).
- **Stop tracking a parcel**: by its name or number. Result "Removed": 1, or 0 when no parcel matches.
- **Read my parcels**: a sentence such as "You have 2 parcels on the way: Shoes, out for delivery today; Book,
  waiting to be picked up.", and the numbers of parcels on the way, out for delivery, to pick up and with a problem.

## Scene examples

- **The courier is coming**: trigger "A parcel is out for delivery", action "Send a message": "The parcel {parcel
  name} arrives today ({carrier})". Add a presence condition to warn only when nobody is home.
- **Remember the pickup point**: trigger "A parcel needs you", reason "To pick up", then a message "{parcel name} is
  waiting for you: {last event}".
- **Morning summary**: time trigger at 8 am, action "Read my parcels", then "Continue only if" parcels on the way
  > 0, and a voice announcement of the sentence.
- **Automatic tracking from your mails**: with a mail integration, pass the subject of the shipping mail to the
  "Track a parcel" action.

## Troubleshooting

- **"17TRACK refuses the API key"**: check the key (Settings → Security). If the IP allowlist is on at 17TRACK, add
  the public address of your router, or turn it off.
- **"DHL refuses the API key"**: copy the **API Key** of the app (not the "API Secret") and check that the app has
  the "Shipment Tracking - Unified" API.
- **"Mondial Relay needs the delivery postal code"**: Mondial Relay gives the tracking only with the delivery postal
  code; enter it in the form.
- **A parcel stays "Not found yet"**: the sender created the label but has not handed the parcel over yet, or 17TRACK
  has not asked the carrier yet (every 6 to 12 hours). The integration tries again, then archives the number after
  30 days.
- **A "Not recognized" parcel**: 17TRACK cannot tell the carrier. Choose it with "Edit", with the postal code if the
  carrier asks for it.
- **"17TRACK quota reached"**: there are no free registrations left on your account; the parcels already tracked
  keep being read. Remove the parcels you no longer need.
- **"DHL daily allowance used"**: the 240 requests of the day are made; the DHL parcels resume at midnight
  UTC.
- **"10 parcels are tracked already"**: the oldest delivered parcel makes room on its own; without a delivered
  parcel, remove one with "Edit".
- **The device shows nothing**: create it in the Discover tab, then wait for the next reading or use "Read the
  parcels now".
- For more details, set the log level to `debug` (variable `LOG_LEVEL=debug`): each reading is described there,
  never showing the keys.

## Limits

- DHL has not been tested on a real account yet: its answers are simulated from its documentation.
- The "Out for delivery" and "To pick up" statuses of DHL are read from the text of the event (English or German): a
  new wording can stay classified "In transit".
- The texts of the events stay in the carrier's language.
- The triggers follow the reading pace and that of 17TRACK: "out for delivery" can come several hours after the
  courier took the parcel.
- 10 parcels tracked at most. An update from 1.0 archives the parcels beyond 10 (the delivered ones, then the
  oldest): adding the number again brings one back with its history.
- UPS, FedEx and USPS have official APIs too, but they need a business account and OAuth authentication: those
  carriers go through 17TRACK.
- PostNL is not in the list: 17TRACK asks it for the country besides the postal code. The carriers that require a
  phone number are not supported.
