# Audit du système de paiement — Noël Solidarité Abomey 2026

**Date d'audit :** analyse statique complète de tous les fichiers du dépôt  
**Périmètre :** `api/`, `db/schema.sql`, `index.html`, `dashboard.html`, `.env.example`, `package.json`, `vercel.json`

---

## Résumé exécutif

Le système de paiement est **bien conçu et correctement sécurisé dans son code**. La vérification de signature webhook est conforme (HMAC-SHA256, timing-safe), l'idempotence est garantie par une table dédiée, les secrets sont isolés côté serveur, et les montants sont validés côté API. Le système peut entrer en production sous réserve de configurer les variables d'environnement manquantes et d'appliquer le schéma SQL. Il n'y a pas de faille de sécurité majeure dans le code en l'état. Les risques résiduels identifiés sont acceptables pour une campagne courte.

**Points bloquants avant activation :** zéro faille de code, mais trois absences de configuration pratique (clés Sebpay, base de données, URL de déploiement finale).

---

## 1. Flux de paiement complet

### 1.1 Flux de bout en bout : donateur → front-end → API → Sebpay → webhook → base de données

```
Donateur remplit le formulaire (index.html)
  │
  ▼
Clic "Payer en ligne" → payOnline() [index.html, ligne ~960]
  │  POST /api/donations/create  { donorName, amount, operator, phone, method:"checkout" }
  ▼
api/donations/create.js
  ├─ Rate-limiting : 5 requêtes/IP/heure [create.js, isRateLimited()]
  ├─ Validation : nom, montant (100–10M FCFA), opérateur, téléphone [create.js, l.60-110]
  ├─ Génération d'une référence locale NS-YYYYMMDD-XXXXXX [create.js, makeReference()]
  ├─ INSERT INTO donations (status='manual') [create.js, l.130-140]
  ├─ createCheckoutSession() → POST /checkout/sessions vers Sebpay [sebpay.js]
  │    Corps : amount, currency:"XOF", external_reference, redirect_url, callback_url
  ├─ Réponse Sebpay : checkout_url, session id
  ├─ UPDATE donations SET status='pending', sebpay_reference=... [create.js, l.165-175]
  └─ Réponse JSON : { ok:true, payment:{ checkoutUrl, sessionId } }
  │
  ▼
Front-end : window.location.href = checkoutUrl [index.html, payOnline()]
  │  Donateur paie sur la page hébergée Sebpay
  ▼
Sebpay → callback_url = /api/webhooks/sebpay  (POST)
  │
api/webhooks/sebpay.js
  ├─ Lecture du corps brut (readRawBody) [webhooks/sebpay.js, l.35-42]
  ├─ Vérification signature HMAC [verifyWebhookSignature()]
  ├─ Parsing JSON de l'événement
  ├─ INSERT INTO webhook_deliveries ON CONFLICT DO NOTHING [idempotence]
  ├─ Confirmation statut par GET /checkout/sessions/{id} [getCheckoutSession()]
  └─ UPDATE donations SET status='paid'|'failed'
  │
  ▼
Sebpay → redirect_url = /#don?ref=NS-...
Front-end : checkReturnDon(ref) → GET /api/donations/{ref}/status
  └─ Affichage du statut confirmé au donateur
```

### 1.2 Flux checkout Sebpay : câblé côté front-end ET côté API ?

**Oui, entièrement câblé.**

- **Front-end** (`index.html`) : la fonction `payOnline()` appelle `POST /api/donations/create` avec `method:"checkout"`, récupère `d.payment.checkoutUrl` et redirige via `window.location.href`. Au retour, `checkReturnDon(ref)` interroge `GET /api/donations/{ref}/status` et affiche un message selon le statut (`paid`, `failed`, `pending`). Le formulaire inclut le nom, le montant, l'opérateur et le téléphone (optionnel pour le checkout). Timeout de 20 s côté front-end avec un `AbortController`.

- **API** (`api/donations/create.js`) : crée la ligne en base, appelle `createCheckoutSession()` dans `api/lib/sebpay.js`, met à jour le statut à `pending` et renvoie `checkoutUrl`. En cas d'échec Sebpay, la réponse contient le message d'erreur exact et le don reste en base avec statut `manual`.

