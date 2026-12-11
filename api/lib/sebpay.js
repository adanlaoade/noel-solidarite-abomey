// Client Sebpay — API V2 (SEBPAY AFRICA).
// Documentation officielle vérifiée en navigateur live le 2026-12-09 :
// https://app.sebpay.africa/en/docs (compte https://app.sebpay.africa/auth/login).
// ⚠️ Ne pas utiliser sebpay.bj : son certificat TLS est invalide (NET::ERR_CERT_COMMON_NAME_INVALID).
// À ne pas confondre avec SePay (Vietnam) ni SEB (banque suédoise).
//
// Faits vérifiés (doc V2) :
// - Base sandbox : https://api.sandbox.sebpay.bj/api/v1
//   Base production : https://newapi.sebpay.africa/api/v1
//   ⚠️ Incohérence notée : certains exemples de la doc utilisent aussi
//   https://newapi.sebpay.bj/api/v1 en production. On préfère le domaine
//   .africa en production ; si un appel échoue, tester l'autre domaine
//   en définissant SEBPAY_BASE_URL, puis le noter ici.
// - Authentification : PAS de Bearer. Deux en-têtes :
//   X-Public-Key (pk_test_… / pk_live_…) et X-Secret-Key (sk_test_… / sk_live_…).
//   Secret webhook : whsec_… (Settings > API Keys du tableau de bord Sebpay).
// - Hosted Checkout (recommandé) : POST /checkout/sessions, redirection vers
//   checkout_url, session de 30 minutes, vérification par
//   GET /checkout/sessions/{id_or_reference}, transaction_status = "approved".
// - Collecte directe : POST /collections (API directe à autoriser sur demande
//   depuis le tableau de bord, IP déclarée exigée en production).
// - Webhooks : en-tête X-SebPay-Webhook-Signature, format t=<timestamp Unix>,
//   v1=<HMAC-SHA256 de "timestamp.corps brut" avec le secret whsec_…>.
//   Refuser les requêtes de plus de 5 minutes, comparaison en temps constant.
//   Événements : collection.approved, collection.rejected, checkout.approved,
//   checkout.rejected, payout.approved, payout.rejected (event_id evt_…).
//   Toujours confirmer le statut final par un GET API.
// - Opérateurs Bénin : MTN Money (mtn), Moov Money (moov), Celtiis Money
//   (celtiis), Coris Money (coris) ; pays BJ, indicatif +229, devise XOF.
//   Frais collecte Bénin : 2,7 %. Limites : 60 écritures / 300 lectures
//   par minute et par compte.
// - Sandbox : compte séparé, clés pk_test_/sk_test_, transactions sans fonds
//   réels. Production : clés pk_live_/sk_live_, uniquement après KYC approuvé.
//
// Aucune clé n'est jamais écrite en dur : tout vient des variables
// d'environnement (voir .env.example). Sans clés, les fonctions répondent
// "non configuré" sans casser le site ni le flux manuel.
const crypto = require('crypto');

const SANDBOX_BASE_URL = 'https://api.sandbox.sebpay.bj/api/v1';
const PRODUCTION_BASE_URL = 'https://newapi.sebpay.africa/api/v1';
// Variante vue dans les exemples de la doc (à tester si .africa échoue) :
const PRODUCTION_BASE_URL_ALT = 'https://newapi.sebpay.bj/api/v1';

const WEBHOOK_SIGNATURE_HEADER = 'x-sebpay-webhook-signature';
const WEBHOOK_MAX_AGE_SECONDS = 300; // 5 minutes, selon la doc Sebpay.
// Délai maximal d'un appel à l'API Sebpay : sans timeout, un appel lent
// bloque la fonction serverless jusqu'à ce que Vercel la coupe (~15 s)
// et le donateur voit un vague "problème de serveur".
const SEBPAY_REQUEST_TIMEOUT_MS = 10000;

// Codes opérateurs Sebpay (doc V2, Bénin).
const OPERATOR_CODES = {
  'MTN MoMo': 'mtn',
  MTN: 'mtn',
  mtn: 'mtn',
  'Moov Money': 'moov',
  Moov: 'moov',
  moov: 'moov',
  Celtiis: 'celtiis',
  'Celtiis Cash': 'celtiis',
  celtiis: 'celtiis',
  'Coris Money': 'coris',
  Coris: 'coris',
  coris: 'coris',
};

function defaultBaseUrl(environment) {
  return environment === 'production' ? PRODUCTION_BASE_URL : SANDBOX_BASE_URL;
}

