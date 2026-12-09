// -----------------------------------------------------------------------------
// Carriers offered in the widget's "Add" form, with their 17TRACK carrier code
// (https://res.17track.net/asset/carrier/info/apicarrier.all.json) and whether
// 17TRACK needs the destination postal code to read them
// (https://res.17track.net/asset/carrier/info/additional_parameters.json:
// required for Mondial Relay, optional but useful for the others marked).
//
// Order: the carriers of the user's country first (by language), the smaller
// ones first, then the European networks, then the worldwide ones. A native
// <select> cannot be filtered: a short ordered list is the next best thing.
// -----------------------------------------------------------------------------

export const AUTO = 'auto';

export const CARRIERS = {
  vinted_go: { name: 'Vinted Go', code: 101020 },
  relais_colis: { name: 'Relais Colis', code: 100461 },
  colis_prive: { name: 'Colis Privé', code: 100027, postalCode: 'optional' },
  mondial_relay: { name: 'Mondial Relay', code: 100304, postalCode: 'required' },
  chronopost: { name: 'Chronopost', code: 100273 },
  colissimo: { name: 'Colissimo (La Poste)', code: 6051 },
  asendia: { name: 'Asendia', code: 100029, postalCode: 'optional' },
  tnt_fr: { name: 'TNT', code: 100241 },
  geodis: { name: 'Geodis', code: 100356, postalCode: 'optional' },
  gls_fr: { name: 'GLS', code: 101272, postalCode: 'optional' },
  dpd_fr: { name: 'DPD', code: 100072, postalCode: 'optional' },
  dhl_paket: { name: 'DHL Paket', code: 7041, postalCode: 'optional' },
  hermes: { name: 'Hermes', code: 100018 },
  bpost: { name: 'Bpost', code: 2061, postalCode: 'optional' },
  correos: { name: 'Correos', code: 19181 },
  amazon_fr: { name: 'Amazon', code: 101001 },
  ups: { name: 'UPS', code: 100002 },
  fedex: { name: 'FedEx', code: 100003 },
  dhl_express: { name: 'DHL Express', code: 100001 },
};

const LOCAL = {
  fr: [
    'vinted_go',
    'relais_colis',
    'colis_prive',
    'mondial_relay',
    'chronopost',
    'colissimo',
    'asendia',
    'tnt_fr',
    'geodis',
  ],
};
// PostNL is left out: 17TRACK requires its destination country besides the
// postal code, and v2.2 `register` carries a single `param`.
const EUROPE = ['gls_fr', 'dpd_fr', 'dhl_paket', 'hermes', 'bpost', 'correos'];
const WORLD = ['amazon_fr', 'ups', 'fedex', 'dhl_express'];

/** Carrier keys in the form's order for a language. */
export function carrierKeys(language) {
  const local = LOCAL[language] ?? [];
  const rest = Object.keys(CARRIERS).filter((key) => !local.includes(key));
  const ordered = [...EUROPE, ...WORLD].filter((key) => rest.includes(key));
  const others = rest.filter((key) => !ordered.includes(key));
  return [...local, ...others, ...ordered];
}

export const isCarrier = (key) => Object.hasOwn(CARRIERS, key);

// The scene triggers' carrier filter: a carrier of the list, or this.
export const OTHER_CARRIER = 'other';

/** The key of the list for a 17TRACK carrier code, or null. */
export function carrierKeyOfCode(code) {
  if (!Number.isInteger(code)) {
    return null;
  }
  return Object.keys(CARRIERS).find((key) => CARRIERS[key].code === code) ?? null;
}

/** A postal code as carriers write it: 2 to 10 letters, digits, spaces or hyphens. */
export function normalizePostalCode(value) {
  const text = typeof value === 'string' ? value.trim().toUpperCase().replace(/\s+/g, ' ') : '';
  return /^[A-Z0-9][A-Z0-9 -]{1,9}$/.test(text) ? text : null;
}