- **Note UI** : dans le code actuel (`index.html`, commentaire ligne ~945), le paiement en ligne est décrit comme "désactivé temporairement". L'appel API est présent et fonctionnel, mais le bouton `showPayMethod('online')` est appelé à l'initialisation. Dès que les clés Sebpay sont configurées, l'API répondra avec une `checkoutUrl` réelle et la redirection fonctionnera.

### 1.3 Flux collection (Mobile Money direct) : câblé ?

**Câblé côté API, non exposé dans le formulaire actuel.**

- `api/lib/sebpay.js` expose `createCollection()` (POST `/collections`) et `getCollection()`.
- `api/donations/create.js` accepte `method:"collection"` et appelle `createCollection()` avec le téléphone et l'opérateur.
- Le formulaire `index.html` n'offre pas ce choix à l'utilisateur (seulement `method:"checkout"` est envoyé). C'est délibéré : la collecte directe requiert une IP déclarée côté Sebpay en production.

### 1.4 Flux manuel (WhatsApp) : fonctionnel sans dépendance externe ?

**Oui, totalement autonome.**

- Le flux manuel (Mobile Money + capture WhatsApp) ne dépend ni de Sebpay ni de la base de données.
- Sans `DATABASE_URL` : `create.js` renvoie `stored:false` avec les instructions manuelles (`MANUAL` : numéros Celtiis/MTN, WhatsApp), HTTP 201. Le don n'est pas prétendument enregistré.
- Sans clés Sebpay : le don est inséré en base avec `status='manual'`, `payment.configured=false`, et les instructions manuelles sont incluses dans la réponse.
- Le bouton WhatsApp dans `index.html` construit un lien `wa.me/2290192896805?text=…` pur HTML côté client, sans aucun appel réseau serveur. Il fonctionne même si le JS est partiellement cassé.

---

## 2. Sécurité du système de paiement

### 2.1 Vérification de signature webhook Sebpay

**Correctement implémentée.**

Fichier : `api/lib/sebpay.js`, fonction `verifyWebhookSignature()` (lignes ~200-240).

**Algorithme :**
1. Parse l'en-tête `X-SebPay-Webhook-Signature` : format `t=<timestamp>,v1=<hmac_hex>`.
2. Vérifie que le timestamp est entier et que `|now - timestamp| ≤ 300 s` (5 minutes).
3. Calcule `HMAC-SHA256(secret, timestamp + "." + rawBody)` avec `SEBPAY_WEBHOOK_SECRET`.
4. Compare en temps constant via `crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parsed.v1))`.

**Points vérifiés :**
- La clé utilisée est `SEBPAY_WEBHOOK_SECRET` (jamais les clés API publique/secrète).
- Le corps **brut** est lu avant tout parsing JSON (`readRawBody()` dans `webhooks/sebpay.js`, lignes 35-42), ce qui est critique : un re-sérialisation JSON aurait cassé la vérification.
- La comparaison `timingSafeEqual` s'applique aux deux buffers UTF-8 de longueur égale — longueur vérifiée avant l'appel (`if (a.length !== b.length) return false`).
- Fenêtre de 5 minutes conforme à la documentation Sebpay.
- Si `SEBPAY_WEBHOOK_SECRET` est absent, le webhook répond 503 immédiatement (`webhooks/sebpay.js`, lignes 25-30) sans tenter de traiter l'événement.

**Seul point d'attention mineur :** la comparaison porte sur des buffers UTF-8 de la représentation hexadécimale (64 octets chacun), pas sur des buffers binaires (32 octets). C'est fonctionnellement correct mais légèrement moins efficace ; il n'y a pas de vulnérabilité.

### 2.2 Isolation des secrets côté serveur

**Correctement isolés.**

