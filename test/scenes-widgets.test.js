// -----------------------------------------------------------------------------
// The scene actions and the widget, through the SDK's fake Gladys: outputs,
// sentence, widget content validated like the core does (budget, components),
// in the four languages.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { MAX_PARCELS } from '../src/device.js';
import { ADD_ACTION, CHOOSE_ACTION, EDIT_ACTION, MAX_ITEMS } from '../src/widgets.js';
import { after, createWorld, NUMBERS, track } from './helpers/world.js';

const LANGS = ['en', 'fr', 'de', 'es'];

async function world(t, options) {
  const w = await createWorld(options);
  t.after(() => w.app.stop());
  return w;
}

test('track_parcel takes the first number of a whole text', async (t) => {
  const w = await world(t);
  const ack = await w.fake.sceneAction('track_parcel', {
    number: 'Votre commande est expédiée ! Suivi UPS : 1Z999AA10123456784.',
    name: 'Shoes',
  });
  assert.equal(ack.success, true);
  assert.deepEqual(ack.data.outputs, {
    number: '1Z999AA10123456784',
    name: 'Shoes',
    status: 'En livraison',
    carrier: 'UPS',
    added: 1,
  });
  const again = await w.fake.sceneAction('track_parcel', { number: '1Z999AA10123456784' });
  assert.equal(again.data.outputs.added, 0);
});

test('track_parcel fails, alone, on a text without a number', async (t) => {
  const w = await world(t);
  const ack = await w.fake.sceneAction('track_parcel', { number: 'Hello' });
  assert.equal(ack.success, false);
});

test('untrack_parcel says whether a parcel was removed', async (t) => {
  const w = await world(t);
  await track(w, NUMBERS.inTransit, 'Lamp');
  const found = await w.fake.sceneAction('untrack_parcel', { parcel: 'Lamp' });
  assert.deepEqual(found.data.outputs, { removed: 1, name: 'Lamp' });
  const none = await w.fake.sceneAction('untrack_parcel', { parcel: 'Lamp' });
  assert.deepEqual(none.data.outputs, { removed: 0, name: '' });
});

test('read_parcels: a sentence and the counts', async (t) => {
  const w = await world(t, { config: { language: 'fr' } });
  const empty = await w.fake.sceneAction('read_parcels', {});
  assert.equal(empty.data.outputs.text, 'Aucun colis en cours.');
  await track(w, NUMBERS.outForDelivery, 'Chaussures');
  await track(w, NUMBERS.awaitingPickup, 'Livre');
  await track(w, NUMBERS.delivered, 'Lampe');
  const ack = await w.fake.sceneAction('read_parcels', {});
  assert.deepEqual(ack.data.outputs, {
    text: "Vous avez 2 colis en cours : Livre, à retirer ; Chaussures, en cours de livraison aujourd'hui.",
    in_progress: 2,
    out_for_delivery: 1,
    awaiting_pickup: 1,
    problems: 0,
    delivered: 1,
  });
});

const listOf = (content) => content.components.find((c) => c.type === 'card-list');

test('the widget lists the parcels, what needs the user first, valid for the core', async (t) => {
  const w = await world(t);
  await track(w, NUMBERS.inTransit, 'Lamp');
  await track(w, NUMBERS.delivered, 'Book');
  await track(w, NUMBERS.dhlOutForDelivery, 'Shoes');
  for (const language of LANGS) {
    const ack = await w.fake.widgetGet('parcels', { language });
    assert.equal(ack.success, true);
    const content = ack.data.content;
    assert.deepEqual(validateWidgetContent(content), [], language);
    const list = listOf(content);
    assert.deepEqual(
      list.items.map((item) => item.title),
      ['Shoes · DHL Paket', 'Lamp · La Poste', 'Book · USPS'],
    );
    assert.ok(list.items.every((item) => item.links[0].url.startsWith('https://')));
  }
  const fr = (await w.fake.widgetGet('parcels', { language: 'fr' })).data.content;
  // The summary tiles first, coloured like the badges of the list.
  assert.deepEqual(
    fr.components.slice(0, 4).map((c) => [c.type, c.label, c.value, c.color]),
    [
      ['value', 'Livré', 1, 'success'],
      ['value', 'À retirer', 0, 'warning'],
      ['value', 'En livraison', 1, 'info'],
      ['value', 'En transit', 1, 'primary'],
    ],
  );
  assert.equal(
    fr.components.find((c) => c.type === 'status'),
    undefined,
    'no problem line without a problem',
  );
  const shoes = listOf(fr).items[0];
  assert.equal(shoes.badge.color, fr.components[2].color);
  assert.equal(shoes.badge.text, 'En livraison');
  assert.match(shoes.subtitle, /^The shipment has been loaded onto the delivery vehicle/);
  assert.match(
    shoes.description,
    /^DHL Paket · N° 00340434000000000012\nPrévu le mercredi 14 octobre/,
  );
  assert.match(shoes.description, /Historique\n14\/10\/2026 08:02 — The shipment/);
});

