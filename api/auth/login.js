// POST /api/auth/login — connexion au tableau de bord des organisateurs.
// Corps : { password }. Compare le mot de passe avec la variable
// d'environnement DASHBOARD_PASSWORD en temps constant (SHA-256 des deux
// côtés). Si correct : pose un cookie HttpOnly de session signée (12 h).
// Si le mot de passe est faux OU si DASHBOARD_PASSWORD est absent :
// 401 { ok:false } sans indiquer lequel.
const { getPassword, safeEqual, makeSessionValue, sessionCookieHeader, SESSION_MS } = require('../lib/auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (e) {
      body = {};
    }
  }
  body = body || {};
  const password = String(body.password || '');
  const expected = getPassword();
  if (!expected || !password || !safeEqual(password, expected)) {
    return res.status(401).json({ ok: false });
  }
  res.setHeader('Set-Cookie', sessionCookieHeader(makeSessionValue(), Math.floor(SESSION_MS / 1000)));
  return res.status(200).json({ ok: true });
};
