// Schéma PostgreSQL, idempotent (CREATE ... IF NOT EXISTS) : appliqué automatiquement au premier appel.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  password_hash text NOT NULL,
  display_name text NOT NULL,
  email_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_uq ON users (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_name_uq ON users (lower(display_name));

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify','reset')),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  count int NOT NULL
);

CREATE TABLE IF NOT EXISTS price_snapshots (
  day date NOT NULL, key text NOT NULL, entry jsonb NOT NULL,
  PRIMARY KEY (day, key)
);

CREATE TABLE IF NOT EXISTS sets (
  lang text NOT NULL, set_id text NOT NULL, name text NOT NULL,
  total int NOT NULL, official int, release_date text, logo text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (lang, set_id)
);
CREATE TABLE IF NOT EXISTS set_cards (
  lang text NOT NULL, card_id text NOT NULL, set_id text NOT NULL,
  PRIMARY KEY (lang, card_id)
);
CREATE INDEX IF NOT EXISTS set_cards_set_idx ON set_cards(lang, set_id);

CREATE TABLE IF NOT EXISTS holdings (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lang text NOT NULL, card_id text NOT NULL, set_id text NOT NULL,
  name text NOT NULL, image text,
  qty int NOT NULL CHECK (qty BETWEEN 1 AND 999),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lang, card_id)
);
CREATE INDEX IF NOT EXISTS holdings_set_idx ON holdings(user_id, lang, set_id);

CREATE TABLE IF NOT EXISTS albums (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('set','custom')),
  lang text, set_id text,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind = 'custom' OR (lang IS NOT NULL AND set_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS albums_set_uq ON albums(user_id, lang, set_id) WHERE kind = 'set';
CREATE INDEX IF NOT EXISTS albums_user_idx ON albums(user_id);

CREATE TABLE IF NOT EXISTS album_items (
  album_id uuid NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  user_id uuid NOT NULL, lang text NOT NULL, card_id text NOT NULL,
  PRIMARY KEY (album_id, lang, card_id),
  FOREIGN KEY (user_id, lang, card_id) REFERENCES holdings(user_id, lang, card_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lang text NOT NULL, card_id text NOT NULL, set_id text NOT NULL,
  card_name text NOT NULL, image text,
  condition text NOT NULL CHECK (condition IN ('MT','NM','EX','GD','LP','PL','PO')),
  qty int NOT NULL CHECK (qty BETWEEN 0 AND 99),
  price_cents int CHECK (price_cents IS NULL OR price_cents BETWEEN 10 AND 10000000),
  ref_cents int,
  accepts_trade boolean NOT NULL DEFAULT false,
  note text CHECK (note IS NULL OR length(note) <= 300),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (price_cents IS NOT NULL OR accepts_trade)
);
CREATE INDEX IF NOT EXISTS listings_card_idx ON listings(lang, card_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS listings_user_idx ON listings(user_id);

CREATE TABLE IF NOT EXISTS offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('buy','trade')),
  price_cents int,
  give_lang text, give_card_id text, give_set_id text, give_card_name text, give_image text,
  note text CHECK (note IS NULL OR length(note) <= 300),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','cancelled','completed')),
  buyer_confirmed boolean NOT NULL DEFAULT false,
  seller_confirmed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (buyer_id <> seller_id),
  CHECK ((kind = 'buy' AND price_cents IS NOT NULL) OR (kind = 'trade' AND give_card_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS offers_buyer_idx ON offers(buyer_id);
CREATE INDEX IF NOT EXISTS offers_seller_idx ON offers(seller_id);

CREATE TABLE IF NOT EXISTS messages (
  id bigserial PRIMARY KEY,
  offer_id uuid NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_offer_idx ON messages(offer_id);
`;
