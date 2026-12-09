// GET /api/donations/[id]/status — statut d'un don par id (UUID) ou référence (NS-...).
// Sans base : 503 explicite.
const { isDbConfigured, query, dbNotConfiguredResponse } = require('../../lib/db');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }
  if (!isDbConfigured()) return dbNotConfiguredResponse(res);
  const id = String((req.query && req.query.id) || '').trim();
  if (!id) return res.status(400).json({ ok: false, error: 'missing_id' });
  try {
    const rows = await query(
      'SELECT id, reference, donor_name, amount, operator, status, sebpay_reference, created_at, updated_at ' +
      'FROM donations WHERE id::text = $1 OR reference = $1 LIMIT 1',
      [id]
    );
    if (!rows.rows.length) return res.status(404).json({ ok: false, error: 'not_found' });
    return res.status(200).json({ ok: true, donation: rows.rows[0] });
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') return dbNotConfiguredResponse(res);
    console.error('donation status error', err);
    return res.status(500).json({ ok: false, error: 'server_error' });
  }
};