test('the parcels with a problem: a status line, within the budget of the core', async (t) => {
  const w = await world(t, { config: { language: 'fr' } });
  const content = async (settings) => {
    const value = (await w.fake.widgetGet('parcels', { language: 'fr', settings })).data.content;
    assert.deepEqual(validateWidgetContent(value), []);
    assert.ok(value.components.length <= 8);
    return value;
  };
  const statusOf = (value) => value.components.find((c) => c.type === 'status');
  await track(w, NUMBERS.inTransit, 'Lampe');
  await track(w, NUMBERS.problem, 'Livre');
  let widget = await content();
  assert.deepEqual(
    statusOf(widget).items.map((item) => [item.label, item.value, item.icon, item.color]),
    [['Colis à problème', 1, 'alert-triangle', 'danger']],
  );
  // "Edit <name>" takes the last place left by the tiles, then gives it back.
  await w.fake.widgetAction('parcels', CHOOSE_ACTION, {}, { values: { parcel: NUMBERS.problem } });
  widget = await content();
  assert.equal(widget.components.at(-1).action.key, EDIT_ACTION);
  assert.equal(statusOf(widget), undefined);
  widget = await content({ summary_tiles: false });
  assert.equal(statusOf(widget).items[0].value, 1);
  assert.equal(widget.components.filter((c) => c.type === 'button').length, 3);
});

test('a source in trouble outranks the problem line: the states shown are stale', async (t) => {
  const w = await world(t, { config: { dhl_key: 'refused', language: 'fr' } });
  const content = async (settings) =>
    (await w.fake.widgetGet('parcels', { language: 'fr', settings })).data.content;
  await track(w, NUMBERS.problem, 'Livre');
  await track(w, NUMBERS.dhlTransit, 'Lampe');
  let widget = await content();
  assert.deepEqual(validateWidgetContent(widget), []);
  assert.match(widget.components.at(-1).text, /DHL refuse la clé/);
  assert.equal(
    widget.components.find((c) => c.type === 'status'),
    undefined,
  );
  widget = await content({ summary_tiles: false });
  assert.deepEqual(
    widget.components.slice(-2).map((c) => c.type),
    ['text', 'status'],
  );
});

test('a carrier 17TRACK cannot tell: said on the card, chosen with Edit', async (t) => {
  const w = await world(t, { config: { language: 'fr' } });
  const number = 'RR482715396FR';
  const card = async () =>
    listOf((await w.fake.widgetGet('parcels', { language: 'fr' })).data.content).items[0];
  w.api.seventeen.undetected.add(number);
  await w.fake.widgetAction('parcels', ADD_ACTION, {}, { values: { number, name: 'Boutique' } });
  const refused = await card();
  assert.deepEqual(
    [refused.badge.text, refused.subtitle],
    ['Non reconnu', 'Transporteur inconnu : voir « Modifier »'],
  );
  w.api.seventeen.undetected.delete(number);
  await w.fake.widgetAction('parcels', CHOOSE_ACTION, {}, { values: { parcel: number } });
  await w.fake.widgetAction(
    'parcels',
    EDIT_ACTION,
    { parcel: number },
    { values: { postal_code: '', carrier: 'geodis', name: 'Boutique' } },
  );
  const register = w.api.requests.filter((r) => r.endpoint === 'register').at(-1);
  assert.equal(register.body[0].carrier, 100356); // registered again at once
  assert.notEqual((await card()).badge.text, 'Non reconnu');
});

test('the widget: empty list, too many parcels, a source problem', async (t) => {
  const w = await world(t, { config: { dhl_key: 'refused' } });
  const empty = (await w.fake.widgetGet('parcels', { language: 'fr' })).data.content;
  assert.match(empty.components[0].text, /Aucun colis suivi/);
  assert.equal(empty.components.at(-1).action.key, ADD_ACTION);
  for (let i = 0; i < MAX_PARCELS - 1; i += 1) {
    w.api.seventeen.answers[`RR00000000${i}CN`] = 'in-transit';
    await track(w, `RR00000000${i}CN`);
  }
  await track(w, NUMBERS.dhlTransit);
  const content = (await w.fake.widgetGet('parcels', { language: 'en' })).data.content;
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(listOf(content).items.length, MAX_ITEMS);
  // One line, under the list (a caption would be shown above it), and last:
  // the component the core drops first when "Edit <name>" fills the budget.
  assert.deepEqual(content.components.at(-1), {
    type: 'text',
    variant: 'body',
    text: '2 parcels not shown: 1 in transit, 1 not read yet. DHL refuses the API key: check it in the configuration.',
  });
  assert.equal(content.components.filter((c) => c.type === 'text').length, 1);
});

