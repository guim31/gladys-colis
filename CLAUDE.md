# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration**: a Node.js service (Node 22+, ESM,
no build step) that runs in its own sandboxed Docker container and talks to
Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js),
its only runtime dependency. It started from the official JavaScript template.

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/devices.test.js          # one file
node --test --test-name-pattern "plug"    # tests whose name matches
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store .   # store admission checks
```

The CI (`.github/workflows/ci.yml`) runs `format:check`, `lint` and `test` on
Node 22 and 24, and builds the Docker image: run the three commands before
pushing.

## Architecture

```
index.js                          SDK wiring only: handlers registered before connect()
src/app.js                        registers every handler on the tracker (tests use the same wiring)
src/tracker.js                    parcels, sources, reading timer and pace, states, triggers, action answers
src/seventeentrack.js             17TRACK tracking API v2.2 client (register, gettrackinfo, deletetrack, getquota)
src/dhl.js                        DHL "Shipment Tracking - Unified" client
src/errors.js                     SourceError (invalid_key, quota, unavailable) and small parsers
src/status.js                     the normalized statuses, from 17TRACK and DHL; status -> scene trigger
src/numbers.js                    tracking number validation, extraction from a text, DHL shapes
src/device.js                     one "Parcel tracking" device (five counter-sensor/integer features)
src/scenes.js                     scene action handlers (manifest `scene_actions`)
src/widgets.js                    dashboard widget handler (manifest `widgets`)
src/texts.js                      every text of the container, en/fr/de/es
src/store.js                      /data/parcels.json (parcels, archive, DHL requests of the day, source problems said)
src/config.js                     DEFAULT_CONFIG (mirrors the manifest defaults) + normalization
scripts/probe.mjs                 read-only probe of the real APIs (fake keys: clean refusal expected)
gladys-assistant-integration.json manifest: name, config_schema, actions, image...
docs/{en,fr,de,es}.md             user documentation, re-hosted by Gladys (en and fr mandatory)
test/                             node --test, against the SDK's fake Gladys and simulated APIs
test/fixtures/{17track,dhl}/      API answers (origin in test/fixtures/README.md)
.github/scripts/release.mjs       release helpers (manifest bump, changelog), tested in test/
```

## Rules

- **External ids are forever.** Build them with
  `gladys.externalIds(type, platformId)`, `platformId` being the unique id the
  platform gives the device (serial, cloud id, MAC), never a label. Gladys keys
  devices, their history, scenes and dashboards on them: changing one creates a
  new device and orphans the old one. The same goes for every key users store:
  manifest `config_schema`, `actions`, widget and scene keys, feature keys.
- **The container rootfs is read-only.** Write only under `/data`, the one
  writable volume. Never log tokens, passwords or API keys.
- **Versions belong to the Release workflow** (Actions → Release). Never edit
  `version` in `package.json` or in the manifest, nor the `docker_image` tag,
  by hand — except on the README's hand-pushed tag path, which bumps all three
  together before tagging. `test/manifest.test.js` checks they agree.
- **Changelog.** Every user-visible change adds a line under `## [Unreleased]`
  in `CHANGELOG.md` (`### Added`, `Changed`, `Fixed`, `Removed`, `Security`).
  Never write a version heading: the Release workflow moves the section, and it
  becomes the notes of the GitHub Release.
- **Manifest.** Texts are multi-language objects `{ "en": ..., "fr": ... }`:
  `label`, `description` and `placeholder` alike, never a plain string. The
  catalog `description` holds 10 to 100 characters per language. A field the
  older cores do not know needs a higher `gladys_version` minimum
  (`categories`: 4.86.0; `widgets`, `scene_triggers`, `scene_actions`,
  `type: "provider"`: 5.1.0). `test/manifest.test.js` ties the manifest to the
  code (defaults, action, scene and widget handlers): change both sides
  together.
