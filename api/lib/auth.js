// Authentification du tableau de bord des organisateurs.
// Principe : le mot de passe est choisi par l'organisatrice et vit
// uniquement dans la variable d'environnement Vercel DASHBOARD_PASSWORD
// (jamais dans le repo, jamais dans le chat). Après connexion, le serveur
// pose un cookie HttpOnly contenant une session signée :
//   expiry.timestamp + HMAC-SHA256(expiry) avec DASHBOARD_PASSWORD comme clé.
// Aucune donnée de session n'est stockée côté serveur ; la signature
// suffit à vérifier le cookie. Session : 12 heures.
const crypto = require('crypto');

const COOKIE_NAME = 'dashboard_session';
const SESSION_MS = 12 * 60 * 60 * 1000; // 12 heures

function getPassword() {
  return process.env.DASHBOARD_PASSWORD || '';
}

function sha256(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest();
}

// Comparaison en temps constant de deux chaînes (hash SHA-256 des deux côtés).
function safeEqual(a, b) {
  const ha = sha256(a);
  const hb = sha256(b);
  if (ha.length !== hb.length) return false;
  return crypto.timingSafeEqual(ha, hb);
}

function signExpiry(expiry) {
  return crypto
    .createHmac('sha256', getPassword())
    .update(String(expiry), 'utf8')
    .digest('hex');
}

function makeSessionValue() {
  const expiry = Date.now() + SESSION_MS;
  return expiry + '.' + signExpiry(expiry);
}

function parseCookieHeader(req) {
  const header = (req.headers && req.headers.cookie) || '';
  const out = {};
  header.split(';').forEach(function (part) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  });
  return out;
}

function isSessionValid(req) {
  const password = getPassword();
  if (!password) return false;
  const value = parseCookieHeader(req)[COOKIE_NAME];
  if (!value) return false;
  const dot = value.indexOf('.');
  if (dot <= 0) return false;
  const expiry = Number(value.slice(0, dot));
  const signature = value.slice(dot + 1);
  if (!Number.isFinite(expiry) || expiry <= Date.now()) return false;
  // La signature est un hex HMAC-SHA256 (64 caractères) : comparaison
  // en temps constant sur les buffers.
  const expected = Buffer.from(signExpiry(expiry), 'utf8');
  const actual = Buffer.from(signature, 'utf8');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function sessionCookieHeader(value, maxAgeSeconds) {
  return (
    COOKIE_NAME +
    '=' +
    value +
    '; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=' +
    maxAgeSeconds
  );
}

// Vérifie la session du tableau de bord. Renvoie true si autorisé,
// sinon répond 401 JSON et renvoie false.
function requireDashboardAuth(req, res) {
  if (isSessionValid(req)) return true;
  res.status(401).json({ ok: false, error: 'unauthorized' });
  return false;
}

module.exports = {
  COOKIE_NAME,
  SESSION_MS,
  getPassword,
  safeEqual,
  makeSessionValue,
  sessionCookieHeader,
  isSessionValid,
  requireDashboardAuth,
};
