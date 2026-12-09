// POST /api/auth/logout — déconnexion du tableau de bord : efface le cookie.
const { sessionCookieHeader } = require('../lib/auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }
  res.setHeader('Set-Cookie', sessionCookieHeader('', 0));
  return res.status(200).json({ ok: true });
};
