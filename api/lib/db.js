// Accès base de données (Postgres) — paresseux et sûr sans DATABASE_URL.
// Choix : Postgres hébergé (Vercel Postgres, propulsé par Neon) car :
//  - c'est la base la plus simple et fiable compatible Vercel serverless
//    (connexions courtes, pool, SQL standard, pas de serveur à gérer) ;
//  - les dons sont des données relationnelles simples (table donations) ;
//  - Vercel Postgres s'intègre en un clic au projet et fournit DATABASE_URL.
// Sans DATABASE_URL, les API répondent "base non configurée" au lieu de casser.
let pool = null;

function getDatabaseUrl() {
  // Vercel Postgres crée POSTGRES_URL (pas DATABASE_URL) quand on lie la base
  // au projet : on accepte les deux, DATABASE_URL reste prioritaire.
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ''
  );
}

function isDbConfigured() {
  return Boolean(getDatabaseUrl());
}

function getPool() {
  if (!isDbConfigured()) return null;
  if (!pool) {
    // Chargement paresseux : pas d'erreur au démarrage si pg n'est pas installé.
    const { Pool } = require('pg');
    // Le sslmode=require de l'URL Supabase est traité par pg comme
    // verify-full et casse la connexion (SELF_SIGNED_CERT_IN_CHAIN) :
    // on le retire, le réglage ssl ci-dessous suffit.
    let connStr = getDatabaseUrl();
    try {
      const u = new URL(connStr);
      u.searchParams.delete('sslmode');
      connStr = u.toString();
    } catch (e) { /* URL non parsable : on garde l'originale */ }
    pool = new Pool({
      connectionString: connStr,
      ssl: { rejectUnauthorized: false },
      max: 5,
      // Sans timeout, une connexion base bloquée (réseau, base suspendue,
      // tables manquantes) laisse la fonction serverless pendre jusqu'à
      // ce que Vercel la coupe : le donateur voit alors "problème de serveur"
      // après ~15 s sans explication. On échoue vite et proprement.
      connectionTimeoutMillis: 8000,
      query_timeout: 10000,
      statement_timeout: 10000,
    });
  }
  return pool;
}

async function query(text, params) {
  const p = getPool();
  if (!p) {
    const err = new Error('Base de données non configurée (DATABASE_URL manquant).');
    err.code = 'DB_NOT_CONFIGURED';
    throw err;
  }
  return p.query(text, params);
}

function dbNotConfiguredResponse(res) {
  return res.status(503).json({
    ok: false,
    error: 'database_not_configured',
    message:
      'Base de données non configurée : créez une base Vercel Postgres (ou Neon), ' +
      'appliquez db/schema.sql, puis renseignez DATABASE_URL dans Vercel > Settings > Environment Variables. ' +
      'En attendant, le flux manuel (Mobile Money + WhatsApp) reste le flux officiel.',
  });
}

module.exports = { isDbConfigured, getPool, query, dbNotConfiguredResponse };