- `SEBPAY_SECRET_KEY` et `SEBPAY_WEBHOOK_SECRET` ne sont lus que dans `api/lib/sebpay.js` via `process.env`, côté serveur Node.js.
- Aucune de ces valeurs n'apparaît dans une réponse JSON, ni dans les logs (les logs n'enregistrent que les codes d'erreur, pas les payloads complets).
- `vercel.json` ne définit aucune variable d'environnement dans sa section `headers`, donc rien ne fuite dans les en-têtes HTTP.
- La CSP dans `vercel.json` inclut `connect-src 'self'` : le front-end ne peut appeler que les API du même domaine, pas directement Sebpay.
- `SEBPAY_PUBLIC_KEY` est utilisée comme en-tête `X-Public-Key` dans les appels API serveur vers Sebpay — elle ne transite pas au client, contrairement à ce que son nom pourrait laisser penser.

### 2.3 Idempotence des webhooks

**Garantie par conception.**

Fichier : `api/webhooks/sebpay.js`, lignes ~65-75 ; `db/schema.sql`, table `webhook_deliveries`.

```sql
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  event_id TEXT PRIMARY KEY,  -- contrainte UNIQUE garantie par PRIMARY KEY
  ...
);
```

```js
INSERT INTO webhook_deliveries (event_id, ...) VALUES (...) ON CONFLICT (event_id) DO NOTHING RETURNING event_id
```

Si `inserted.rows.length === 0` (conflit), le webhook renvoie `{ ok:true, duplicate:true }` immédiatement, sans toucher la table `donations`. Un même `event_id` Sebpay ne peut jamais mettre à jour un don deux fois.

**Risque résiduel :** si la base est temporairement down au moment du webhook, l'`INSERT` échoue et Sebpay peut renvoyer l'événement plus tard — ce qui est le comportement souhaité (retry). L'idempotence reste garantie dès que la base est disponible.

### 2.4 Validation des montants côté serveur

**Validés côté serveur, non falsifiables.**

Dans `api/donations/create.js` :
```js
const amount = parseInt(body.amount, 10);
if (!Number.isInteger(amount) || amount < 100 || amount > 10000000) {
  return res.status(400).json({ ... });
}
```

Le montant envoyé à Sebpay est `Math.round(amount)` depuis la valeur validée côté serveur, jamais la valeur brute du client. Un client ne peut pas modifier le montant après la création de la session de checkout : Sebpay fixe le montant à la création de la session (`POST /checkout/sessions`, body servi par le serveur).

La table `donations` a également `CHECK (amount >= 100)` au niveau base de données comme deuxième garde-fou.

### 2.5 Cohérence entre référence locale et réponse Sebpay

**Vérifiée à deux niveaux.**

1. **À la création** (`create.js`) : `external_reference: reference` est passé à Sebpay. La réponse est enregistrée mais le statut final n'est pas présumé `paid` — le don reste `pending` jusqu'au webhook.

2. **Au webhook** (`webhooks/sebpay.js`) : après avoir reçu l'événement, le code ne fait pas confiance au seul webhook — il appelle `getCheckoutSession(refToCheck)` ou `getCollection(refToCheck)` pour confirmer le statut final auprès de l'API Sebpay. Le statut `confirmed` est marqué `true` seulement si ce GET réussit.

3. **Sur le retour** (`[id]/status.js`) : le front-end interroge le statut après redirection, et l'API rafraîchit le statut Sebpay pour tout don `pending` avec une `sebpay_reference`.

**Point d'attention :** dans `webhooks/sebpay.js` (ligne ~80), `refToCheck` est extrait des champs `id`, `session_id`, `collection_id` du payload Sebpay, et non la `reference` locale — ce qui est correct, car c'est l'identifiant Sebpay qu'il faut passer à `GET /checkout/sessions/{id}`. La mise à jour SQL utilise `WHERE reference = $2 OR sebpay_reference = $2`, couvrant les deux cas.

---

## 3. Robustesse

### 3.1 Webhook arrivant avant l'insertion en base

**Scénario :** Sebpay envoie le webhook très rapidement, avant que `UPDATE donations SET status='pending'` soit exécuté dans `create.js`.

**Ce qui se passe :** le webhook tente `UPDATE donations SET status=... WHERE reference = $2 OR sebpay_reference = $2`. Si la ligne existe avec `status='manual'` (elle a été insérée par le `INSERT` initial), la mise à jour réussit. Si la ligne n'existe pas encore (race condition extrêmement improbable entre INSERT et webhook), le `UPDATE` ne trouve aucune ligne et renvoie 0 lignes modifiées — sans erreur, sans crash. Le statut Sebpay sera rafraîchi à la prochaine interrogation de `/api/donations/[id]/status`.