function sebpayConfig() {
  // Environnement RÉEL par défaut : l'utilisatrice est en production
  // (clés pk_live_/sk_live_). La sandbox reste possible en définissant
  // SEBPAY_ENVIRONMENT=sandbox (clés pk_test_/sk_test_, compte séparé).
  const environment = (process.env.SEBPAY_ENVIRONMENT || 'production').trim().toLowerCase();
  // SEBPAY_PUBLIC_KEY est le nom officiel (pk_test_/pk_live_).
  // SEBPAY_API_KEY est conservé comme alias historique de l'échafaudage.
  const publicKey = (process.env.SEBPAY_PUBLIC_KEY || process.env.SEBPAY_API_KEY || '').trim();
  return {
    publicKey,
    secretKey: (process.env.SEBPAY_SECRET_KEY || '').trim(),
    webhookSecret: (process.env.SEBPAY_WEBHOOK_SECRET || '').trim(),
    environment: environment === 'production' ? 'production' : 'sandbox',
    baseUrl: (process.env.SEBPAY_BASE_URL || '').trim() || defaultBaseUrl(environment),
    appUrl: (process.env.APP_URL || 'https://noel-solidarite-abomey.vercel.app').replace(/\/$/, ''),
  };
}

function isSebpayConfigured() {
  const c = sebpayConfig();
  return Boolean(c.publicKey && c.secretKey);
}

function notConfiguredPayload() {
  return {
    ok: false,
    configured: false,
    error: 'sebpay_not_configured',
    message:
      'Paiement direct Sebpay non configuré : dans le tableau de bord Sebpay ' +
      '(https://app.sebpay.africa, Settings > API Keys), récupérez la clé publique ' +
      '(pk_test_/pk_live_), la clé secrète (sk_test_/sk_live_) et le secret webhook ' +
      '(whsec_…), puis renseignez SEBPAY_PUBLIC_KEY, SEBPAY_SECRET_KEY, ' +
      'SEBPAY_WEBHOOK_SECRET, SEBPAY_ENVIRONMENT (sandbox/production) et ' +
      'SEBPAY_BASE_URL dans Vercel > Settings > Environment Variables. ' +
      'En attendant, utilisez le paiement manuel : Mobile Money au nom de AGBOMAWADAN Diane ' +
      '(Celtiis 01 41 63 01 36, MTN MoMo 01 52 11 13 36), confirmation sur WhatsApp +229 01 92 89 68 05.',
  };
}

// Appel HTTP authentifié à l'API Sebpay V2.
async function sebpayRequest(path, { method = 'GET', body = null } = {}) {
  const c = sebpayConfig();
  if (!isSebpayConfigured()) return notConfiguredPayload();
  // L'hôte newapi.sebpay.africa est injoignable (constaté le 2026-12-11),
  // newapi.sebpay.bj répond : en production, on essaie les deux hôtes.
  const bases = [c.baseUrl.replace(/\/$/, '')];
  if (c.environment === 'production') {
    for (const alt of [PRODUCTION_BASE_URL_ALT, PRODUCTION_BASE_URL]) {
      if (!bases.includes(alt)) bases.push(alt);
    }
  }
  let res = null;
  let lastErr = null;
  for (const base of bases) {
    try {
      res = await fetch(base + path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Public-Key': c.publicKey,
          'X-Secret-Key': c.secretKey,
        },
        body: body === null ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(SEBPAY_REQUEST_TIMEOUT_MS),
      });
      break;
    } catch (err) {
      lastErr = err;
      res = null;
    }
  }
  if (!res) {
    if (lastErr && (lastErr.name === 'TimeoutError' || lastErr.name === 'AbortError')) {
      return { ok: false, configured: true, error: 'sebpay_timeout', message: 'Sebpay ne répond pas pour le moment (délai dépassé). Réessayez dans quelques instants ou utilisez le paiement manuel par Mobile Money.' };
    }
    return { ok: false, configured: true, error: 'sebpay_network_error', message: 'Impossible de joindre Sebpay. Réessayez dans quelques instants ou utilisez le paiement manuel par Mobile Money.' };
  }
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) {
    return {
      ok: false,
      configured: true,
      error: 'sebpay_http_error',
      status: res.status,
      message: (data && (data.message || data.error)) || ('Sebpay a répondu ' + res.status),
      data,
    };
  }
  return { ok: true, configured: true, status: res.status, data };
}

// L'API renvoie souvent { data: {...} } ; on normalise vers l'objet utile.
function unwrap(data) {
  if (data && typeof data === 'object' && data.data && typeof data.data === 'object') return data.data;
  return data || {};
}

function extractCheckoutUrl(session) {
  return session.checkout_url || session.checkoutUrl || session.url || session.payment_url || session.redirect_url || null;
}