- **User-facing text** exists in English, French, German ("du") and Spanish
  ("usted"): action messages, manifest texts, widget texts, feature names and
  `docs/{en,fr,de,es}.md`, kept in sync. `test/i18n.test.js` checks it.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network.

---

# Notes du mainteneur (guim31)

Ce qui suit complète les règles du template ci-dessus. Ce sont des faits vérifiés dans le code du
cœur Gladys ou payés sur les intégrations déjà publiées par guim31. Ils ne se lisent pas dans le
code de ce dépôt. Compléter ce fichier quand un nouveau piège est découvert.

## Travailler sur ce dépôt

- Mêmes étapes que la CI, dans le même ordre : `npm ci`, `npm run format:check`, `npm run lint`,
  `npm test`. Prettier contrôle **aussi le Markdown** : lancer `npm run format` après avoir
  modifié ce fichier, le README ou la documentation, sinon la CI tombe.
- Une session de code n'a **ni instance Gladys ni appareil réel**. La suite de tests, le lint et
  le validateur du store sont les seules vérifications possibles : le test réel se fait ailleurs.
  Le dire, plutôt que de conclure que « ça marche ».
- **Tout le code de démonstration du template disparaît** : station météo, prise, lampe, caméra,
  capteur de mouvement, `src/weather.js`, leurs tests, leurs entrées du manifeste et de la
  documentation. Il ne reste que ce que l'intégration fait vraiment.
- **Publier n'est jamais le travail d'une session de code** : ni Release, ni tag, ni topic, ni
  version modifiée à la main. L'orchestrateur s'en charge une fois la PR fusionnée. Les workflows
  sont ceux du template : ne pas les modifier.
- Le dépôt est **public** : aucun secret, aucune adresse ni détail d'infrastructure privée, ni
  ici, ni dans les tests, ni dans les captures.

## Pièges du cœur Gladys

**Appareils et fonctionnalités**

- **Polling** : le planificateur n'interroge un appareil que si `should_poll: true` **et**
  `poll_frequency` vaut une valeur de la liste fixe, **en millisecondes** (1000, 2000, 10000,
  15000, 30000, 60000). Le template publie `poll_frequency: 300` sans `should_poll` : c'est faux,
  le cœur répond 400 à la découverte. Pour une cadence hors liste, publier `should_poll: false` et
  pousser les états depuis le conteneur, en gardant un `onPoll` de repli.
  **Piège du 5.2.0** (GladysAssistant/Gladys#3198, correctif #3199, relevé sur gladys-ping-wol) :
  un appareil **créé sans `should_poll`** n'est jamais sondé, même après correction du cœur (valeur
  stockée à la création), et la 5.2.1 du 13/10/2026 ne le corrige pas. **Le conteneur sonde donc
  lui-même** par un minuteur, qui saute un appareil sondé il y a moins d'une demi-période, en gardant
  `onPoll` comme repli ; seuls les appareils ajoutés (`gladys.devices`) sont lus. Un test le prouve
  sans appeler `onPoll`.
- **`min` et `max` sont NOT NULL** dans `t_device_feature`, y compris pour `text/text` : sans eux,
  « Ajouter à Gladys » échoue en HTTP 422. Mettre 0/0, comme Zigbee2MQTT.
- Un état publié sur une fonctionnalité **pas encore ajoutée** dans Gladys reçoit un 200 puis est
  jeté (simple ligne de log) : republier les états dans `onDeviceCreated`.
- `level-sensor/decimal` n'existe pas côté serveur. `light-sensor/binary` n'a pas de libellé dans
  le front (pastille vide) : préférer `input/binary`. Un `text/text` reçoit `{ text }`, jamais
  vide, sinon l'état est ignoré.
- **Détecteur d'ouverture (`opening-sensor`) : 0 = ouvert, 1 = fermé** (`OPENING_SENSOR_STATE`), à
  l'inverse de l'intuition et des autres détecteurs (mouvement, fuite, fumée : 1 = détecté). Une
  porte ouverte publiée à 1 s'affiche « Fermé » et fausse scènes et historique. Le figer par un test.
