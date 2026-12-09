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

Site statique, sans build : un seul fichier `index.html` (HTML + CSS + JS
inline). Les 3 images (affiche officielle, Saint Thomas d'Aquin, logo du
Club des Étudiantes Leaders) sont intégrées en data URI base64 dans
`index.html`, pour que le site fonctionne tel quel sur Vercel.

## Déploiement Vercel

Importer ce repo dans Vercel (Framework : Other / statique, pas de
commande de build). Adresse probable : `noel-solidarite-abomey.vercel.app`
(à confirmer après la connexion Vercel).

## Paiement direct MTN MoMo — pas encore intégré

Le flux actuel est manuel : Mobile Money + confirmation par capture
sur WhatsApp. C'est ce qui fonctionne aujourd'hui.

Le paiement direct demande l'API officielle MTN MoMo (pas open source) :
compte développeur sur momodeveloper.mtn.com, produit Collections,
clé d'abonnement, API User + API Key, backend pour garder les secrets,
et demande Go Live avec un compte **MTN MoMo Business** au Bénin.
Celtiis n'a pas d'API publique officielle trouvée : garder le manuel.
Ne jamais mettre de clés dans ce repo ni les envoyer par WhatsApp.
