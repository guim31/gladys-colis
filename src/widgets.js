// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`, Gladys 5.1+): `parcels`, "My parcels",
// a small parcel app on the dashboard.
//
// A card list of the tracked parcels, what needs the user first (out for
// delivery, to pick up, problem), then the others: name, last event (the
// carrier's own text) and its date, a status badge; a tap opens the details
// (carrier, number, expected date, the unified history) with a link to the
// tracking page. Above it, four summary tiles (a widget setting); under it, a
// status line when parcels have a problem and one text line (the parcels not
// shown, what keeps a source from reading). Budget of the core: 8 components.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import {
  CONNECTION,
  editLabel,
  ERRORS,
  HIDDEN_PHRASES,
  MESSAGES,
  pick,
  STATUS_LABELS,
  WIDGET_PHRASES,
  WIDGET_TEXT,
} from './texts.js';
import { AUTO, CARRIERS, carrierKeys } from './carriers.js';
import { DISPLAY_ORDER } from './status.js';
import { inAllLanguages, WIDGET_KEY } from './tracker.js';

const LANGS = ['en', 'fr', 'de', 'es'];

export const ADD_ACTION = 'add_parcel';
export const CHOOSE_ACTION = 'choose_parcel';
export const EDIT_ACTION = 'edit_parcel';

/** A text of the widget in `language`. */
const say = (key, language) => pick(WIDGET_TEXT[key], language);
// The texts of a form (labels, descriptions, placeholders, option labels) go
// through the core's config field validator: a multi-language object, never a
// plain string, or the core drops the whole button.
const textOf = (key) => ({ ...WIDGET_TEXT[key] });
const sameInEvery = (text) => Object.fromEntries(LANGS.map((language) => [language, text]));

/** "2 colis non affichés : 1 en transit, 1 livré." */
export function hiddenSummary(parcels, language = 'en') {
  const phrases = pick(HIDDEN_PHRASES, language);
  const parts = DISPLAY_ORDER.map((status) => {
    const count = parcels.filter((parcel) => parcel.status === status).length;
    return count === 0 ? null : `${count} ${phrases[status][count > 1 ? 1 : 0]}`;
  }).filter(Boolean);
  return pick(WIDGET_PHRASES, language).hidden({ count: parcels.length, phrase: parts.join(', ') });
}

/** The carrier the list shows next to the parcel: 17TRACK's, else the user's. */
const carrierOf = (parcel) => parcel.carrier ?? CARRIERS[parcel.carrierKey]?.name ?? null;

/** A choice among the tracked parcels, the first one preselected. */
const parcelField = (parcels) => ({
  key: 'parcel',
  type: 'select',
  required: true,
  default: parcels[0].number,
  label: textOf('parcel'),
  options: parcels.map((parcel) => ({
    value: parcel.number,
    label: sameInEvery(
      truncate(
        parcel.name === parcel.number ? parcel.number : `${parcel.name} (${parcel.number})`,
        40,
      ),
    ),
  })),
});

const carrierField = (language, current) => ({
  key: 'carrier',
  type: 'select',
  required: false,
  default: current ?? AUTO,
  label: textOf('carrier'),
  options: [
    { value: AUTO, label: textOf('auto_detect') },
    ...carrierKeys(language).map((key) => ({ value: key, label: sameInEvery(CARRIERS[key].name) })),
  ],
});

/** "Edit", first step: choose the parcel. */
export const chooseButton = (parcels, language) => ({
  type: 'button',
  label: say('edit', language),
  icon: 'edit-2',
  action: { key: CHOOSE_ACTION, fields: [parcelField(parcels)] },
});

/** "Edit <name>", second step: the chosen parcel's values, pre-filled. */
export function editButton(parcel, language) {
  const postal = {
    key: 'postal_code',
    type: 'string',
    required: false,
    label: textOf('postal_code'),
    placeholder: textOf('postal_placeholder'),
  };
  if (parcel.postalCode) {
    postal.default = parcel.postalCode;
  }
  return {
    type: 'button',
    label: editLabel(parcel.name, language),
    icon: 'edit-3',
    action: {
      key: EDIT_ACTION,
      params: { parcel: parcel.number },
      fields: [
        postal,
        carrierField(language, parcel.carrierKey),
        {
          key: 'name',
          type: 'string',
          required: false,
          default: parcel.name,
          label: textOf('name'),
        },
        {
          key: 'remove',
          type: 'boolean',
          required: false,
          default: false,
          label: textOf('stop_tracking'),
        },
      ],
    },
  };
}