- **Un `external_id` de fonctionnalité ne change jamais d'appareil** d'une version à l'autre. UniFi
  1.5.2 avait sorti les ports PoE dans un appareil dédié, la 1.6.0 les a remis dans la passerelle avec
  les mêmes identifiants : ceux qui avaient ajouté l'appareil dédié ne peuvent plus « Mettre à jour » la
  passerelle (409 `external_id must be unique`). Pour regrouper, garder l'appareil existant
  (`gladys.getDevices()`) ou changer d'identifiant.
- Les **noms de fonctionnalités sont figés à la création**. Et quand une fonctionnalité est seule
  de son type sur l'appareil, le tableau de bord affiche le libellé générique du type à la place
  du nom publié.
- **Aucune commande d'appareil ne permet un choix multiple** : un `text/select` n'a qu'un choix
  actif.
- Un changement de structure fait proposer « Mettre à jour » dans l'onglet Découverte
  (`structure_changed`). Un changement des seules `supported_options` ne le déclenche pas.
- **Jauge** : l'aiguille se place par `(value - min) / (max - min)` des bornes de la
  fonctionnalité. `gauge_min`/`gauge_max` ne pilotent que les couleurs, et le cœur n'applique
  jamais `min`/`max` en écriture : ce sont des bornes d'affichage. Une valeur signée exige des
  bornes symétriques.
- Le cœur plafonne à **300 états par minute** et réévalue les scènes à chaque état : ne publier
  que les changements.
- Une intégration `device` ne reçoit pas la langue de l'utilisateur, une action de scène non
  plus (un widget, si) : prévoir un champ de config `language` si des textes partent du
  conteneur. Le superviseur injecte `TZ`, le fuseau de Gladys. La sandbox est limitée à 256 Mo.

**Formulaires de configuration et actions**

- Les champs `number` sont rendus **sans `step`** : le navigateur n'accepte alors que `min + k`.
  Min et défaut **entiers** seulement ; une valeur décimale passe par un `select` ou par un
  `string` parsé (virgule acceptée).
- Un champ `secret` dans les `fields` d'une **action** est impossible à remplir, et une action
  n'applique **aucun `default`** tout en exigeant les champs `required` (422). Issues
  GladysAssistant/Gladys#3154 et #3155.

**SDK 0.15 et journaux**

- SDK `@gladysassistant/integration-sdk` **^0.15.0** (12/10/2026) : `DEVICE_POLL_FREQUENCIES`, faux
  Gladys de test (`@gladysassistant/integration-sdk/testing`, à préférer à un faux maison),
  déduplication des états, `parseMdnsTxt`. Lire son README et son CHANGELOG.
- **Journaux calmes** (demande de Guilhem, 13/10/2026) : rien au niveau info pour un cycle normal de
  lecture, un état publié ou un message reçu. L'info ne garde que le cycle de vie : démarrage,
  connexion, perte et retour d'un appareil ou d'un service, erreurs utiles, une ligne par action de
  l'utilisateur. Le reste passe en debug (`LOG_LEVEL=debug`). Une erreur qui se répète écrit une ligne
  au premier échec et une au rétablissement, pas une par tentative. Jamais de secret ni d'adresse
  avec identifiants. Un test vérifie qu'un cycle normal n'écrit rien en info.
- **Heartbeat** : republier au moins toutes les 12 h une valeur qui ne change pas, sinon le front
  affiche « Pas de valeur récente » au-delà de 48 h.

**Widgets, déclencheurs, actions de scène (SDK ≥ 0.14, Gladys ≥ 5.1)**

