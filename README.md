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

## Paiement direct et tableau de bord — échafaudage Sebpay (v5)

Le flux manuel (Mobile Money + WhatsApp) reste le flux officiel tant
que le paiement direct n'est pas activé. L'échafaudage est prêt :

- `api/donations/create.js` — POST, crée un don (référence `NS-…`).
- `api/donations/list.js` — GET, liste + totaux (utilisé par le tableau de bord).
- `api/donations/[id]/status.js` — GET, statut d'un don par id ou référence.
- `api/webhooks/sebpay.js` — POST, webhook Sebpay (signature HMAC,
  idempotence via `webhook_deliveries`).
- `api/lib/db.js` — Postgres (Vercel Postgres / Neon, voir ci-dessous).
- `api/lib/sebpay.js` — client Sebpay (inactif sans clés, endpoints à confirmer).
- `db/schema.sql` — tables `donations` et `webhook_deliveries`.
- `dashboard.html` — tableau de bord organisateurs (nom, montant,
  opérateur, statut, date, référence, totaux). Si la base n'est pas
  configurée, la page l'explique au lieu de casser.
- `package.json` — dépendance `pg` (Postgres). `.env.example` — noms
  des variables seulement, jamais de valeurs.

Base choisie : **Postgres hébergé (Vercel Postgres, propulsé par Neon)**.
C'est la plus simple et fiable compatible Vercel serverless : pas de
serveur à gérer, connexions courtes avec pool, SQL standard, intégration
en un clic au projet Vercel, et les dons sont des données relationnelles
simples. Sans `DATABASE_URL`, les API répondent « base non configurée »
au lieu de casser.

### Activation sécurisée, étape par étape

1. **Compte Sebpay** : créer un compte sur https://sebpay.bj et
   compléter le KYC/KYB (obligatoire). Support : support@sebpay.africa.
   La sandbox est gratuite : tout tester d'abord en sandbox.
2. **Clés** : dans le tableau de bord Sebpay, récupérer la clé API, la
   clé secrète et le secret webhook. Ne jamais les mettre dans le repo,
   ni les envoyer par WhatsApp ou par chat.
3. **Documentation exacte** : dans le tableau de bord Sebpay, ouvrir
   la documentation API (https://sebpay.bj/en/docs) et noter :
   l'endpoint de création de paiement, l'authentification exacte,
   le format de réponse, l'URL du webhook à déclarer
   (`https://noel-solidarite-abomey.vercel.app/api/webhooks/sebpay`),
   le nom de l'en-tête de signature et les types d'événements.
   Les pages de cette doc n'étaient pas lisibles en extraction texte :
   ces éléments sont à confirmer là-bas, pas à deviner.
4. **Compléter le code** : dans `api/lib/sebpay.js`, remplacer la
   fonction `createPayment` (actuellement un refus explicite) par
   l'appel réel documenté, et ajuster si besoin le nom de l'en-tête
   de signature (`SEBPAY_WEBHOOK_SIGNATURE_HEADER`) et la
   correspondance des statuts dans `api/webhooks/sebpay.js`.
5. **Variables Vercel** : dans Vercel > Settings > Environment
   Variables, renseigner `SEBPAY_API_KEY`, `SEBPAY_SECRET_KEY`,
   `SEBPAY_WEBHOOK_SECRET`, `SEBPAY_ENVIRONMENT` (`sandbox` puis
   `production`), `SEBPAY_BASE_URL`, `DATABASE_URL`, `APP_URL`.
   Redéployer après chaque ajout.
6. **Base de données** : dans Vercel > Storage, créer une base
   Postgres (ou une base Neon et copier son `DATABASE_URL`), puis
   appliquer `db/schema.sql` (via `psql "$DATABASE_URL" -f db/schema.sql`
   ou l'éditeur SQL du tableau de bord de la base).
7. **Test sandbox** : avec `SEBPAY_ENVIRONMENT=sandbox`, faire un don
   test (ex. 100 FCFA) via le site, vérifier qu'il apparaît dans
   `dashboard.html` et que le webhook met bien le statut à jour.
8. **Petit don réel** : passer `SEBPAY_ENVIRONMENT=production`, faire
   un petit don réel (ex. 100 FCFA), vérifier le statut et le reçu,
   puis seulement annoncer le paiement direct aux donateurs.
9. **Ne jamais** mettre de clé dans le repo, dans un commit, ni dans
   un message. Si une clé fuite, la révoquer immédiatement dans le
   tableau de bord Sebpay et en générer une nouvelle.

## Paiement direct MTN MoMo — pas intégré (remplacé par Sebpay)

Le flux actuel est manuel : Mobile Money + confirmation par capture
sur WhatsApp. C'est ce qui fonctionne aujourd'hui. Le paiement direct
passera par Sebpay (voir section ci-dessus), qui gère MTN MoMo, Moov
Money et Celtiis Cash au Bénin. Celtiis n'a pas d'API publique officielle
trouvée : garder le manuel pour Celtiis si besoin.
Ne jamais mettre de clés dans ce repo ni les envoyer par WhatsApp.