// Four statuses, with the colours of their badges. The parcels with a problem
// are a status line instead, shown only when there are some.
const TILES = [
  { status: 'delivered', icon: 'check-circle' },
  { status: 'awaiting_pickup', icon: 'map-pin' },
  { status: 'out_for_delivery', icon: 'truck' },
  { status: 'in_transit', icon: 'send' },
];

/** "Tracking summary" setting: how many parcels in each status that calls for the user. */
export const summaryTiles = (parcels, language) =>
  TILES.map(({ status, icon }) => ({
    type: 'value',
    label: pick(STATUS_LABELS, language)[status],
    value: parcels.filter((parcel) => parcel.status === status).length,
    icon,
    color: BADGE_COLORS[status],
  }));

/** The status line of the parcels with a problem, null when there is none. */
export function problemStatus(parcels, language) {
  const count = parcels.filter((parcel) => parcel.status === 'problem').length;
  if (count === 0) {
    return null;
  }
  return {
    type: 'status',
    items: [
      {
        label: say('problem_line', language),
        value: count,
        icon: 'alert-triangle',
        color: BADGE_COLORS.problem,
      },
    ],
  };
}

/** The widget setting, on unless switched off (absent in older dashboards). */
export const showsTiles = (settings) =>
  settings?.summary_tiles !== false && settings?.summary_tiles !== 'false';

/** The "Add" button and its form (Gladys 5.2+): number, postal code, carrier, name. */
export function addButton(language) {
  return {
    type: 'button',
    label: say('add', language),
    icon: 'plus',
    action: {
      key: ADD_ACTION,
      fields: [
        {
          key: 'number',
          type: 'string',
          required: true,
          label: textOf('number_field'),
          placeholder: textOf('number_placeholder'),
        },
        {
          key: 'postal_code',
          type: 'string',
          required: false,
          label: textOf('postal_code'),
          description: textOf('postal_hint'),
          placeholder: textOf('postal_placeholder'),
        },
        carrierField(language, null),
        {
          key: 'name',
          type: 'string',
          required: false,
          label: textOf('name_optional'),
          placeholder: textOf('name_placeholder'),
        },
      ],
    },
  };
}

export const MAX_ITEMS = 8;
// Components per widget, the budget of the core.
export const MAX_COMPONENTS = 8;
export const TTL_SECONDS = 300;
const MAX_SUBTITLE = 60;
const MAX_HISTORY = 8;

export const BADGE_COLORS = {
  pending: WIDGET_COLORS.NEUTRAL,
  not_found: WIDGET_COLORS.NEUTRAL,
  info_received: WIDGET_COLORS.NEUTRAL,
  in_transit: WIDGET_COLORS.PRIMARY,
  out_for_delivery: WIDGET_COLORS.INFO,
  awaiting_pickup: WIDGET_COLORS.WARNING,
  problem: WIDGET_COLORS.DANGER,
  delivered: WIDGET_COLORS.SUCCESS,
};

const truncate = (text, max) => (text.length <= max ? text : `${text.slice(0, max - 1)}…`);

/** A date in the user's language and the time zone of Gladys (TZ). */
export function formatDate(iso, language, withTime = false) {
  const date = new Date(iso ?? '');
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const options = withTime
    ? { dateStyle: 'short', timeStyle: 'short' }
    : { weekday: 'long', day: 'numeric', month: 'long' };
  return new Intl.DateTimeFormat(language, options).format(date);
}

function description(parcel, language) {
  const carrierName = carrierOf(parcel);
  const carrier = carrierName ? `${carrierName} · ` : '';
  const lines = [`${carrier}${pick(WIDGET_TEXT.number, language)} ${parcel.number}`];
  if (parcel.status === 'delivered' && parcel.lastEvent?.date) {
    lines.push(
      `${pick(WIDGET_TEXT.delivered_on, language)} ${formatDate(parcel.lastEvent.date, language)}`,
    );
  } else if (parcel.estimatedDate && parcel.status !== 'delivered') {
    lines.push(
      `${pick(WIDGET_TEXT.expected, language)} ${formatDate(parcel.estimatedDate, language)}`,
    );
  }
  const history = parcel.events.slice(0, MAX_HISTORY);
  if (history.length > 0) {
    lines.push('', pick(WIDGET_TEXT.history, language));
    for (const event of history) {
      const when = event.date ? `${formatDate(event.date, language, true)} — ` : '';
      const where = event.location ? ` (${event.location})` : '';
      lines.push(`${when}${event.text}${where}`);
    }
  }
  return truncate(lines.join('\n'), 2000);
}

