// POST /api/donations/create — enregistre un don (référence locale) et,
// quand Sebpay sera activé, lance le paiement direct.
// Sans base de données : répond 201 avec stored:false et les instructions
// manuelles — le don n'est PAS prétendu enregistré. Sans clés Sebpay :
// le don est enregistré avec le statut "manual" (flux WhatsApp actuel).
const crypto = require('crypto');
const { isDbConfigured, query, dbNotConfiguredResponse } = require('../lib/db');
const { createPayment } = require('../lib/sebpay');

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
  const amount = parseInt(body.amount, 10);
  const operator = String(body.operator || '').trim();
  const phone = String(body.phone || '').trim().slice(0, 32);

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

  try {
    const inserted = await query(
      'INSERT INTO donations (reference, donor_name, amount, operator, phone, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, reference, donor_name, amount, operator, status, created_at',
      [reference, donorName, amount, operator, phone || null, 'manual']
    );
    const donation = inserted.rows[0];

    // Paiement direct Sebpay (inactif tant que les endpoints ne sont pas confirmés).
    const payment = await createPayment({ reference, amount, operator, phone, donorName });

    return res.status(201).json({
      ok: true,
      stored: true,
      donation,
      manual: MANUAL,
      payment,
    });
  } catch (err) {
    if (err.code === 'DB_NOT_CONFIGURED') return dbNotConfiguredResponse(res);
    console.error('create donation error', err);
    return res.status(500).json({ ok: false, error: 'server_error', message: 'Erreur serveur, réessayez ou utilisez le flux manuel WhatsApp.' });
  }
};