test('the Add form: Mondial Relay needs the postal code, sent to 17TRACK with the carrier', async (t) => {
  const w = await world(t, { config: { language: 'fr' } });
  const add = (values) => w.fake.widgetAction('parcels', ADD_ACTION, {}, { values });
  const content = (await w.fake.widgetGet('parcels', { language: 'fr' })).data.content;
  assert.deepEqual(validateWidgetContent(content), []);
  const { fields } = content.components.at(-1).action;
  assert.deepEqual(
    fields.map((field) => field.key),
    ['number', 'postal_code', 'carrier', 'name'],
  );
  assert.deepEqual(
    fields[2].options.slice(0, 5).map((option) => option.value),
    ['auto', 'vinted_go', 'relais_colis', 'colis_prive', 'mondial_relay'],
  );
  const refused = await add({ number: '48213067', carrier: 'mondial_relay' });
  // Refused, in red: a widget action shows its error as text, in the configured language.
  assert.equal(refused.success, false);
  assert.match(refused.error, /^Mondial Relay demande le code postal/);
  const ack = await add({
    number: '48213067',
    postal_code: '31000',
    carrier: 'mondial_relay',
    name: 'Commande',
  });
  assert.match(JSON.stringify(ack.data), /Commande ajouté/);
  const register = w.api.requests.find(
    (r) => r.endpoint === 'register' && r.numbers.includes('48213067'),
  );
  assert.deepEqual(register.body, [{ number: '48213067', carrier: 100304, param: '31000' }]);
  const list = (await w.fake.widgetGet('parcels', { language: 'fr' })).data.content;
  assert.equal(
    listOf(list).items[0].links[0].url,
    'https://www.mondialrelay.fr/suivi-de-colis/?numeroExpedition=48213067&codePostal=31000',
  );
});

test('the postal code goes to 17TRACK only for a chosen carrier that takes one', async (t) => {
  const w = await world(t, { config: { language: 'fr' } });
  const add = (values) => w.fake.widgetAction('parcels', ADD_ACTION, {}, { values });
  await add({ number: 'RR482715396FR', postal_code: '31000' }); // automatic detection
  await add({ number: 'RR482715397FR', postal_code: '31000', carrier: 'chronopost' });
  await add({ number: '48213067', postal_code: '31000', carrier: 'asendia' });
  const bodies = w.api.requests.filter((r) => r.endpoint === 'register').flatMap((r) => r.body);
  assert.deepEqual(bodies, [
    { number: 'RR482715396FR' },
    { number: 'RR482715397FR', carrier: 100273 },
    { number: '48213067', carrier: 100029, param: '31000' },
  ]);
});

test('a number 17TRACK already knew gets the carrier chosen in the Add form', async (t) => {
  const w = await world(t, { config: { language: 'fr' } });
  w.api.seventeen.registered.add('TBA304512786000');
  await w.fake.widgetAction(
    'parcels',
    ADD_ACTION,
    {},
    { values: { number: 'TBA304512786000', carrier: 'amazon_fr' } },
  );
  await after(w, 60_000);
  const change = w.api.requests.find((r) => r.endpoint === 'changecarrier');
  assert.deepEqual(change.body, [{ number: 'TBA304512786000', carrier_new: 101001 }]);
});