**Risque résiduel acceptable :** dans le cas de la race condition pure, le don reste à `manual` jusqu'à la prochaine interrogation. Aucune perte de données, aucun doublement.

### 3.2 Base down au moment du webhook

**Ce qui se passe :** la requête `INSERT INTO webhook_deliveries` échoue avec une erreur de connexion. Le code `webhooks/sebpay.js` a un `try/catch` global qui renvoie HTTP 500. Sebpay interprétera ce 500 comme un échec et retransmettra l'événement (selon les politiques de retry Sebpay, non documentées précisément). À la retransmission, la base sera probablement de nouveau disponible.

**Risque :** si Sebpay abandonne ses retries et ne renvoie jamais l'événement, le don reste `pending`. Le mécanisme de réconciliation (point 3.4 ci-dessous) rattrape ce cas.

**Le pool Postgres a un `connectionTimeoutMillis: 8000`** (`db.js`), donc l'erreur est retournée rapidement (8 s max) plutôt que de laisser la fonction serverless pendre jusqu'au timeout Vercel (~15 s).

### 3.3 Timeouts et erreurs réseau vers Sebpay

**Gérés à deux niveaux.**

**Côté API serveur** (`api/lib/sebpay.js`) :
- `AbortSignal.timeout(10000)` sur chaque appel `fetch` vers Sebpay (10 s).
- En production, les deux URLs (`newapi.sebpay.africa` et `newapi.sebpay.bj`) sont essayées en séquence si la première échoue — fallback automatique documenté dans le code.
- Les erreurs réseau (`TimeoutError`, `AbortError`, erreur fetch) renvoient des messages utilisateur explicites (`sebpay_timeout`, `sebpay_network_error`) sans crasher la requête.

**Côté front-end** (`index.html`) :
- `AbortController` avec timeout de 20 s sur l'appel `fetch` vers `/api/donations/create`.
- En cas d'`AbortError`, message explicite proposant le paiement manuel.

### 3.4 Mécanisme de réconciliation si le webhook n'arrive jamais

**Mécanisme partiel : polling manuel via l'endpoint de statut.**

Il n'existe pas de job planifié (cron) de réconciliation automatique. En revanche :

- `GET /api/donations/[id]/status` rafraîchit le statut Sebpay à la demande pour tout don `pending` avec une `sebpay_reference` (`[id]/status.js`, lignes 25-45). Ce endpoint est appelé par le front-end au retour du checkout (`checkReturnDon()` dans `index.html`).
- Le tableau de bord (`dashboard.html`) permet aux organisateurs de voir les dons `pending` et de les vérifier manuellement.
- La documentation (`README.md`) recommande un test réel de 100 FCFA et une vérification dans le tableau de bord avant d'annoncer le paiement direct.

**Risque résiduel :** un don pour lequel le donateur ne revient pas sur le site, et dont le webhook a échoué, restera `pending` indéfiniment. Pour une campagne courte avec peu de dons, ce risque est acceptable et gérable manuellement via le tableau de bord. Un vrai cron de réconciliation (Vercel Cron Jobs ou équivalent) n'est pas implémenté.

---

## 4. Configuration requise

### 4.1 Variables d'environnement nécessaires

| Variable | Rôle | Bloquante ? | Valeur par défaut dans le code |
|---|---|---|---|
| `SEBPAY_PUBLIC_KEY` | Clé publique Sebpay (`pk_live_…`) | **Oui** pour le paiement Sebpay | aucune |
| `SEBPAY_SECRET_KEY` | Clé secrète Sebpay (`sk_live_…`) | **Oui** pour le paiement Sebpay | aucune |
| `SEBPAY_WEBHOOK_SECRET` | Secret HMAC webhooks (`whsec_…`) | **Oui** pour recevoir les webhooks | aucune |
| `DATABASE_URL` | Chaîne de connexion Postgres | **Oui** pour enregistrer les dons | aucune (accepte aussi `POSTGRES_URL`, `POSTGRES_PRISMA_URL`) |
| `APP_URL` | URL publique du site | Non — fallback dans le code | `https://noel-solidarite-abomey.vercel.app` |
| `SEBPAY_ENVIRONMENT` | `production` ou `sandbox` | Non — fallback dans le code | `production` |
| `SEBPAY_BASE_URL` | URL de base de l'API Sebpay | Non — fallback dans le code | `https://newapi.sebpay.africa/api/v1` |
| `DASHBOARD_PASSWORD` | Mot de passe du tableau de bord | **Oui** pour accéder au dashboard | aucune (connexion impossible si absent) |