- **Cibler la dernière version publiée du cœur, pas `master`** : la spec de `master` décrit des
  fonctions non publiées. Les boutons de widget qui ouvrent un formulaire (#3168, commit 3feb2cf8)
  sont absents de la 5.1.4 mais **livrés dans la 5.2.0** (sortie le 12/10/2026) : `gladys_version`
  `>=5.2.0` si on s'en sert, ou un bouton direct en repli. Vérifier par `git tag --contains`.

- Un réglage de widget ne propose en liste que les **appareils** de l'intégration
  (`source: "devices"`, seule source dynamique).
- Budget du cœur : **8 composants par widget, dont 2 textes au plus**, appliqué **avant** la
  résolution des références ; un contenu amputé reste en cache jusqu'au TTL. Appeler
  `requestWidgetRefresh` à la création d'un appareil. `validateWidgetContent` est exporté pour les
  tests, mais ne vérifie pas que les `external_id` liés existent : les croiser avec `buildDevice`.
- Une ligne de `status` exige un `value` (nombre ou texte ≤ 40).
- Le cœur **jette un bouton dont la clé d'action est déjà prise** : clés numérotées.
- Le vocabulaire des widgets n'a ni liste ni curseur, **par choix** du cœur. Seul un bouton
  `device_feature` numérique a un état actif natif.
- **En mode sombre, le style `primary` d'un bouton de widget ne se voit pas** (#3153) : signaler
  un choix courant par l'icône (`check-circle`), jamais par le style.
- Dans une grille `card-list`, la `date` s'affiche **à la place** du sous-titre.
- `onWidgetAction` fait recharger le widget dès la résolution, alors que `requestWidgetRefresh`
  est plafonné à un appel toutes les 10 s. Un toast d'action est tronqué à 200 caractères.
- Le cœur met le contenu d'un widget en cache par (réglages, langue, unités) : pré-localiser
  d'après `language` est correct.
- **Formulaire d'un bouton de widget** (5.3.7) : ses champs passent par le validateur des champs de configuration.
  `label`, `description`, `placeholder` et libellés d'options sont des objets `{ en, … }`, jamais des chaînes, même
  pré-traduites : sinon le cœur jette le bouton entier. `validateWidgetContent` renvoie la liste des problèmes sans
  jamais lever : le tester par `assert.deepEqual(validateWidgetContent(content), [])`.
- **Refus d'une action** : celui d'une action de configuration s'affiche traduit (422 portant l'objet), celui d'une
  action de widget en texte brut sous « L'action a échoué. » (un objet deviendrait « [object Object] ») : y lever le
  message dans la langue de la configuration.
- Les filtres de scène ne font qu'égalité et appartenance : un seuil reste le travail d'un capteur.
- Un déclencheur (vérifié en 5.3.7) : au plus 10 `fields` et 20 `variables`. Les `fields` sont des filtres
  (`string`, `number`, `select`, `multi_select`, `section`, jamais `boolean`) ; vide, un filtre laisse tout passer ;
  sa clé doit aussi être dans `data`, et une valeur `select` y est comparée en texte. Les `variables` sont une liste
  blanche, converties au type déclaré : un nombre de jours se déclare `number`.
- **Les clés de widgets, de déclencheurs et d'actions sont figées une fois publiées.**
- `gladys_version` `>=5.1.0` dès qu'il y a widgets, déclencheurs ou actions de scène.

## Store

- Validateur officiel, depuis la racine : `npx -y github:GladysAssistant/integration-store .`
  (schéma, `description` **100 caractères au plus par langue**, documentation de 300 caractères
  au moins, image Docker, cover de **150 Ko au plus**). Il demande Node ≥ 24 mais tourne sous
  Node 22 avec un avertissement.
- L'indexeur lit le manifeste de la **dernière release**, pas celui de `main` : une correction du
  manifeste (catégorie, description…) n'atteint le store qu'avec une release.
- L'indexeur rejette **en silence** : la raison n'apparaît que dans `rejected.json`, à côté de
  `https://integration-store-storage.gladysassistant.com/index.json`.
