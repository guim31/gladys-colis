// -----------------------------------------------------------------------------
// The scene triggers beyond a status reached (departure, days at a pickup
// point, stall, delivery due today, a source in trouble), the carrier filter
// of every parcel trigger, and the carrier and postal code of "Track a parcel".
// Every event fired is checked against its declaration in the manifest.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DHL_DAILY_BUDGET } from '../src/tracker.js';
import {
  after,
  createApi,
  createClock,
  createWorld,
  fixture,
  NUMBERS,
  track,
} from './helpers/world.js';

const manifest = JSON.parse(
  readFileSync(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

async function world(t, options = {}) {
  const w = await createWorld(options);
  t.after(() => w.app.stop());
  return w;
}

const fired = (w, key) => w.fake.sceneEvents.filter((event) => event.key === key);
const names = (w, key) => fired(w, key).map((event) => event.data.name);

/** Declared keys only, of the declared types, filter values among the options. */
function assertDeclared(events) {
  for (const event of events) {
    const trigger = manifest.scene_triggers.find((entry) => entry.key === event.key);
    assert.ok(trigger, `${event.key} is declared`);
    const fields = trigger.fields ?? [];
    const variables = trigger.variables ?? [];
    assert.deepEqual(
      Object.keys(event.data).sort(),
      [...new Set([...fields, ...variables].map((entry) => entry.key))].sort(),
      `${event.key} sends its declared keys, and only those`,
    );
    for (const variable of variables) {
      assert.equal(typeof event.data[variable.key], variable.type, `${event.key}.${variable.key}`);
    }
    for (const field of fields) {
      const options = field.options.map((option) => option.value);
      assert.ok(
        options.includes(String(event.data[field.key])),
        `${event.key}.${field.key}: ${event.data[field.key]} is an option`,
      );
    }
  }
}

test('the parcel triggers carry the carrier: chosen, known to 17TRACK, or "other"', async (t) => {
  const w = await world(t, { config: { dhl_key: '' } });
  await w.fake.widgetAction(
    'parcels',
    'add_parcel',
    {},
    { values: { number: '48213067', carrier: 'chronopost', name: 'Chosen' } },
  );
  w.api.seventeen.answers.RR482715396FR = { fixture: 'in-transit', carrier: 100304 };
  await track(w, 'RR482715396FR', 'Known');
  await track(w, NUMBERS.inTransit, 'Other');
  w.api.seventeen.answers['48213067'] = 'out-for-delivery';
  w.api.seventeen.answers.RR482715396FR = { fixture: 'out-for-delivery', carrier: 100304 };
  // 3011 is no carrier of the list (the out-for-delivery fixture says UPS).
  w.api.seventeen.answers[NUMBERS.inTransit] = { fixture: 'out-for-delivery', carrier: 3011 };
  await after(w, HOUR);
  assert.deepEqual(
    fired(w, 'parcel_out_for_delivery').map((event) => [event.data.name, event.data.carrier_key]),
    [
      ['Chosen', 'chronopost'],
      ['Known', 'mondial_relay'],
      ['Other', 'other'],
    ],
  );
  assertDeclared(w.fake.sceneEvents);
});

test('"A parcel needs you" gives the reason in words besides its code', async (t) => {
  const w = await world(t, { config: { dhl_key: '' } });
  await track(w, NUMBERS.inTransit, 'Book');
  w.api.seventeen.answers[NUMBERS.inTransit] = 'awaiting-pickup';
  await after(w, HOUR);
  const [event] = fired(w, 'parcel_needs_attention');
  assert.deepEqual([event.data.reason, event.data.reason_text], ['awaiting_pickup', 'À retirer']);
  assertDeclared(w.fake.sceneEvents);
});

test('"A parcel is shipped": seen announced, then in transit; never for one already on its way', async (t) => {
  const w = await world(t, { config: { dhl_key: '' } });
  w.api.seventeen.answers.RR482715397FR = { fixture: 'in-transit', status: 'InfoReceived' };
  await track(w, 'RR482715397FR', 'Jacket');
  await track(w, 'TBA304512786000', 'Cable'); // not known yet to 17TRACK
  assert.equal(w.tracker.parcels.get('RR482715397FR').status, 'info_received');
  assert.equal(w.tracker.parcels.get('TBA304512786000').status, 'not_found');
  assert.deepEqual(names(w, 'parcel_shipped'), []);
  // The cable left before it was added (its event is older): not news.
  w.api.seventeen.answers.TBA304512786000 = 'in-transit';
  w.api.seventeen.answers.RR482715397FR = {
    fixture: 'in-transit',
    time: '2026-10-14T10:00:00Z',
    text: 'Colis pris en charge',
  };
  await after(w, 3 * HOUR);
  assert.equal(w.tracker.parcels.get('TBA304512786000').status, 'in_transit');
  assert.deepEqual(names(w, 'parcel_shipped'), ['Jacket']);
  await after(w, HOUR);
  assert.deepEqual(names(w, 'parcel_shipped'), ['Jacket'], 'once');
  assertDeclared(w.fake.sceneEvents);
});

test('"A parcel waits to be picked up": 3, 5 then 7 days, once each, even across a restart', async (t) => {
  const api = createApi();
  const clock = createClock();
  const first = await createWorld({ api, clock, config: { dhl_key: '' } });
  await track(first, NUMBERS.awaitingPickup, 'Shoes');
  const days = (w) => fired(w, 'parcel_waiting_pickup').map((event) => event.data.days);
  await after(first, 3 * DAY - HOUR);
  assert.deepEqual(days(first), []);
  await after(first, HOUR);
  assert.deepEqual(days(first), [3]);
  await after(first, 2 * DAY);
  assert.deepEqual(days(first), [3, 5]);
  assertDeclared(first.fake.sceneEvents);
  await first.app.stop();
  const second = await world(t, { api, clock, dataDir: first.dataDir, config: { dhl_key: '' } });
  await after(second, HOUR);
  assert.deepEqual(days(second), [], 'a restart says nothing again');
  await after(second, 2 * DAY);
  assert.deepEqual(days(second), [7]);
  await after(second, 3 * DAY);
  assert.deepEqual(days(second), [7], 'nothing after 7 days');
  assertDeclared(second.fake.sceneEvents);
});

test('"A parcel no longer moves": 5 days without an event, once per event', async (t) => {
  const w = await world(t, { config: { dhl_key: '' } });
  // In-transit fixture: last event on 2026-10-13 04:41 UTC; the clock starts on the 14th.
  w.api.seventeen.answers[NUMBERS.inTransit] = { fixture: 'in-transit', estimate: null };
  await track(w, NUMBERS.inTransit, 'Lamp');
  await after(w, 3 * DAY);
  assert.deepEqual(names(w, 'parcel_stalled'), []);
  await after(w, DAY);
  assert.deepEqual(
    fired(w, 'parcel_stalled').map((event) => [event.data.name, event.data.days]),
    [['Lamp', 5]],
  );
  await after(w, DAY);
  assert.equal(fired(w, 'parcel_stalled').length, 1, 'once for this event');
  w.api.seventeen.answers[NUMBERS.inTransit] = {
    fixture: 'in-transit',
    estimate: null,
    time: '2026-10-19T08:00:00Z',
    text: 'Arrivé au centre de tri',
  };
  await after(w, HOUR);
  await after(w, 5 * DAY);
  assert.equal(fired(w, 'parcel_stalled').length, 2, 'again after a new event');
  assertDeclared(w.fake.sceneEvents);
});

test('"A parcel no longer moves" needs a recent reading: not for a parcel no source reads', async (t) => {
  const w = await world(t, { config: { dhl_key: '' } });
  w.api.seventeen.answers[NUMBERS.inTransit] = { fixture: 'in-transit', estimate: null };
  await track(w, NUMBERS.inTransit, 'Lamp');
  // The key is refused from now on: the parcel is not read any more, its last
  // event may be out of date.
  w.api.seventeen.failAll = { status: 401, body: fixture('17track', 'error-401') };
  await after(w, HOUR);
  await after(w, 5 * DAY);
  assert.deepEqual(names(w, 'parcel_stalled'), []);
});

test('"A delivery is expected today": once, from 7 am, for a parcel on its way', async (t) => {
  const w = await world(t, { config: { dhl_key: '' } });
  const estimate = '2026-10-15T12:00:00Z';
  w.api.seventeen.answers[NUMBERS.inTransit] = { fixture: 'in-transit', estimate };
  w.api.seventeen.answers[NUMBERS.outForDelivery] = { fixture: 'out-for-delivery', estimate };
  await track(w, NUMBERS.inTransit, 'Lamp');
  await track(w, NUMBERS.outForDelivery, 'Shoes'); // said by its own trigger
  // Clock: 2026-10-14 08:00 UTC. 03:00 UTC on the 15th is before 7 am in
  // Paris and in UTC; 10:00 UTC is after it in both.
  await after(w, 19 * HOUR);
  assert.deepEqual(names(w, 'parcel_due_today'), []);
  await after(w, 7 * HOUR);
  assert.deepEqual(names(w, 'parcel_due_today'), ['Lamp']);
  await after(w, HOUR);
  await after(w, DAY);
  assert.deepEqual(names(w, 'parcel_due_today'), ['Lamp'], 'once, that day only');
  assertDeclared(w.fake.sceneEvents);
});

test('"A delivery is expected today" is the day the carrier wrote, east of Gladys', async (t) => {
  // Midnight of the 15th in UTC+8 is the 14th at 6 pm in Paris.
  const w = await world(t, { config: { dhl_key: '' } });
  const estimate = '2026-10-15T00:00:00+08:00';
  w.api.seventeen.answers[NUMBERS.inTransit] = { fixture: 'in-transit', estimate };
  await track(w, NUMBERS.inTransit, 'Lamp');
  await after(w, 12 * HOUR);
  assert.deepEqual(names(w, 'parcel_due_today'), [], 'not the day before');
  await after(w, 12 * HOUR); // the 15th, 10 am in Paris
  assert.deepEqual(names(w, 'parcel_due_today'), ['Lamp']);
});

test('"A delivery is expected today" is the day DHL wrote, west of Gladys', async (t) => {
  // Gladys in Martinique (UTC-4): DHL's "2026-10-15T00:00:00Z" is there the
  // 14th at 8 pm.
  const zone = process.env.TZ;
  process.env.TZ = 'America/Martinique';
  t.after(() => {
    process.env.TZ = zone;
  });
  const w = await world(t);
  await track(w, NUMBERS.dhlTransit, 'Desk');
  await after(w, 4 * HOUR); // the 14th, 8 am in Martinique
  await after(w, 16 * HOUR); // the 15th, midnight
  assert.deepEqual(names(w, 'parcel_due_today'), [], 'not the day before');
  await after(w, 8 * HOUR); // the 15th, 8 am
  assert.deepEqual(names(w, 'parcel_due_today'), ['Desk']);
});

test('"A key or a quota is in trouble" is said again after a restart only for a new key', async (t) => {
  const api = createApi();
  const clock = createClock();
  const config = { dhl_key: '', seventeentrack_key: 'nope' };
  const problems = (w) => fired(w, 'source_problem').map((event) => event.data.problem);
  const first = await createWorld({ api, clock, config });
  await track(first, NUMBERS.inTransit);
  await after(first, HOUR);
  assert.deepEqual(problems(first), ['invalid_key']);
  await first.app.stop();
  const second = await createWorld({ api, clock, config, dataDir: first.dataDir });
  await after(second, HOUR);
  assert.deepEqual(problems(second), [], 'a restart says nothing again');
  await second.app.stop();
  const third = await world(t, {
    api,
    clock,
    config: { ...config, seventeentrack_key: 'still-wrong' },
    dataDir: first.dataDir,
  });
  await after(third, HOUR);
  assert.deepEqual(problems(third), ['invalid_key'], 'a new key is checked anew');

  const low = createApi();
  low.seventeen.quotaLeft = 10;
  const before = await createWorld({ api: low, clock, config: { dhl_key: '' } });
  await track(before, NUMBERS.inTransit);
  assert.deepEqual(problems(before), ['quota_low']);
  await before.app.stop();
  const restarted = await world(t, {
    api: low,
    clock,
    config: { dhl_key: '' },
    dataDir: before.dataDir,
  });
  await track(restarted, NUMBERS.awaitingPickup);
  assert.deepEqual(problems(restarted), [], 'still low: said once');
});

test('"A key or a quota is in trouble": refused key, quota running low, DHL day used', async (t) => {
  const refused = await world(t, { config: { dhl_key: '', seventeentrack_key: 'nope' } });
  await track(refused, NUMBERS.inTransit);
  await after(refused, HOUR);
  assert.deepEqual(
    fired(refused, 'source_problem').map((event) => [event.data.source, event.data.problem]),
    [['17track', 'invalid_key']],
  );
  assertDeclared(refused.fake.sceneEvents);

  const low = await world(t, { config: { dhl_key: '' } });
  low.api.seventeen.quotaLeft = 10;
  await track(low, NUMBERS.inTransit);
  await track(low, NUMBERS.awaitingPickup);
  const [lowEvent, ...others] = fired(low, 'source_problem');
  assert.deepEqual(others, [], 'said once');
  assert.deepEqual(
    [lowEvent.data.problem, lowEvent.data.problem_text],
    ['quota_low', 'Quota presque épuisé'],
  );
  assert.match(lowEvent.data.message, /9 enregistrements restants/);
  assertDeclared(low.fake.sceneEvents);

  const dhl = await world(t);
  dhl.tracker.dhlUsage = { day: '2026-10-14', count: DHL_DAILY_BUDGET };
  await track(dhl, NUMBERS.dhlTransit);
  assert.deepEqual(
    fired(dhl, 'source_problem').map((event) => [event.data.source, event.data.problem]),
    [['dhl', 'budget']],
  );
  assertDeclared(dhl.fake.sceneEvents);
});

test('"Track a parcel" takes the carrier and the postal code, checked like the widget', async (t) => {
  const w = await world(t, { config: { dhl_key: '' } });
  const refused = await w.fake.sceneAction('track_parcel', {
    number: 'Votre colis 48213067',
    carrier: 'mondial_relay',
  });
  assert.equal(refused.success, false);
  const ack = await w.fake.sceneAction('track_parcel', {
    number: 'Votre colis 48213067',
    carrier: 'mondial_relay',
    postal_code: '31000',
    name: 'Order',
  });
  assert.equal(ack.success, true);
  const register = w.api.requests.find(
    (request) => request.endpoint === 'register' && request.numbers.includes('48213067'),
  );
  assert.deepEqual(register.body, [{ number: '48213067', carrier: 100304, param: '31000' }]);
  const auto = await w.fake.sceneAction('track_parcel', {
    number: NUMBERS.inTransit,
    carrier: 'auto',
  });
  assert.equal(auto.success, true);
  assert.equal(w.tracker.parcels.get(NUMBERS.inTransit).carrierKey, null);
});