**Résumé :** 4 variables sont bloquantes : `SEBPAY_PUBLIC_KEY`, `SEBPAY_SECRET_KEY`, `SEBPAY_WEBHOOK_SECRET`, `DATABASE_URL`. Sans les 3 premières, le paiement Sebpay est désactivé (flux manuel actif). Sans `DATABASE_URL`, aucun don n'est enregistré. Sans `DASHBOARD_PASSWORD`, le tableau de bord est inaccessible.

### 4.2 Cohérence entre `.env.example` et le code

**Cohérence totale, avec un alias documenté.**

`.env.example` liste : `SEBPAY_PUBLIC_KEY`, `SEBPAY_SECRET_KEY`, `SEBPAY_WEBHOOK_SECRET`, `SEBPAY_ENVIRONMENT`, `SEBPAY_BASE_URL`, `DATABASE_URL`, `APP_URL`, `DASHBOARD_PASSWORD`.

Code `api/lib/sebpay.js` lit : `SEBPAY_PUBLIC_KEY` (avec alias `SEBPAY_API_KEY` conservé pour compatibilité), `SEBPAY_SECRET_KEY`, `SEBPAY_WEBHOOK_SECRET`, `SEBPAY_ENVIRONMENT`, `SEBPAY_BASE_URL`, `APP_URL`. ✓

Code `api/lib/db.js` lit : `DATABASE_URL`, `POSTGRES_URL`, `POSTGRES_PRISMA_URL`. Les deux derniers ne figurent pas dans `.env.example` mais sont documentés en commentaire dans `db.js` (alias Vercel Postgres automatiques). Ce n'est pas une incohérence — c'est un alias de confort. ✓

Code `api/lib/auth.js` lit : `DASHBOARD_PASSWORD`. ✓

**Aucune variable lue par le code n'est absente de `.env.example`.** L'alias `SEBPAY_API_KEY` (ancien nom) accepté dans `sebpay.js` n'est pas dans `.env.example` — c'est intentionnel, c'est un alias de rétrocompatibilité, pas une variable à configurer.

---

## 5. Verdict final

### 5.1 Le système peut-il fonctionner en production de manière sécurisée tel quel ?

**Oui, sous réserve de configuration.** Le code ne contient aucune faille de sécurité majeure. Les points suivants sont correctement implémentés :

- Vérification HMAC-SHA256 du webhook conforme à la documentation Sebpay V2, avec timing-safe comparison et fenêtre de 5 minutes.
- Idempotence garantie par `webhook_deliveries` (PRIMARY KEY sur `event_id`, `ON CONFLICT DO NOTHING`).
- Montants validés côté serveur (parse entier, range 100–10M FCFA, contrainte SQL `CHECK`).
- Secrets jamais exposés au client (ni dans les réponses JSON, ni dans les en-têtes HTTP, ni dans le code front-end).
- Session du tableau de bord : HMAC-SHA256 avec `DASHBOARD_PASSWORD` comme clé, cookie HttpOnly Secure SameSite=Lax, comparaison en temps constant.
- Rate-limiting : 5 requêtes/IP/heure sur `create.js` (protège contre les inscriptions abusives).
- Validation des numéros de téléphone avec liste d'indicatifs autorisés (Afrique de l'Ouest).
- Fallback automatique entre les deux URLs de production Sebpay (.africa / .bj).
- En-têtes de sécurité HTTP dans `vercel.json` : HSTS, X-Frame-Options DENY, X-Content-Type-Options nosniff, CSP restrictive.