function extractSessionId(session) {
  return session.id || session.session_id || session.sessionId || session.reference || session.external_reference || null;
}

// --- Hosted Checkout (recommandé) -----------------------------------------
// POST /checkout/sessions — crée une session de paiement hébergée Sebpay.
// Le donateur est redirigé vers checkout_url (session valable 30 minutes).
async function createCheckoutSession({ reference, amount, donorName, donorEmail, metadata }) {
  if (!isSebpayConfigured()) return notConfiguredPayload();
  const c = sebpayConfig();
  const result = await sebpayRequest('/checkout/sessions', {
    method: 'POST',
    body: {
      amount: Math.round(amount),
      currency: 'XOF',
      description: 'Noël Solidarité — don ' + reference,
      external_reference: reference,
      redirect_url: c.appUrl + '/#don?ref=' + encodeURIComponent(reference),
      callback_url: c.appUrl + '/api/webhooks/sebpay',
      customer_name: donorName || undefined,
      customer_email: donorEmail || undefined,
      language: 'fr',
      metadata: Object.assign({ campaign: 'Noel Solidarite Abomey 2026', donation_reference: reference }, metadata || {}),
    },
  });
  if (!result.ok) return result;
  const session = unwrap(result.data);
  const checkoutUrl = extractCheckoutUrl(session);
  if (!checkoutUrl) {
    return {
      ok: false, configured: true, error: 'sebpay_no_checkout_url',
      message: 'Sebpay a répondu sans URL de paiement (checkout_url manquante).',
      data: session,
    };
  }
  return {
    ok: true, configured: true, method: 'checkout',
    checkoutUrl,
    sessionId: extractSessionId(session),
    reference,
    transactionStatus: session.transaction_status || session.status || 'pending',
  };
}

// GET /checkout/sessions/{id_or_reference} — statut d'une session.
async function getCheckoutSession(idOrReference) {
  if (!isSebpayConfigured()) return notConfiguredPayload();
  const result = await sebpayRequest('/checkout/sessions/' + encodeURIComponent(String(idOrReference)));
  if (!result.ok) return result;
  const session = unwrap(result.data);
  return {
    ok: true, configured: true, method: 'checkout',
    sessionId: extractSessionId(session),
    reference: session.external_reference || session.reference || null,
    transactionStatus: session.transaction_status || session.status || null,
    status: mapTransactionStatus(session.transaction_status || session.status),
    amount: session.amount || null,
    currency: session.currency || null,
  };
}

// --- Collecte directe (optionnelle) -----------------------------------------
// POST /collections — paiement Mobile Money direct (le donateur reçoit une
// demande de confirmation sur son téléphone, code OTP si fourni).
// ⚠️ À utiliser uniquement si l'API directe a été autorisée sur demande dans
// le tableau de bord Sebpay ; en production, une IP déclarée est exigée.
// Pour commencer, préférer le Hosted Checkout ci-dessus.
async function createCollection({ reference, amount, phone, operator, donorName, donorEmail, otpCode }) {
  if (!isSebpayConfigured()) return notConfiguredPayload();
  const c = sebpayConfig();
  const operatorCode = OPERATOR_CODES[operator] || null;
  if (!operatorCode) {
    return { ok: false, configured: true, error: 'invalid_operator', message: 'Opérateur Sebpay invalide (mtn, moov, celtiis, coris).' };
  }
  if (!phone) {
    return { ok: false, configured: true, error: 'missing_phone', message: 'Numéro de téléphone requis pour la collecte directe.' };
  }
  const result = await sebpayRequest('/collections', {
    method: 'POST',
    body: {
      amount: Math.round(amount),
      currency: 'XOF',
      phone: String(phone).replace(/[\s-]/g, ''),
      operator: operatorCode,
      country: 'BJ',
      external_reference: reference,
      callback_url: c.appUrl + '/api/webhooks/sebpay',
      return_url: c.appUrl + '/#don?ref=' + encodeURIComponent(reference),
      customer_name: donorName || undefined,
      customer_email: donorEmail || undefined,
      otp_code: otpCode || undefined,
    },
  });
  if (!result.ok) return result;
  const collection = unwrap(result.data);
  return {
    ok: true, configured: true, method: 'collection',
    collectionId: collection.id || collection.collection_id || collection.reference || collection.external_reference || null,
    reference,
    transactionStatus: collection.transaction_status || collection.status || 'pending',
    status: mapTransactionStatus(collection.transaction_status || collection.status),
  };
}