test('the 17TRACK link opens on the carrier chosen, else the one 17TRACK reads', async (t) => {
  const w = await world(t, { config: { language: 'fr' } });
  const act = (key, values, params = {}) => w.fake.widgetAction('parcels', key, params, { values });
  const linkOf = async (name) => {
    const content = (await w.fake.widgetGet('parcels', { language: 'fr' })).data.content;
    return listOf(content).items.find((item) => item.title.startsWith(name)).links[0].url;
  };
  await act(ADD_ACTION, { number: 'FR4815162342', carrier: 'amazon_fr', name: 'Mètre' });
  await track(w, NUMBERS.inTransit, 'Lampe');
  await after(w, 60_000);
  // 17TRACK found nothing for the Amazon number: the link still names Amazon.
  assert.equal(
    w.tracker.urlOf(w.tracker.parcels.get('FR4815162342')),
    'https://t.17track.net/en#nums=FR4815162342&fc=101001',
  );
  // Automatic detection: the carrier 17TRACK reads (3011 in the fixture).
  assert.equal(
    w.tracker.urlOf(w.tracker.parcels.get(NUMBERS.inTransit)),
    `https://t.17track.net/en#nums=${NUMBERS.inTransit}&fc=3011`,
  );
  // A carrier chosen with "Edit" wins over the saved link.
  await act(CHOOSE_ACTION, { parcel: NUMBERS.inTransit });
  await act(EDIT_ACTION, { name: 'Lampe', carrier: 'colis_prive' }, { parcel: NUMBERS.inTransit });
  await after(w, 60_000);
  assert.equal(
    w.tracker.urlOf(w.tracker.parcels.get(NUMBERS.inTransit)),
    `https://t.17track.net/en#nums=${NUMBERS.inTransit}&fc=100027`,
  );
  // The widget's card carries that same link.
  assert.match(await linkOf('Lampe'), /&fc=100027$/);
  assert.match(await linkOf('Mètre'), /&fc=101001$/);
});

test('Edit keeps the status: the scene trigger of the status does not fire again', async (t) => {
  const w = await world(t, { config: { language: 'fr' } });
  const act = (key, values, params = {}) => w.fake.widgetAction('parcels', key, params, { values });
  await track(w, NUMBERS.outForDelivery, 'Shoes');
  const fired = () => w.fake.sceneEvents.filter((e) => e.key === 'parcel_out_for_delivery');
  assert.equal(fired().length, 1);
  const edit = async (values) => {
    await act(CHOOSE_ACTION, { parcel: NUMBERS.outForDelivery });
    await act(EDIT_ACTION, { name: 'Shoes', ...values }, { parcel: NUMBERS.outForDelivery });
    assert.equal(w.tracker.parcels.get(NUMBERS.outForDelivery).status, 'out_for_delivery');
  };
  await edit({ carrier: 'colis_prive' }); // changecarrier
  await edit({ carrier: 'colis_prive', postal_code: '31000' }); // registered again
  assert.ok(w.api.requests.some((r) => r.endpoint === 'changecarrier'));
  assert.ok(w.api.requests.some((r) => r.endpoint === 'deletetrack'));
  await after(w, 60 * 60_000);
  assert.equal(fired().length, 1);
});

test('Edit: a postal code 17TRACK does not get registers nothing again', async (t) => {
  const w = await world(t, { config: { language: 'fr' } });
  const act = (key, values, params = {}) => w.fake.widgetAction('parcels', key, params, { values });
  await track(w, NUMBERS.inTransit, 'Shoes');
  const onSeventeen = () =>
    w.api.requests
      .filter((r) => ['register', 'deletetrack', 'changecarrier'].includes(r.endpoint))
      .map((r) => r.endpoint);
  const before = onSeventeen().length;
  const edit = async (values) => {
    await act(CHOOSE_ACTION, { parcel: NUMBERS.inTransit });
    return act(EDIT_ACTION, { name: 'Shoes', ...values }, { parcel: NUMBERS.inTransit });
  };
  const ack = await edit({ postal_code: '31000' }); // automatic detection
  assert.match(JSON.stringify(ack.data), /Shoes modifié/);
  assert.equal(w.tracker.parcels.get(NUMBERS.inTransit).postalCode, '31000');
  await edit({ carrier: 'chronopost', postal_code: '31000' }); // the carrier only
  await edit({ carrier: 'chronopost', postal_code: '75001' }); // Chronopost takes none
  await edit({ carrier: 'chronopost' });
  assert.deepEqual(onSeventeen().slice(before), ['changecarrier']);
  assert.equal(w.tracker.parcels.get(NUMBERS.inTransit).postalCode, null);
});

test('the widget is refreshed when a parcel changes', async (t) => {
  const w = await world(t);
  await track(w, NUMBERS.inTransit);
  await new Promise((resolve) => setImmediate(resolve));
  const before = w.fake.widgetRefreshes.length;
  assert.ok(before > 0);
  w.api.seventeen.answers[NUMBERS.inTransit] = 'out-for-delivery';
  await after(w, 60 * 60_000);
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(w.fake.widgetRefreshes.length > before);
});

