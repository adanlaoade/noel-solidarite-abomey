# Noël Solidarité — Abomey 2026

Site de dons pour les enfants de l'Orphelinat Saint Enfant Jésus d'Abomey (OSCP),
organisé par le Club des Étudiantes Leaders de l'UNSTIM d'Abomey et la
Communauté Saint Thomas d'Aquin d'Abomey.

> **Et si nous faisions de Noël un moment de partage ?**
> Faites un don pour redonner le sourire à un enfant.

## Contenu

- Compte à rebours jusqu'au **25 décembre 2026, 00:00 (Africa/Porto-Novo)**,
  mis à jour chaque seconde. Il n'affiche jamais `--` ; une fois Noël passé,
  il affiche « Joyeux Noël ».
- 4 façons d'aider : vêtements, jouets, vivres, dons financiers.
- Dons financiers au nom de **AGBOMAWADAN Diane** :
  Celtiis **01 41 63 01 36**, MTN MoMo **01 52 11 13 36**,
  motif « Noël Solidarité », montants 1 000 / 2 000 / 5 000 / 10 000 FCFA
  + montant libre. Confirmation par capture d'écran sur WhatsApp.
- Dons en nature : WhatsApp **+229 01 92 89 68 05**.
- Thème jour / nuit (bouton soleil / lune), neige qui tombe, lumières
  scintillantes, animations douces. Rouge et blanc, élégant, pensé pour
  les jeunes et pour mobile.
- Musique : bouton Play / Pause (pas de lecture automatique avec son,
  les navigateurs la bloquent).
  « Jingle Bells (Calm) » par Kevin MacLeod, licence CC-BY,
  mélodie de James Lord Pierpont (1857), domaine public.
  Source vérifiée le 2026-12-09 (HTTP 200, audio/mpeg) :
  https://upload.wikimedia.org/wikipedia/commons/transcoded/4/4f/Jingle_Bells_%28Calm%29_%28Kevin_MacLeod%29_%28ISRC_USUAN1100188%29.oga/Jingle_Bells_%28Calm%29_%28Kevin_MacLeod%29_%28ISRC_USUAN1100188%29.oga.mp3
  Secours : « God Rest Ye Merry Gentlemen », domaine public,
  Wikimedia Commons (même domaine).
- Générateur d'affiche « J'y participe / J'y contribue » : la personne
  choisit son badge, upload sa photo, voit l'aperçu en direct et
  télécharge l'affiche en PNG (canvas 1080 × 1350). La photo ne quitte
  jamais le navigateur. Ne pas utiliser la photo d'un enfant sans
  consentement.

## Design v2 (refonte haut niveau, 2026-12-09)

- Glassmorphism : cartes, header flottant, compte à rebours et panneau
  de don en verre dépoli (backdrop-filter blur, bordures translucides,
  ombres douces, reflets).
- Typographie : Fraunces (titres, serif élégant) + Manrope (texte),
  via Google Fonts. Titres avec dégradé rouge/or animé.
- Motion design : neige douce, orbes de lumière flottantes, dégradés
  animés, révélations au scroll (IntersectionObserver, cascade),
  cartes qui se soulèvent au survol, boutons avec reflet animé
  (shine), compte à rebours avec petite animation à chaque seconde,
  marquee « Vêtements • Jouets • Vivres • Dons financiers »,
  barre de progression du défilement. Transitions jour/nuit en 0,6 s.
  Animations désactivées si `prefers-reduced-motion`.
- Hero plein écran : affiche en carte flottante
  inclinée avec halo doré et pastilles de verre (v3 : hero recentré,
  voir ci-dessous).

## Guirlande et hero façon ancien site (v3, 2026-12-09)

- Guirlande lumineuse en haut du site, juste sous le menu : fil en
  vagues (SVG), ampoules rondes rouges, or, vertes et blanches qui
  s'allument et clignotent en séquence, avec un léger halo. Petite
  guirlande discrète aussi au-dessus de « Faire un don ».
  Bouton « 💡 Guirlande » dans le menu pour l'éteindre / l'allumer
  (choix persisté en localStorage). Guirlande fixe et allumée,
  sans clignotement, si `prefers-reduced-motion`.
- Hero recentré comme l'ancien site : badge « ✨ Abomey • Fêtes de
  fin d'année 2026 », grand titre « Noël Solidarité », sous-titre,
  phrase des organisateurs, « 🎅 Noël arrive dans… » avec le compte
  à rebours, puis l'affiche officielle en grand et centrée avec sa
  légende « Affiche officielle de la campagne » et une flèche pour
  descendre. Ambiance dorée et chaleureuse, glassmorphism et typo
  Fraunces + Manrope conservés. Ordre des sections comme l'ancien :
  hero + compte à rebours + affiche, puis « Comment aider »,
  puis « Faire un don », puis le générateur d'affiche, puis
  « Organisateurs » avec « Au profit de » OSCP.
