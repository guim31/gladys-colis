// -----------------------------------------------------------------------------
// One Gladys device, "Parcel tracking", with five counters of the tracked parcels: not
// delivered (the total, which includes the next three), out for delivery, to pick
// up, with a problem, delivered (still in the list). What scenes use, and never
// anything to delete by hand (decided with the maintainer, 2026-12-05).
//
// External id: `gladys.externalIds('summary', 'parcels')`, forever.
// Up to 1.0.x, every parcel had a device of its own
// (`gladys.externalIds('parcel', <tracking number>)`). Those created in Gladys
// stay there without new states (the SDK cannot delete a device): the
// changelog and the docs tell the user to delete them.
//
// Features: counter-sensor/integer, read only, 0 to MAX_PARCELS (min/max are
// NOT NULL in Gladys). Published with should_poll: false: the container pushes
// the counters when they change (src/tracker.js).
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { DEVICE_NAMES, NAMES, pick } from './texts.js';

export const DEVICE_TYPE = 'summary';
export const PLATFORM_ID = 'parcels';
export const FEATURES = [
  'in_progress',
  'out_for_delivery',
  'awaiting_pickup',
  'problems',
  'delivered',
];

// Tracked parcels at most.
export const MAX_PARCELS = 10;

/** External ids of the device and of its features. */
export function deviceIds(gladys) {
  const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_ID);
  return {
    device: ids.device,
    ...Object.fromEntries(FEATURES.map((key) => [key, ids.feature(key)])),
  };
}

/** The discovery payload of the device, names in `language`. */
export function buildDevice(gladys, language = 'fr') {
  const ids = deviceIds(gladys);
  const names = pick(NAMES, language);
  return {
    name: pick(DEVICE_NAMES, language),
    external_id: ids.device,
    should_poll: false,
    features: FEATURES.map((key) => ({
      name: names[key],
      external_id: ids[key],
      category: DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
      read_only: true,
      has_feedback: false,
      keep_history: true,
      min: 0,
      max: MAX_PARCELS,
    })),
  };
}