// GET /collections/{id_or_reference} — statut d'une collecte.
async function getCollection(idOrReference) {
  if (!isSebpayConfigured()) return notConfiguredPayload();
  const result = await sebpayRequest('/collections/' + encodeURIComponent(String(idOrReference)));
  if (!result.ok) return result;
  const collection = unwrap(result.data);
  return {
    ok: true, configured: true, method: 'collection',
    collectionId: collection.id || collection.collection_id || null,
    reference: collection.external_reference || collection.reference || null,
    transactionStatus: collection.transaction_status || collection.status || null,
    status: mapTransactionStatus(collection.transaction_status || collection.status),
    amount: collection.amount || null,
    currency: collection.currency || null,
  };
}

// Compatibilité avec l'ancien nom utilisé par api/donations/create.js :
// par défaut, Hosted Checkout ; method 'collection' pour la collecte directe,
// method 'manual' pour forcer le flux manuel.
async function createPayment(opts) {
  const method = (opts && opts.method) || 'checkout';
  if (method === 'manual') {
    return { ok: false, configured: false, error: 'manual_flow', message: 'Flux manuel choisi.' };
  }
  if (method === 'collection') return createCollection(opts);
  return createCheckoutSession(opts);
}

// --- Correspondance des statuts ----------------------------------------------
// Statuts Sebpay (transaction_status ou type d'événement) -> statut local
// (table donations : pending | paid | failed | cancelled | manual).
function mapTransactionStatus(value) {
  const s = String(value || '').toLowerCase().trim();
  if (s === 'approved' || s === 'paid' || s === 'success' || s === 'successful' || s === 'completed') return 'paid';
  if (s === 'rejected' || s === 'failed' || s === 'failure' || s === 'cancelled' || s === 'canceled' || s === 'expired') return 'failed';
  return 'pending';
}

function mapEventType(eventType) {
  const t = String(eventType || '').toLowerCase().trim();
  if (t === 'collection.approved' || t === 'checkout.approved') return 'paid';
  if (t === 'collection.rejected' || t === 'checkout.rejected') return 'failed';
  // payout.* concerne les versements sortants, pas les dons entrants :
  // on ne change pas le statut d'un don pour ces événements.
  if (t.indexOf('payout.') === 0) return null;
  return mapTransactionStatus(t);
}

// --- Vérification de signature webhook ---------------------------------------
// Format Sebpay (doc V2) : en-tête X-SebPay-Webhook-Signature =
// "t=<timestamp Unix>,v1=<HMAC-SHA256 hex de "timestamp.corps brut" avec le secret whsec_…>".
// On refuse les requêtes de plus de 5 minutes (ou datées de plus de 5 minutes dans le futur).
function parseWebhookSignature(signatureHeader) {
  if (!signatureHeader) return null;
  const parts = String(signatureHeader).split(',');
  let timestamp = null;
  let v1 = null;
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === 't') timestamp = value;
    if (key === 'v1') v1 = value;
  }
  if (!timestamp || !v1) return null;
  return { timestamp, v1 };
}

function verifyWebhookSignature(rawBody, signatureHeader) {
  const secret = (process.env.SEBPAY_WEBHOOK_SECRET || '').trim();
  if (!secret) return { ok: false, reason: 'webhook_secret_not_configured' };
  const parsed = parseWebhookSignature(signatureHeader);
  if (!parsed) return { ok: false, reason: 'bad_signature_format' };
  const timestamp = parseInt(parsed.timestamp, 10);
  if (!Number.isInteger(timestamp)) return { ok: false, reason: 'bad_signature_format' };
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestamp) > WEBHOOK_MAX_AGE_SECONDS) {
    return { ok: false, reason: 'signature_too_old' };
  }
  const bodyString = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
  const expected = crypto.createHmac('sha256', secret).update(timestamp + '.' + bodyString, 'utf8').digest('hex');
  let a;
  let b;
  try {
    a = Buffer.from(expected, 'utf8');
    b = Buffer.from(parsed.v1, 'utf8');
    if (a.length !== b.length) return { ok: false, reason: 'bad_signature' };
  } catch (e) {
    return { ok: false, reason: 'bad_signature' };
  }
  return { ok: crypto.timingSafeEqual(a, b), reason: crypto.timingSafeEqual(a, b) ? undefined : 'bad_signature' };
}

module.exports = {
  sebpayConfig,
  isSebpayConfigured,
  notConfiguredPayload,
  createPayment,
  createCheckoutSession,
  getCheckoutSession,
  createCollection,
  getCollection,
  mapTransactionStatus,
  mapEventType,
  verifyWebhookSignature,
  parseWebhookSignature,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_MAX_AGE_SECONDS,
  SANDBOX_BASE_URL,
  PRODUCTION_BASE_URL,
  PRODUCTION_BASE_URL_ALT,
  OPERATOR_CODES,
};
