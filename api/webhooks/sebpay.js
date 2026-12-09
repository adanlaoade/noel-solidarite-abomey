// POST /api/webhooks/sebpay — réception des notifications de paiement Sebpay.
// Sécurité :
//  - refuse tout appel si SEBPAY_WEBHOOK_SECRET n'est pas configuré ;
//  - vérifie la signature HMAC SHA-256 du corps brut (nom d'en-tête à confirmer
//    dans la doc Sebpay, voir api/lib/sebpay.js) ;
//  - idempotence : un event_id déjà vu est ignoré (table webhook_deliveries).
// ⚠️ La correspondance exacte des types d'événements Sebpay (réussite / échec)
// et le nom de l'en-tête de signature sont À CONFIRMER dans la documentation
// du tableau de bord Sebpay avant activation.
const { isDbConfigured, query, dbNotConfiguredResponse } = require('../lib/db');
const { verifyWebhookSignature } = require('../lib/sebpay');

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function mapStatus(event) {
  const t = String((event && (event.type || event.event)) || '').toLowerCase();
  if (t.includes('success') || t.includes('completed') || t.includes('paid') || t.includes('paye') || t.includes('payé')) return 'paid';
  if (t.includes('fail') || t.includes('cancel') || t.includes('annul') || t.includes('refus')) return 'failed';
  return 'pending';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }
  if (!process.env.SEBPAY_WEBHOOK_SECRET) {
    return res.status(503).json({
      ok: false,
      error: 'webhook_not_configured',
      message: 'Webhook Sebpay non configuré : renseignez SEBPAY_WEBHOOK_SECRET dans Vercel.',
    });
  }
  if (!isDbConfigured()) return dbNotConfiguredResponse(res);

  let raw;
  try {
    raw = await readRawBody(req);
  } catch (e) {
    return res.status(400).json({ ok: false, error: 'bad_body' });
  }
  const signatureHeader =
    req.headers[process.env.SEBPAY_WEBHOOK_SIGNATURE_HEADER || 'x-sebpay-signature'] ||
    req.headers['x-sebpay-signature'];
  const check = verifyWebhookSignature(raw, signatureHeader);
  if (!check.ok) {
    return res.status(401).json({ ok: false, error: 'bad_signature', reason: check.reason });
  }

  let event;
  try {
    event = JSON.parse(raw.toString('utf8'));
  } catch (e) {
    return res.status(400).json({ ok: false, error: 'invalid_json' });
  }
  const eventId = String(event.id || event.event_id || event.reference || '');
  if (!eventId) return res.status(400).json({ ok: false, error: 'missing_event_id' });
  const donationRef = String(
    (event.data && (event.data.reference || event.data.merchant_reference)) ||
    event.reference || event.merchant_reference || ''
  );
  const status = mapStatus(event);

  try {
    const inserted = await query(
      'INSERT INTO webhook_deliveries (event_id, event_type, payload, donation_reference) ' +
      'VALUES ($1, $2, $3, $4) ON CONFLICT (event_id) DO NOTHING RETURNING event_id',
      [eventId, String(event.type || event.event || ''), event, donationRef || null]
    );
    if (!inserted.rows.length) {
      // Événement déjà traité : idempotence.
      return res.status(200).json({ ok: true, duplicate: true });
    }
    if (donationRef) {
      await query(
        "UPDATE donations SET status = $1, sebpay_reference = COALESCE(sebpay_reference, $2), updated_at = now() " +
        'WHERE reference = $2 OR sebpay_reference = $2',
        [status, donationRef]
      );
    }
    return res.status(200).json({ ok: true, status });
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') return dbNotConfiguredResponse(res);
    console.error('webhook error', err);
    return res.status(500).json({ ok: false, error: 'server_error' });
  }
};