- Compte à rebours : cible 25 décembre 2026, 00:00,
  Africa/Porto-Novo (2026-12-25T00:00:00+01:00), calcul vérifié,
  mise à jour immédiate au chargement puis chaque seconde.
  Les valeurs initiales dans le HTML sont 16 jours (valeur du
  9 décembre 2026, environ 16 jours restants) pour que les robots
  sans JavaScript n'affichent pas 0 ; le JS recalcule aussitôt.
- Thème jour (blanc cassé, rouge profond, or) / nuit (rouge nuit,
  or lumineux, verre sombre), choix persisté en localStorage.

## Technique

Site statique + fonctions serverless Vercel (sans build) : `index.html`
(HTML + CSS + JS inline), `dashboard.html`, `api/` (Node, dépendance
`pg` via `package.json`), `db/schema.sql`. Les images (affiche
officielle, Saint Thomas d'Aquin, logo du Club des Étudiantes Leaders,
logos des 4 écoles et de l'UNSTIM) sont intégrées en data URI base64
dans `index.html`, pour que le site fonctionne tel quel sur Vercel.

## Déploiement Vercel

Importer ce repo dans Vercel (Framework : Other / statique, pas de
commande de build). Adresse probable : `noel-solidarite-abomey.vercel.app`
(à confirmer après la connexion Vercel).

## Nouveautés v5 (2026-12-09)

- 4 onglets seulement, comme un vrai site web (navigation en haut) :
  1. **Accueil** : titre « Noël Solidarité » juste à côté de l'affiche
  officielle, compte à rebours, puis le générateur d'affiche
  « J'y participe / J'y contribue ».
  2. **Faire un don** : montants 1 000 / 2 000 / 5 000 / 10 000 FCFA,
  Mobile Money, puis « Confirmer mon don » (capture + reçu).
  3. **Représentants** : par école, avec les vrais logos officiels
  (ENSGMM, ENSGEP, ENSTP, INSPEI — source UNSTIM,
  https://unstim.bj/formations/les-entit%C3%A9s-de-formation) et le
  logo UNSTIM ; noms mis en valeur avec un monogramme.
  INSPEI = Institut National Supérieur des Classes Préparatoires
  aux Études d'Ingénieur.
  4. **Organisateurs** : cartes mises en valeur (badge doré
  « Co-organisatrice », logos plus grands, bandeau UNSTIM).
- La section autonome « Quatre façons d'aider » a disparu ; les 4 types
  (Vêtements • Jouets • Vivres • Dons financiers) restent dans le hero,
  le bandeau défilant et l'onglet Don.
- Guirlande permanente : plus de bouton pour l'éteindre.
- Musique : un seul bouton icône « ♪ » (cliquer = musique, recliquer =
  sourdine), sans texte en anglais. Même musique : « Jingle Bells
  (Calm) » de Kevin MacLeod.
- Reçu de remerciement caché au départ : il n'apparaît que quand le
  nom, le montant, l'opérateur et la capture sont remplis.
- `index.html` reste sous 1 Mo (affiche dédupliquée : le générateur
  réutilise l'image de l'affiche déjà dans la page ; logos des écoles
  redimensionnés et intégrés en base64).

## Paiement direct et tableau de bord — intégration Sebpay V2

Le flux manuel (Mobile Money + WhatsApp) reste le flux officiel tant
que le paiement direct n'est pas activé et testé. L'intégration Sebpay
est implémentée (code réel, API V2) et attend seulement les clés et
la base de données :

- `api/lib/sebpay.js` — client Sebpay V2 : Hosted Checkout
  (`POST /checkout/sessions`, `GET /checkout/sessions/{id}`),
  collecte directe (`POST /collections`, `GET /collections/{id}`),
  vérification de signature webhook HMAC, correspondance des statuts.
- `api/donations/create.js` — POST, crée un don (référence `NS-…`) ;
  si Sebpay est configuré, crée une session de checkout et renvoie
  `checkoutUrl` (redirection du donateur) ; sinon, flux manuel.
- `api/donations/list.js` — GET, liste + totaux (utilisé par le tableau de bord).
  **Protégé par mot de passe** : seuls les organisateurs connectés y ont
  accès (session signée, cookie HttpOnly, 12 h — voir ci-dessous).
- `api/donations/[id]/status.js` — GET, statut d'un don par id ou
  référence ; rafraîchit le statut auprès de Sebpay pour les dons
  en attente.
- `api/webhooks/sebpay.js` — POST, webhook Sebpay (signature HMAC
  vérifiée, idempotence via `webhook_deliveries`, statut final
  confirmé par un GET API, jamais cru sur le seul webhook).
- `api/lib/db.js` — Postgres (Vercel Postgres / Neon, voir ci-dessous).
- `db/schema.sql` — tables `donations` et `webhook_deliveries`.
- `api/auth/login.js` / `api/auth/logout.js` / `api/lib/auth.js` —
  connexion au tableau de bord : le mot de passe est comparé en temps
  constant avec la variable `DASHBOARD_PASSWORD`, puis une session
  signée (HMAC-SHA256, 12 h) est posée en cookie HttpOnly.
- `dashboard.html` — tableau de bord organisateurs (nom, montant,
  opérateur, statut, date, référence, totaux). **Accès protégé par
  mot de passe** : l'écran de connexion s'affiche d'abord, les dons
  ne se chargent qu'après connexion, et un bouton « Se déconnecter »
  est disponible. Si la base n'est pas configurée, la page l'explique
  au lieu de casser.
- `package.json` — dépendance `pg` (Postgres). `.env.example` — noms
  des variables seulement, jamais de valeurs.

Base choisie : **Postgres hébergé (Vercel Postgres, propulsé par Neon)**.
C'est la plus simple et fiable compatible Vercel serverless : pas de
serveur à gérer, connexions courtes avec pool, SQL standard, intégration
en un clic au projet Vercel, et les dons sont des données relationnelles
simples. Sans `DATABASE_URL`, les API répondent « base non configurée »
au lieu de casser.

### Faits Sebpay vérifiés (API V2, doc lue en navigateur live le 2026-12-09)

- Documentation : **https://app.sebpay.africa/en/docs** ; compte :
  https://app.sebpay.africa/auth/login. **Ne pas utiliser sebpay.bj :
  son certificat TLS est invalide.** À ne pas confondre avec SePay
  (Vietnam) ni SEB (banque suédoise). Support : support@sebpay.africa.
- **Environnement RÉEL (production) par défaut** : l'utilisatrice est
  en production, pas en sandbox. Clés `pk_live_…` / `sk_live_…`,
  base production **https://newapi.sebpay.africa/api/v1**.
  ⚠️ Incohérence notée : certains exemples de la doc utilisent aussi
  **https://newapi.sebpay.bj/api/v1** en production — on préfère
  `.africa` ; si l'API échoue, tester `.bj` via `SEBPAY_BASE_URL`.
  Sandbox (compte séparé, clés `pk_test_` / `sk_test_`) :
  **https://api.sandbox.sebpay.bj/api/v1**, `SEBPAY_ENVIRONMENT=sandbox`.
- **Authentification : pas de Bearer.** Deux en-têtes :
  `X-Public-Key` (`pk_live_…`) et `X-Secret-Key` (`sk_live_…`).
  Secret webhook : `whsec_…` (Settings > API Keys).
- **Hosted Checkout (recommandé)** : `POST /checkout/sessions`
  (amount, currency `XOF`, description, external_reference,
  redirect_url, callback_url, customer_name, customer_email,
  metadata, language `fr`), redirection vers `checkout_url`,
  session de 30 minutes, vérification par
  `GET /checkout/sessions/{id_or_reference}`,
  `transaction_status = "approved"`.
- **Collecte directe** : `POST /collections` (amount, currency,
  phone, operator, country `BJ`, external_reference, callback_url,
  return_url, customer_name, customer_email, otp_code) ;
  `GET /collections/{id_or_reference}`. L'API directe doit être
  autorisée sur demande depuis le tableau de bord, et exige une IP
  déclarée en production — préférer le Hosted Checkout pour commencer.
- **Webhooks** : URL = `callback_url` fournie à la création
  (`https://noel-solidarite-abomey.vercel.app/api/webhooks/sebpay`,
  https publique). En-tête de signature :
  `X-SebPay-Webhook-Signature`, format
  `t=<timestamp Unix>,v1=<HMAC-SHA256 de "timestamp.corps brut"
  avec le secret whsec_…>`. Requêtes de plus de 5 minutes refusées,
  comparaison en temps constant. Événements :
  `collection.approved`, `collection.rejected`, `checkout.approved`,
  `checkout.rejected`, `payout.approved`, `payout.rejected`
  (event_id `evt_…`). Le statut final est toujours confirmé par un
  GET API. Les événements `payout.*` ne changent pas le statut d'un don.
- **Opérateurs Bénin** : MTN Money (`mtn`), Moov Money (`moov`),
  Celtiis Money (`celtiis`), Coris Money (`coris`) ; pays `BJ`,
  indicatif +229, devise `XOF`. **Frais collecte Bénin : 2,7 %.**
  Limites : 60 écritures / 300 lectures par minute et par compte.
- **Production uniquement après KYC approuvé.** La sandbox est
  gratuite mais c'est un compte séparé.

### Activation sécurisée, étape par étape

1. **Compte Sebpay** : se connecter sur https://app.sebpay.africa,
   vérifier que le compte est actif et que le KYC est approuvé
   (obligatoire en production). Support : support@sebpay.africa.
2. **Clés** : dans le tableau de bord Sebpay (Settings > API Keys),
   récupérer la clé publique (`pk_live_…`), la clé secrète
   (`sk_live_…`) et le secret webhook (`whsec_…`). Ne jamais les
   mettre dans le repo, ni les envoyer par WhatsApp ou par chat.
3. **Base de données** : dans Vercel > Storage, créer une base
   Postgres (ou une base Neon et copier son `DATABASE_URL`), puis
   appliquer `db/schema.sql` (via `psql "$DATABASE_URL" -f db/schema.sql`
   ou l'éditeur SQL du tableau de bord de la base).
4. **Variables Vercel** : dans Vercel > Settings > Environment
   Variables, renseigner `SEBPAY_PUBLIC_KEY`, `SEBPAY_SECRET_KEY`,
   `SEBPAY_WEBHOOK_SECRET`, `SEBPAY_ENVIRONMENT=production`,
   `SEBPAY_BASE_URL=https://newapi.sebpay.africa/api/v1`,
   `DATABASE_URL`, `APP_URL=https://noel-solidarite-abomey.vercel.app`
   et `DASHBOARD_PASSWORD` (mot de passe du tableau de bord, choisi
   par l'organisatrice — voir « Tableau de bord protégé » ci-dessous).
   Redéployer après chaque ajout.
5. **Test réel de 100 FCFA** : ⚠️ **c'est un vrai paiement, pas un
   test sandbox** — l'environnement est la production. Faire un don
   de 100 FCFA via le site (Hosted Checkout), vérifier qu'il apparaît
   dans `dashboard.html`, que le webhook met bien le statut à
   `paid` et que le reçu est généré. Le flux manuel reste en place
   tant que ce test réel n'est pas validé.
6. **Puis seulement**, annoncer le paiement direct aux donateurs.
7. **Branchement du bouton sur le site (étape suivante)** : le site
   actuel propose encore le flux manuel ; pour activer le paiement
   en ligne dans l'onglet « Faire un don », appeler
   `POST /api/donations/create` avec `{ donorName, amount, operator,
   method: "checkout" }`, puis rediriger le donateur vers la
   `checkoutUrl` renvoyée. Le retour se fait sur `/#don?ref=NS-…`.
8. **Ne jamais** mettre de clé dans le repo, dans un commit, ni dans
   un message. Si une clé fuite, la révoquer immédiatement dans le
   tableau de bord Sebpay et en générer une nouvelle.

### Tableau de bord protégé par mot de passe

Le tableau de bord (`dashboard.html`, liste des dons et totaux) n'est
plus accessible à tout le monde : il demande un mot de passe.

- **Mot de passe** : choisi par l'organisatrice, à définir dans
  Vercel > Settings > Environment Variables sous le nom
  `DASHBOARD_PASSWORD`, puis redéployer. Ne jamais le mettre dans le
  repo, ni l'envoyer par WhatsApp ou par chat.
- **Fonctionnement** : l'écran de connexion s'affiche d'abord sur
  `dashboard.html` ; après connexion, une session signée (cookie
  HttpOnly, 12 h) donne accès à la liste des dons. Sans
  `DASHBOARD_PASSWORD` configuré, la connexion est impossible et la
  page l'indique. Un bouton « Se déconnecter » efface la session.
- **Technique** : `api/auth/login.js` (comparaison en temps constant,
  SHA-256 des deux côtés), `api/auth/logout.js`,
  `api/lib/auth.js` (session `expiry.HMAC-SHA256(expiry)`,
  vérification en temps constant), `api/donations/list.js` protégé
  par `requireDashboardAuth`. Les API publiques restent publiques :
  création de don (`create.js`), statut (`status.js`) et webhooks
  Sebpay ne passent pas par le tableau de bord.

## Paiement direct MTN MoMo — remplacé par Sebpay

Le flux actuel est manuel : Mobile Money + confirmation par capture
sur WhatsApp. C'est ce qui fonctionne aujourd'hui. Le paiement direct
passera par Sebpay (voir section ci-dessus), qui gère MTN MoMo, Moov
Money, Celtiis Cash et Coris Money au Bénin. Celtiis n'a pas d'API
publique officielle trouvée : garder le manuel pour Celtiis si besoin.
Ne jamais mettre de clés dans ce repo ni les envoyer par WhatsApp.
