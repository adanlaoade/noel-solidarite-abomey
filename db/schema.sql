-- Noël Solidarité — schéma de la base de données (Postgres).
-- À appliquer une fois la base créée (Vercel Postgres / Neon) :
--   psql "$DATABASE_URL" -f db/schema.sql
-- ou via l'éditeur SQL du tableau de bord de la base.

CREATE TABLE IF NOT EXISTS donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,          -- ex. NS-20261209-A1B2C3 (affichée au donateur)
  donor_name TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 100),  -- montant en FCFA (XOF)
  operator TEXT NOT NULL,                  -- 'MTN MoMo' | 'Moov Money' | 'Celtiis' | 'Celtiis Cash'
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'pending'   -- pending | paid | failed | cancelled | manual
    CHECK (status IN ('pending', 'paid', 'failed', 'cancelled', 'manual')),
  sebpay_reference TEXT,                   -- référence renvoyée par Sebpay, si paiement direct
  proof_url TEXT,                          -- URL de la capture d'écran (si upload activé plus tard)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_donations_reference ON donations (reference);
CREATE INDEX IF NOT EXISTS idx_donations_status ON donations (status);
CREATE INDEX IF NOT EXISTS idx_donations_created_at ON donations (created_at DESC);

-- Journal des webhooks reçus : garantit l'idempotence
-- (un même événement Sebpay ne met jamais à jour un don deux fois).
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  event_id TEXT PRIMARY KEY,               -- identifiant unique de l'événement Sebpay
  provider TEXT NOT NULL DEFAULT 'sebpay',
  event_type TEXT,
  payload JSONB NOT NULL,
  donation_reference TEXT,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_donation ON webhook_deliveries (donation_reference);