/** One card of the list. */
export function cardOf(tracker, parcel, language) {
  const labels = pick(STATUS_LABELS, language);
  const item = {
    title: truncate(carrierOf(parcel) ? `${parcel.name} · ${carrierOf(parcel)}` : parcel.name, 60),
    badge: { text: labels[parcel.status] ?? labels.in_transit, color: BADGE_COLORS[parcel.status] },
    description: description(parcel, language),
    links: [{ url: tracker.urlOf(parcel), label: pick(WIDGET_TEXT.link, language) }],
  };
  if (parcel.lastEvent?.text) {
    const where = parcel.lastEvent.location ? ` — ${parcel.lastEvent.location}` : '';
    item.subtitle = truncate(`${parcel.lastEvent.text}${where}`, MAX_SUBTITLE);
  }
  if (parcel.lastEvent?.date) {
    item.date = parcel.lastEvent.date;
  }
  if (parcel.carrierUnknown && !parcel.lastEvent) {
    // 17TRACK refused it, the integration tries again only 24 h later.
    item.badge = { text: say('unknown_badge', language), color: WIDGET_COLORS.WARNING };
    // One line, cut with "…" when too long: short enough for a narrow widget.
    item.subtitle = say('unknown_line', language);
  }
  return item;
}

/** What keeps the parcels from being read, if anything (one caption). */
function warning(tracker, language) {
  if (!tracker.config.dhlKey && !tracker.config.seventeenTrackKey) {
    return pick(CONNECTION.noKey, language);
  }
  return tracker
    .problems()
    .map((problem) => pick(ERRORS, language)[problem.kind]({ source: problem.source }))
    .join(' ');
}

export const WIDGETS = {
  [WIDGET_KEY]: {
    async get(tracker, { language = 'en', settings } = {}) {
      const parcels = tracker.sortedParcels();
      // A refused key or a used-up quota: what the widget shows is stale.
      const sourceWarning = warning(tracker, language);
      const button = addButton(language);
      if (parcels.length === 0) {
        const empty = say('empty', language);
        return {
          ttl_seconds: TTL_SECONDS,
          components: [
            {
              type: 'text',
              variant: 'body',
              text: truncate(sourceWarning ? `${empty} ${sourceWarning}` : empty, 300),
            },
            button,
          ],
        };
      }
      const tiles = showsTiles(settings);
      const listed = parcels.slice(0, 10);
      const editing = tracker.editingParcel();
      const lines = [];
      if (parcels.length > MAX_ITEMS) {
        lines.push(hiddenSummary(parcels.slice(MAX_ITEMS), language));
      }
      if (sourceWarning) {
        lines.push(sourceWarning);
      }
      const textLine =
        lines.length > 0
          ? { type: 'text', variant: 'body', text: truncate(lines.join(' '), 300) }
          : null;
      // Budget of the core: 8 components. With the tiles one place is left,
      // taken in this order: "Edit <name>" (its open form would close
      // otherwise), the text line when a source is in trouble, the problem
      // line, the text line of the parcels not shown. The core places them
      // itself (text line, then problem line, under the list). Deleting is
      // the box of the "Edit <name>" form.
      const components = [
        ...(tiles ? summaryTiles(parcels, language) : []),
        {
          type: 'card-list',
          display: 'list',
          items: parcels.slice(0, MAX_ITEMS).map((parcel) => cardOf(tracker, parcel, language)),
        },
        button,
        chooseButton(listed, language),
        editing ? editButton(editing, language) : null,
        sourceWarning ? textLine : null,
        problemStatus(parcels, language),
        sourceWarning ? null : textLine,
      ]
        .filter(Boolean)
        .slice(0, MAX_COMPONENTS);
      return { ttl_seconds: TTL_SECONDS, components };
    },

    async action(tracker, actionKey, params = {}, { values } = {}) {
      const handlers = {
        [ADD_ACTION]: () => tracker.addFromWidget(values),
        [CHOOSE_ACTION]: () => tracker.chooseForEdit(values),
        [EDIT_ACTION]: () => tracker.editFromWidget(params, values),
      };
      if (!handlers[actionKey]) {
        return undefined;
      }
      if (!values) {
        // A core older than 5.2 runs the button without its form.
        return inAllLanguages((l) => MESSAGES[l].needsGladys52);
      }
      return handlers[actionKey]();
    },
  },
};
