// GET /api/donations/[id]/status — statut d'un don par id (UUID) ou référence (NS-...).
// Si le don est en attente avec une référence Sebpay, le statut est rafraîchi
// auprès de l'API Sebpay (GET /checkout/sessions/{id}, puis /collections/{id})
// avant d'être renvoyé — la source de vérité reste Sebpay, jamais le cache.
// Sans base : 503 explicite. Sans clés Sebpay : statut en base tel quel.
const { isDbConfigured, query, dbNotConfiguredResponse } = require('../../lib/db');
const { isSebpayConfigured, getCheckoutSession, getCollection } = require('../../lib/sebpay');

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
    let donation = rows.rows[0];

    // Rafraîchissement Sebpay pour les dons en attente.
    if (donation.status === 'pending' && donation.sebpay_reference && isSebpayConfigured()) {
      try {
        let refreshed = await getCheckoutSession(donation.sebpay_reference);
        if (!refreshed.ok) refreshed = await getCollection(donation.sebpay_reference);
        if (refreshed.ok && refreshed.status && refreshed.status !== donation.status) {
          const updated = await query(
            'UPDATE donations SET status = $1, updated_at = now() WHERE reference = $2 ' +
            'RETURNING id, reference, donor_name, amount, operator, status, sebpay_reference, created_at, updated_at',
            [refreshed.status, donation.reference]
          );
          if (updated.rows.length) donation = updated.rows[0];
        }
      } catch (e) {
        // Sebpay injoignable : on renvoie le statut en base, sans casser.
        console.error('donation status refresh error', e);
      }
    }
    return res.status(200).json({ ok: true, donation });
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') return dbNotConfiguredResponse(res);
    console.error('donation status error', err);
    return res.status(500).json({ ok: false, error: 'server_error' });
  }
};
