// POST /api/donations/create — enregistre un don (référence locale) et,
// quand Sebpay est activé, lance le paiement direct (Hosted Checkout par
// défaut, collecte directe si method = "collection", flux manuel si
// method = "manual" ou si Sebpay n'est pas configuré).
// Sans base de données : répond 201 avec stored:false et les instructions
// manuelles — le don n'est PAS prétendu enregistré. Sans clés Sebpay :
// le don est enregistré avec le statut "manual" (flux WhatsApp actuel).
// Environnement RÉEL (production) par défaut : le test se fait avec un
// tout petit montant réel (100 FCFA), pas en sandbox.
const crypto = require('crypto');
const { isDbConfigured, query, dbNotConfiguredResponse } = require('../lib/db');
const { createPayment, isSebpayConfigured } = require('../lib/sebpay');

const OPERATORS = ['MTN MoMo', 'Moov Money', 'Celtiis', 'Celtiis Cash'];
const MANUAL = {
  beneficiary: 'AGBOMAWADAN Diane',
  celtiis: '01 41 63 01 36',
  mtn: '01 52 11 13 36',
  whatsapp: '+229 01 92 89 68 05',
  motif: 'Noël Solidarité',
};

function makeReference() {
  const d = new Date();
  const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
  return 'NS-' + ymd + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};
  const donorName = String(body.donorName || body.name || '').trim();
  const donorEmail = String(body.donorEmail || body.email || '').trim().slice(0, 120) || undefined;
  const amount = parseInt(body.amount, 10);
  const operator = String(body.operator || '').trim();
  const phone = String(body.phone || '').trim().slice(0, 32);
  const method = String(body.method || 'checkout').trim().toLowerCase();
  if (['checkout', 'collection', 'manual'].indexOf(method) === -1) {
    return res.status(400).json({ ok: false, error: 'invalid_method', message: 'Méthode invalide (checkout, collection, manual).' });
  }

  if (donorName.length < 2 || donorName.length > 100) {
    return res.status(400).json({ ok: false, error: 'invalid_name', message: 'Nom du donateur invalide (2 à 100 caractères).' });
  }
  if (!Number.isInteger(amount) || amount < 100 || amount > 10000000) {
    return res.status(400).json({ ok: false, error: 'invalid_amount', message: 'Montant invalide (100 à 10 000 000 FCFA).' });
  }
  if (OPERATORS.indexOf(operator) === -1) {
    return res.status(400).json({ ok: false, error: 'invalid_operator', message: 'Opérateur invalide (MTN MoMo, Moov Money, Celtiis, Celtiis Cash).' });
  }

  const reference = makeReference();

  if (!isDbConfigured()) {
    // Pas de base : on ne prétend pas enregistrer. Le flux manuel reste la référence.
    return res.status(201).json({
      ok: true,
      stored: false,
      reference,
      status: 'manual',
      message: 'Don non enregistré en base (DATABASE_URL non configurée). Suivez les instructions manuelles ci-dessous.',
      manual: MANUAL,
      payment: { configured: false, message: 'Paiement direct Sebpay non configuré — flux manuel.' },
    });
  }

  // 1) Enregistrement du don en base. Un échec ici (table manquante,
  // base injoignable, délai dépassé) est une erreur base de données :
  // on le dit clairement au lieu d'un vague "server_error".
  let donation;
  try {
    const inserted = await query(
      'INSERT INTO donations (reference, donor_name, amount, operator, phone, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, reference, donor_name, amount, operator, status, created_at',
      [reference, donorName, amount, operator, phone || null, 'manual']
    );
    donation = inserted.rows[0];
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') return dbNotConfiguredResponse(res);
    console.error('create donation db error', err && err.code ? err.code : err);
    return res.status(500).json({
      ok: false,
      error: 'db_error',
      message: 'Base de données indisponible ou tables manquantes : vérifiez que la base Postgres est liée au projet et que db/schema.sql a été appliqué. En attendant, utilisez le paiement manuel par Mobile Money.',
    });
  }

  // 2) Paiement direct Sebpay (Hosted Checkout par défaut).
  // La collecte directe exige un téléphone ; sans lui, on retombe
  // sur le flux manuel avec une explication claire.
  // Un échec Sebpay ne casse pas la requête : la réponse contient
  // l'erreur explicite et le flux manuel en secours.
  let payment = { ok: false, configured: false, error: 'manual_flow', message: 'Flux manuel choisi.' };
  if (method !== 'manual' && isSebpayConfigured()) {
    if (method === 'collection' && !phone) {
      payment = { ok: false, configured: true, error: 'missing_phone', message: 'Numéro de téléphone requis pour la collecte directe — utilisez le checkout ou le flux manuel.' };
    } else {
      try {
        payment = await createPayment({ reference, amount, operator, phone, donorName, donorEmail, method });
      } catch (err) {
        console.error('create donation sebpay error', err);
        payment = { ok: false, configured: true, error: 'sebpay_error', message: 'Le service de paiement Sebpay ne répond pas pour le moment. Réessayez dans quelques instants ou utilisez le paiement manuel par Mobile Money.' };
      }
    }
  } else if (method !== 'manual') {
    const { notConfiguredPayload } = require('../lib/sebpay');
    payment = notConfiguredPayload();
  }

  // Succès Sebpay : le don passe en attente, avec la référence Sebpay,
  // et la réponse contient l'URL de paiement (checkout) vers laquelle
  // rediriger le donateur. Le flux manuel reste toujours indiqué.
  // Si cette mise à jour échoue, on renvoie quand même la réponse :
  // le donateur a déjà son URL de paiement.
  if (payment.ok) {
    const sebpayRef = payment.sessionId || payment.collectionId || null;
    try {
      const updated = await query(
        "UPDATE donations SET status = 'pending', sebpay_reference = $2, updated_at = now() WHERE reference = $1 " +
        'RETURNING id, reference, donor_name, amount, operator, status, sebpay_reference, created_at',
        [reference, sebpayRef]
      );
      if (updated.rows.length) donation = updated.rows[0];
    } catch (err) {
      console.error('create donation update error', err && err.code ? err.code : err);
    }
  }

  return res.status(201).json({
    ok: true,
    stored: true,
    donation,
    manual: MANUAL,
    payment,
  });
};
