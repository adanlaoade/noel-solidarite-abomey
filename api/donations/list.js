// GET /api/donations/list — liste des dons + totaux (tableau de bord).
// Protégé : réservé aux organisateurs connectés (session tableau de bord,
// voir api/lib/auth.js). Sans session valide : 401 { ok:false }.
// Sans base : répond 200 avec configured:false et un message explicite,
// pour que la page dashboard.html l'explique au lieu de casser.
const { isDbConfigured, query } = require('../lib/db');
const { requireDashboardAuth } = require('../lib/auth');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }
  if (!requireDashboardAuth(req, res)) return;
  if (!isDbConfigured()) {
    return res.status(200).json({
      ok: true,
      configured: false,
      donations: [],
      totals: { count: 0, total_amount: 0, paid_amount: 0, by_status: {}, by_operator: {} },
      message:
        'Base de données non configurée : créez une base Vercel Postgres (ou Neon), ' +
        'appliquez db/schema.sql, puis renseignez DATABASE_URL dans Vercel > Settings > Environment Variables.',
    });
  }
  try {
    const status = String(req.query.status || '').trim();
    const where = status ? 'WHERE status = $1' : '';
    const params = status ? [status] : [];
    const rows = await query(
      'SELECT id, reference, donor_name, amount, operator, phone, status, sebpay_reference, created_at ' +
      'FROM donations ' + where + ' ORDER BY created_at DESC LIMIT 500',
      params
    );
    const totals = await query(
      "SELECT COUNT(*)::int AS count, COALESCE(SUM(amount),0)::int AS total_amount, " +
      "COALESCE(SUM(amount) FILTER (WHERE status = 'paid'),0)::int AS paid_amount FROM donations"
    );
    const byStatus = await query('SELECT status, COUNT(*)::int AS n FROM donations GROUP BY status');
    const byOperator = await query('SELECT operator, COUNT(*)::int AS n FROM donations GROUP BY operator');
    return res.status(200).json({
      ok: true,
      configured: true,
      donations: rows.rows,
      totals: {
        count: totals.rows[0].count,
        total_amount: totals.rows[0].total_amount,
        paid_amount: totals.rows[0].paid_amount,
        by_status: Object.fromEntries(byStatus.rows.map((r) => [r.status, r.n])),
        by_operator: Object.fromEntries(byOperator.rows.map((r) => [r.operator, r.n])),
      },
    });
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') {
      return res.status(200).json({ ok: true, configured: false, donations: [], totals: { count: 0, total_amount: 0, paid_amount: 0, by_status: {}, by_operator: {} }, message: 'Base de données non configurée.' });
    }
    console.error('list donations error', err);
    return res.status(500).json({ ok: false, error: 'server_error' });
  }
};
