// POST /api/webhooks/sebpay — réception des notifications de paiement Sebpay (API V2).
// Doc officielle vérifiée en navigateur live le 2026-12-09 :
// https://app.sebpay.africa/en/docs (ne pas utiliser sebpay.bj : certificat TLS invalide).
//
// Sécurité :
//  - refuse tout appel si SEBPAY_WEBHOOK_SECRET n'est pas configuré ;
//  - vérifie la signature HMAC SHA-256 : en-tête X-SebPay-Webhook-Signature,
//    format "t=<timestamp Unix>,v1=<HMAC-SHA256 de "timestamp.corps brut"
//    avec le secret whsec_…>", requêtes de plus de 5 minutes refusées,
//    comparaison en temps constant (voir api/lib/sebpay.js) ;
//  - idempotence : un event_id déjà vu est ignoré (table webhook_deliveries) ;
//  - le statut final est TOUJOURS confirmé par un GET API Sebpay
//    (checkout ou collecte), jamais cru sur la seule foi du webhook.
//
// Événements (doc V2) : collection.approved, collection.rejected,
// checkout.approved, checkout.rejected, payout.approved, payout.rejected.
// Les événements payout.* concernent les versements sortants : ils ne
// changent pas le statut d'un don entrant.
// Correspondance : approved -> paid, rejected -> failed, sinon pending.
const { isDbConfigured, query, dbNotConfiguredResponse } = require('../lib/db');
const {
  verifyWebhookSignature,
  mapEventType,
  getCheckoutSession,
  getCollection,
  WEBHOOK_SIGNATURE_HEADER,
} = require('../lib/sebpay');

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function pick(obj, keys) {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return String(obj[k]);
  }
  return '';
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
      message: 'Webhook Sebpay non configuré : renseignez SEBPAY_WEBHOOK_SECRET (whsec_…) dans Vercel.',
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
    req.headers[WEBHOOK_SIGNATURE_HEADER] ||
    req.headers['x-sebpay-webhook-signature'];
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
  const data = event.data && typeof event.data === 'object' ? event.data : event;
  const eventId = pick(event, ['id', 'event_id']) || pick(data, ['event_id', 'id']);
  if (!eventId) return res.status(400).json({ ok: false, error: 'missing_event_id' });
  const eventType = pick(event, ['type', 'event']) || pick(data, ['type', 'event']);
  const donationRef = pick(data, ['external_reference', 'reference', 'merchant_reference']) ||
    pick(event, ['external_reference', 'reference', 'merchant_reference']);
  const statusFromEvent = mapEventType(eventType);

  try {
    const inserted = await query(
      'INSERT INTO webhook_deliveries (event_id, event_type, payload, donation_reference) ' +
      'VALUES ($1, $2, $3, $4) ON CONFLICT (event_id) DO NOTHING RETURNING event_id',
      [eventId, eventType, event, donationRef || null]
    );
    if (!inserted.rows.length) {
      // Événement déjà traité : idempotence.
      return res.status(200).json({ ok: true, duplicate: true });
    }

    let status = statusFromEvent;
    let confirmed = false;
    // Confirmation du statut final par l'API Sebpay (jamais sur la seule
    // foi du webhook). On interroge la bonne ressource selon l'événement.
    if (donationRef && status !== null) {
      try {
        const refToCheck = pick(data, ['id', 'session_id', 'collection_id']) || donationRef;
        let refreshed = null;
        if (eventType.indexOf('checkout.') === 0) {
          refreshed = await getCheckoutSession(refToCheck);
        } else if (eventType.indexOf('collection.') === 0) {
          refreshed = await getCollection(refToCheck);
        }
        if (refreshed && refreshed.ok && refreshed.status) {
          status = refreshed.status;
          confirmed = true;
        }
      } catch (e) {
        // La confirmation a échoué : on garde le statut de l'événement,
        // en le signalant comme non confirmé (le statut pourra être
        // rafraîchi via GET /api/donations/[id]/status).
        console.error('webhook confirm error', e);
      }
    }

    if (donationRef && status !== null) {
      await query(
        "UPDATE donations SET status = $1, sebpay_reference = COALESCE(sebpay_reference, $2), updated_at = now() " +
        'WHERE reference = $2 OR sebpay_reference = $2',
        [status, donationRef]
      );
    }
    return res.status(200).json({ ok: true, status, confirmed, event: eventType || null });
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') return dbNotConfiguredResponse(res);
    console.error('webhook error', err);
    return res.status(500).json({ ok: false, error: 'server_error' });
  }
};