- **Image de base** : `FROM mirror.gcr.io/library/node:…` (miroir Docker Hub de Google, même
  empreinte, sans compte) et non `node:…` de Docker Hub ni `public.ecr.aws/docker/library/node:…`
  d'ECR Public : tous deux refusent en 429 les pulls anonymes des runners GitHub dès qu'il y a
  plusieurs builds à la fois (ECR depuis fin octobre 2026). Un échec 429 dans le job « Docker build »
  n'est pas un bug du code. Même parade dans `.github/workflows/build.yml` (posée par
  l'orchestrateur, ne pas la retirer) : QEMU et BuildKit tirés de `mirror.gcr.io`.
- La règle `data/` du `.gitignore` du template (pour le volume `/data`) exclut aussi `src/data/` :
  l'ancrer en `/data/`, dans `.prettierignore` aussi.

### Langues (depuis le 11/10/2026)

Tout texte montré à l'utilisateur existe en **`en`, `fr`, `de` et `es`** : manifeste, contenu des widgets, messages,
noms de fonctionnalités. L'allemand **tutoie** (« du »), l'espagnol **vouvoie** (« usted ») : décision de Guilhem,
appliquée à ses 21 intégrations. `test/i18n.test.js` doit échouer sur une langue manquante, un texte vide ou trop
long, et sur un « Sie »/« Ihr… » de politesse en allemand. Le store exige `docs/en.md` et `docs/fr.md`
(`DOCS_LANGUAGES`) et publie aussi `docs/de.md` et `docs/es.md` quand ils existent
(`DOCS_OPTIONAL_LANGUAGES` d'integration-store) : écrire les quatre, avec les mêmes sections.

## Choix par défaut de Guilhem (12/10/2026)

- Langue par défaut des noms de fonctionnalités et des textes produits par le conteneur : **`fr`**.
- Fichier `LICENSE` Apache-2.0 (texte complet) à la racine.
- `transports` : `local` seul quand le cloud n'est qu'une option annexe.
- Docs `en`, `fr`, `de`, `es` avec les mêmes sections.
- Chauffe, ouverture, sécurité : ne rien rendre pilotable « comme un thermostat » ou par un assistant
  vocal quand une erreur serait dangereuse (leçon d'OctoPrint).

## Intégration Suivi de colis (15/10/2026)

- **17TRACK, API de suivi v2.2** : `POST https://api.17track.net/track/v2.2/<endpoint>`, en-tête `17token`, corps =
  liste de `{ number }` (40 au plus). `register` est **le seul appel qui consomme du quota** (une fois par numéro) ;
  `gettrackinfo`, `deletetrack`, `getquota` sont gratuits. Limite 3 requêtes/s. Réponse `{ code, data: { accepted,
rejected: [{ number, error: { code } }] } }`, refus global : `code` ≠ 0 et `data.errors`. Codes utiles :
  -18019901 déjà enregistré (pas une erreur), -18019902 pas enregistré (réenregistrer), -18019903 transporteur non
  détecté (réessayer 24 h plus tard), -18019907/-18019908 quota, -18010001 IP hors liste blanche (une option du
  compte 17TRACK : à dire dans la doc), -18010002 clé invalide. La v2.4 existe avec la même structure `track_info`.
  Offre gratuite : contradictoire selon les pages d'aide (200 numéros une fois pour les comptes ouverts depuis
  janvier 2026, 100/mois avant) : ne pas l'écrire comme certain.
- **DHL Unified** : `GET https://api-eu.dhl.com/track/shipments?trackingNumber=…&language=…`, en-tête
  `DHL-API-Key`. 250 requêtes/jour, une toutes les 5 s (certaines pages disent 1/s : on garde 5 s). Erreurs
  problem+json `{ status, title, detail }`, 404 = numéro inconnu (pas une panne), 400 = forme refusée. `statusCode` ne
  vaut que `pre-transit`, `transit`, `delivered`, `failure`, `unknown` : « en livraison » et « à retirer » se lisent
  dans le texte (`src/status.js`, anglais et allemand). Les `timestamp` arrivent parfois **sans fuseau** : lus en
  heure locale (TZ de Gladys).
- **Choix de la source** : DHL d'abord pour un numéro de forme DHL (`looksLikeDhl`) ; un 404 le passe à 17TRACK, qui
  sait tout. Un colis que 17TRACK dit « DHL » est relu une fois chez DHL (`preferDhl`). Clé DHL refusée ou quota DHL
  épuisé : un nouveau numéro passe par 17TRACK.
- **Un seul appareil, « Suivi des colis »** (choix de guim31, 05/12/2026), `externalIds('summary', 'parcels')`, figé :
  cinq compteurs `counter-sensor/integer` (non livrés, en livraison, à retirer, problèmes, livrés), 0 à
  `MAX_PARCELS`. « Non livrés » est le total et inclut les trois suivants : nommé « En cours » jusqu'au 07/12/2026,
  il faisait croire à des colis comptés en plus. Jusqu'à la 1.0, un appareil par colis
  (`externalIds('parcel', numéro)`) : ces appareils restent dans Gladys sans nouvel état (le SDK ne peut pas supprimer
  d'appareil), l'utilisateur les supprime. Le détail d'un colis se lit dans le widget. Les déclencheurs n'ont plus de
  filtre « Colis » (il listait ces appareils).
- **Déclencheurs** : les quatre de statut (`TRIGGERS`) et « expédié » partent dans `apply()`, sur un changement de
  statut ; « expédié » seulement depuis annoncé, ou pour un colis dont l'étape est postérieure à son ajout (Amazon
  donne le numéro à l'expédition). Les rappels (attend d'être retiré 3/5/7 j, n'avance plus 5 j, livraison prévue
  aujourd'hui) sont calculés à chaque tick par `remind()` ; leur état (`pickupReminded`, `stalledEvent`, `dueDay`)
  est gardé dans `/data` pour qu'un redémarrage ne les répète pas. « Livraison prévue aujourd'hui » compare le jour
  **écrit** par le transporteur (`estimatedDay`, `writtenDay`) : passée en instant UTC puis ramenée au fuseau de
  Gladys, une date à minuit écrite à l'est tombait la veille (les tests forcent `TZ=Europe/Paris`). « N'avance plus »
  exige une lecture de moins de 12 h. Les problèmes de source déjà signalés (et `quotaLow`) sont gardés dans `/data`
  avec une empreinte de la clé : un redémarrage ne relance pas `source_problem`, une nouvelle clé si. Le filtre
  `carrier_key` : transporteur choisi, sinon code 17TRACK connu de `CARRIERS`, sinon `other`.
  `test/scene-triggers.test.js` compare chaque événement à sa déclaration.
- **Budget DHL** : compteur par jour UTC dans `/data` (240 au plus), et l'intervalle s'étire à
  `24 h × colis DHL / 200` pour laisser de la place aux lectures forcées.
- **Aucune réponse réelle** n'a pu être relevée (proxy de la session : `api.17track.net`, `api-eu.dhl.com`,
  `developer.dhl.com` refusés, même par WebFetch). `scripts/probe.mjs` doit être lancé depuis une machine qui a le
  réseau ; les fixtures 17TRACK sont reconstruites d'après le schéma. **Décembre 2026** : 17TRACK a été essayé sur
  un vrai compte avec les images de test de la PR #11 (enregistrement d'un colis Mondial Relay avec transporteur et
  code postal, puis lecture) ; DHL n'a toujours aucun test réel.
- Le validateur de langue espagnole ne cherche que des formes sans ambiguïté (« tú », « tienes »…) : « añade »,
  « elige » sont aussi des formes de « usted ».