test('Add only adds; Edit is a choice then a pre-filled form; Delete', async (t) => {
  const w = await world(t, { config: { language: 'fr' } });
  const act = (key, values, params = {}) => w.fake.widgetAction('parcels', key, params, { values });
  const content = async (settings) => {
    const value = (await w.fake.widgetGet('parcels', { language: 'fr', settings })).data.content;
    assert.deepEqual(validateWidgetContent(value), []);
    return value;
  };
  await act(ADD_ACTION, { number: '48213067', postal_code: '31000', carrier: 'mondial_relay' });
  const twice = await act(ADD_ACTION, { number: '48213067', name: 'Autre' });
  assert.equal(twice.success, false);
  assert.match(twice.error, /déjà suivi : utilisez « Modifier »/);
  let widget = await content();
  assert.equal(listOf(widget).items[0].title, '48213067 · Mondial Relay');
  const keys = () => widget.components.filter((c) => c.type === 'button').map((c) => c.action.key);
  // Deleting is the box of the "Edit <name>" form, with or without the tiles.
  assert.deepEqual(keys(), [ADD_ACTION, CHOOSE_ACTION]);
  widget = await content({ summary_tiles: false });
  assert.equal(widget.components[0].type, 'card-list');
  assert.deepEqual(keys(), [ADD_ACTION, CHOOSE_ACTION]);

  const chosen = await act(CHOOSE_ACTION, { parcel: '48213067' });
  assert.match(JSON.stringify(chosen.data), /Touchez « Modifier 48213067 »/);
  widget = await content();
  assert.deepEqual(keys(), [ADD_ACTION, CHOOSE_ACTION, EDIT_ACTION]);
  const form = widget.components.at(-1);
  assert.deepEqual(form.action.params, { parcel: '48213067' });
  assert.deepEqual(
    form.action.fields.map((field) => [field.key, field.default]),
    [
      ['postal_code', '31000'],
      ['carrier', 'mondial_relay'],
      ['name', '48213067'],
      ['remove', false],
    ],
  );
  // Closed without sending it: the core does not say so, the choice expires.
  w.clock.advance(3 * 60_000);
  widget = await content();
  assert.deepEqual(keys(), [ADD_ACTION, CHOOSE_ACTION]);
  await act(CHOOSE_ACTION, { parcel: '48213067' });

  // "Add" sent: the parcel chosen for "Edit <name>" is forgotten too.
  await act(ADD_ACTION, { number: 'RR123456785FR', name: 'Livre' });
  widget = await content();
  assert.deepEqual(keys(), [ADD_ACTION, CHOOSE_ACTION]);
  await act(CHOOSE_ACTION, { parcel: '48213067' });

  const values = { postal_code: '31000', carrier: 'mondial_relay', name: '48213067' };
  const same = await act(EDIT_ACTION, values, { parcel: '48213067' });
  assert.match(JSON.stringify(same.data), /Rien à modifier/);
  widget = await content();
  assert.equal(keys().length, 2); // the pre-filled form leaves after the edit

  const registers = () => w.api.requests.filter((r) => r.endpoint === 'register').length;
  const before = registers();
  const edited = await act(
    EDIT_ACTION,
    { postal_code: '75011', carrier: 'mondial_relay', name: 'Lampe' },
    { parcel: '48213067' },
  );
  assert.match(JSON.stringify(edited.data), /Lampe modifié/);
  assert.equal(registers(), before + 1); // registered again with the new postal code
  widget = await content();
  assert.ok(listOf(widget).items.some((item) => item.title === 'Lampe · Mondial Relay'));

  // The carrier alone: changed on the registration, no quota spent.
  const edit = (carrier) =>
    act(EDIT_ACTION, { postal_code: '75011', carrier, name: 'Lampe' }, { parcel: '48213067' });
  await edit('colis_prive');
  const change = w.api.requests.filter((r) => r.endpoint === 'changecarrier').at(-1);
  assert.deepEqual(change.body, [{ number: '48213067', carrier_new: 100027 }]);
  assert.equal(registers(), before + 1);
  // Refused (5 changes already): deleted and registered again.
  w.api.seventeen.refuseCarrierChange = true;
  await edit('gls_fr');
  assert.equal(registers(), before + 2);
  const last = w.api.requests.filter((r) => r.endpoint === 'register').at(-1);
  assert.deepEqual(last.body, [{ number: '48213067', carrier: 101272, param: '75011' }]);

  await act(CHOOSE_ACTION, { parcel: '48213067' });
  const stopped = await act(
    EDIT_ACTION,
    { postal_code: '', carrier: 'auto', name: 'Ignoré', remove: true },
    { parcel: '48213067' },
  );
  assert.match(JSON.stringify(stopped.data), /Lampe n'est plus suivi/);
  widget = await content();
  assert.deepEqual(keys(), [ADD_ACTION, CHOOSE_ACTION]);
  assert.deepEqual(
    listOf(widget).items.map((item) => item.title),
    ['Livre'],
  );
});