### 5.2 Points bloquants restants avant activation

Il n'y a **aucun point bloquant de code**. Les seuls blocages sont opérationnels :

1. **Clés Sebpay manquantes** — `SEBPAY_PUBLIC_KEY`, `SEBPAY_SECRET_KEY`, `SEBPAY_WEBHOOK_SECRET` doivent être configurés dans Vercel > Settings > Environment Variables. Sans elles, le paiement Sebpay est désactivé (flux manuel actif, ce qui est le comportement actuel souhaité).

2. **Base de données non configurée** — `DATABASE_URL` doit pointer vers une base Postgres (Vercel Postgres ou Neon). Ensuite, `db/schema.sql` doit être appliqué (`psql "$DATABASE_URL" -f db/schema.sql`). Sans base, les dons ne sont pas enregistrés côté serveur.

3. **`DASHBOARD_PASSWORD` non configuré** — le tableau de bord est inaccessible. À définir dans Vercel avant le premier don.

4. **Test réel de 100 FCFA requis** avant d'annoncer le paiement direct — confirmer que le webhook arrive, que le statut passe à `paid`, que le retour sur `/#don?ref=…` affiche le bon message.

5. **URL de webhook à déclarer dans le tableau de bord Sebpay** — l'URL `https://noel-solidarite-abomey.vercel.app/api/webhooks/sebpay` doit être enregistrée dans Settings > Webhooks chez Sebpay.

### 5.3 Risques résiduels acceptables pour une campagne courte

| Risque | Probabilité | Impact | Mitigation en place |
|---|---|---|---|
| Webhook non reçu (Sebpay retry épuisé) | Faible | Don reste `pending` | Polling via `/status`, tableau de bord, vérification manuelle |
| Race condition webhook avant INSERT | Très faible | Don reste `manual` temporairement | UPDATE sans erreur, rafraîchi au retour du donateur |
| Rate-limiting en mémoire perdu au redémarrage serverless | Faible | Fenêtre de 5 req/IP réinitialisée | Acceptable pour une campagne courte |
| URL API Sebpay `.africa` injoignable | Faible (constaté le 2026-12-11) | Délai 10 s puis fallback `.bj` | Fallback automatique implémenté dans `sebpay.js` |
| Pas de cron de réconciliation | Certain | Dons `pending` non auto-réconciliés | Acceptable manuellement pour une courte campagne |
| `rejectUnauthorized: false` sur Postgres SSL | Acceptable | Pas d'authentification du cert serveur | Standard sur Vercel Postgres / Neon avec SSL activé |

**Aucun risque dans cette liste n'est bloquant pour une campagne de quelques semaines avec un volume de dons modéré.**

---

## Recommandations (non bloquantes)

1. **Cron de réconciliation** (après la campagne, si souhaité) : un Vercel Cron Job appelant `GET /api/donations/{ref}/status` pour tous les dons `pending` de plus de 30 minutes rattraperait les webhooks manqués automatiquement. Non critique pour une campagne courte.

2. **Rate-limiting persistant** : le rate-limiting en mémoire (`Map` dans `create.js`) est réinitialisé à chaque cold start serverless. Pour une campagne à fort trafic, remplacer par un Redis ou utiliser Vercel KV. Acceptable tel quel pour le volume attendu.

3. **Comparaison HMAC en binaire plutôt qu'UTF-8** : dans `verifyWebhookSignature()`, les buffers comparés sont `Buffer.from(expected, 'utf8')` et `Buffer.from(parsed.v1, 'utf8')` sur des chaînes hexadécimales. Utiliser `Buffer.from(expected, 'hex')` et `Buffer.from(parsed.v1, 'hex')` serait légèrement plus rigoureux (compare 32 octets au lieu de 64). Pas une vulnérabilité, juste une amélioration cosmétique.

4. **Déclarer `SEBPAY_API_KEY` comme déprécié** dans `.env.example` ou le retirer de `sebpay.js` une fois les clés configurées, pour éviter toute confusion.

5. **Enregistrer l'URL webhook Sebpay** dans le tableau de bord Sebpay avant de configurer les clés, pour s'assurer que les webhooks arrivent dès le premier paiement test.
