// Client Sebpay — ÉCHAFAUDAGE.
// Faits vérifiés : SEBPAY AFRICA, site https://sebpay.bj, docs https://sebpay.bj/en/docs,
// sandbox gratuite, KYC/KYB requis, support support@sebpay.africa.
// Opérateurs béninois : MTN MoMo, Moov Money, Celtiis Cash. Devise : XOF.
// ⚠️ Les pages Quick start / API reference / Authentication de la doc Sebpay
// n'étaient PAS lisibles en extraction texte : les endpoints exacts, le format
// d'authentification et les webhooks NE SONT PAS vérifiés. Ne pas inventer
// d'appel réel : ce module refuse d'appeler Sebpay tant que ces éléments
// n'ont pas été confirmés depuis le tableau de bord Sebpay (voir README).
// À ne pas confondre avec SePay (Vietnam) ni SEB (banque suédoise).
const crypto = require('crypto');

function sebpayConfig() {
  return {
    apiKey: process.env.SEBPAY_API_KEY || '',
    secretKey: process.env.SEBPAY_SECRET_KEY || '',
    webhookSecret: process.env.SEBPAY_WEBHOOK_SECRET || '',
    environment: process.env.SEBPAY_ENVIRONMENT || 'sandbox',
    baseUrl: process.env.SEBPAY_BASE_URL || 'https://sebpay.bj',
    appUrl: process.env.APP_URL || '',
  };
}

function isSebpayConfigured() {
  const c = sebpayConfig();
  return Boolean(c.apiKey && c.secretKey && c.baseUrl);
}

function notConfiguredPayload() {
  return {
    ok: false,
    configured: false,
    error: 'sebpay_not_configured',
    message:
      'Paiement direct Sebpay non configuré : récupérez les clés dans le tableau de bord Sebpay ' +
      '(https://sebpay.bj), renseignez SEBPAY_API_KEY, SEBPAY_SECRET_KEY, SEBPAY_WEBHOOK_SECRET, ' +
      'SEBPAY_ENVIRONMENT et SEBPAY_BASE_URL dans Vercel, puis complétez les endpoints exacts ' +
      'dans api/lib/sebpay.js d’après la documentation du tableau de bord. ' +
      'En attendant, utilisez le paiement manuel : Mobile Money au nom de AGBOMAWADAN Diane ' +
      '(Celtiis 01 41 63 01 36, MTN MoMo 01 52 11 13 36), confirmation sur WhatsApp +229 01 92 89 68 05.',
  };
}

// À COMPLÉTER après lecture de la doc Sebpay (tableau de bord) :
// remplacer cette fonction par l'appel réel (endpoint, méthode, en-têtes
// d'authentification, corps, gestion des statuts) et ne jamais y mettre de clé en dur.
async function createPayment({ reference, amount, operator, phone, donorName }) {
  if (!isSebpayConfigured()) return notConfiguredPayload();
  return {
    ok: false,
    configured: false,
    error: 'sebpay_endpoints_unconfirmed',
    message:
      'Clés Sebpay présentes, mais les endpoints exacts de l’API Sebpay ne sont pas encore ' +
      'confirmés (doc https://sebpay.bj/en/docs non lisible en extraction texte). ' +
      'Complétez api/lib/sebpay.js avec l’endpoint de création de paiement, l’authentification ' +
      'et le format de réponse officiels, testez en sandbox, puis activez. ' +
      'Don concerné : ' + reference + ' — ' + amount + ' FCFA par ' + operator + '.',
  };
}

// Vérification de signature webhook (HMAC SHA-256 du corps brut).
// ⚠️ Le nom exact de l'en-tête de signature et le format sont À CONFIRMER
// dans la documentation Sebpay ; la variable SEBPAY_WEBHOOK_SIGNATURE_HEADER
// permet de l'ajuster sans toucher au code.
function verifyWebhookSignature(rawBody, signatureHeader) {
  const secret = process.env.SEBPAY_WEBHOOK_SECRET || '';
  if (!secret) return { ok: false, reason: 'webhook_secret_not_configured' };
  if (!signatureHeader) return { ok: false, reason: 'missing_signature' };
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  let a, b;
  try {
    a = Buffer.from(expected, 'utf8');
    b = Buffer.from(String(signatureHeader).trim(), 'utf8');
    if (a.length !== b.length) return { ok: false, reason: 'bad_signature' };
  } catch (e) {
    return { ok: false, reason: 'bad_signature' };
  }
  return { ok: crypto.timingSafeEqual(a, b) };
}

module.exports = { sebpayConfig, isSebpayConfigured, notConfiguredPayload, createPayment, verifyWebhookSignature };
