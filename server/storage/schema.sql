-- PIKKO PostgreSQL Schema (Neon Free Compatible)
-- Enforces parent-child ownership integrity directly in PostgreSQL via composite FKs.

CREATE TABLE IF NOT EXISTS parents (
  id TEXT PRIMARY KEY,
  parent_name TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  parent_pin_hash TEXT,
  pin_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  pin_failed_attempts INTEGER NOT NULL DEFAULT 0,
  pin_locked_until BIGINT,
  pin_reset_token_hash TEXT,
  pin_reset_expires_at BIGINT,
  pin_reset_request_timestamps JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_pin_changed_notification_at TIMESTAMPTZ,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verification_token_hash TEXT,
  verification_expires_at BIGINT,
  reset_token_hash TEXT,
  reset_expires_at BIGINT,
  password_reset_request_timestamps JSONB NOT NULL DEFAULT '[]'::jsonb,
  parent_consent_accepted_at TIMESTAMPTZ NOT NULL,
  subscription_plan TEXT NOT NULL DEFAULT 'free' CHECK (subscription_plan IN ('free', 'basic', 'creative-plus')),
  selected_plan TEXT CHECK (selected_plan IN ('free', 'basic', 'creative-plus')),
  subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'awaiting-payment')),
  credits_used_this_month INTEGER NOT NULL DEFAULT 0,
  credits_reset_date DATE NOT NULL,
  is_test_account BOOLEAN NOT NULL DEFAULT FALSE,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'deleted')),
  session_version INTEGER NOT NULL DEFAULT 1,
  last_login_at TIMESTAMPTZ,
  country_code TEXT,
  country_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_parents_email_lower ON parents (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_parents_verification_token_hash ON parents (verification_token_hash) WHERE verification_token_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_parents_reset_token_hash ON parents (reset_token_hash) WHERE reset_token_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_parents_pin_reset_token_hash ON parents (pin_reset_token_hash) WHERE pin_reset_token_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS used_pin_reset_tokens (
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (parent_id, token_hash)
);

CREATE TABLE IF NOT EXISTS children (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  child_name TEXT NOT NULL,
  age_group TEXT NOT NULL CHECK (age_group IN ('3-4', '5-6', '7-8', '9-10', '11+')),
  picture_file TEXT,
  picture_mime TEXT,
  custom_colors JSONB NOT NULL DEFAULT '[]'::jsonb,
  interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  favorite_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  music_preferences JSONB NOT NULL DEFAULT '{"muted": false, "paused": true}'::jsonb,
  recent_daily_image_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_children_parent_id_id UNIQUE (parent_id, id)
);

CREATE INDEX IF NOT EXISTS idx_children_parent_id ON children (parent_id);

CREATE TABLE IF NOT EXISTS child_daily_allocations (
  parent_id TEXT NOT NULL,
  child_id TEXT NOT NULL,
  date_key TEXT NOT NULL,
  timezone TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  accessed_image_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (parent_id, child_id),
  CONSTRAINT fk_child_daily_owner
    FOREIGN KEY (parent_id, child_id) REFERENCES children (parent_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS saved_artworks (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL,
  child_id TEXT NOT NULL,
  title TEXT NOT NULL,
  image_id TEXT NOT NULL,
  category_id TEXT NOT NULL,
  variant_seed INTEGER NOT NULL DEFAULT 0,
  actions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_saved_artworks_owner
    FOREIGN KEY (parent_id, child_id) REFERENCES children (parent_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_saved_artworks_owner_updated
  ON saved_artworks (parent_id, child_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS shared_artworks (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL,
  child_id TEXT NOT NULL,
  title TEXT NOT NULL,
  image_id TEXT NOT NULL,
  category_id TEXT NOT NULL,
  category_label TEXT NOT NULL,
  variant_seed INTEGER NOT NULL DEFAULT 0,
  actions JSONB NOT NULL DEFAULT '[]'::jsonb,
  share_token TEXT NOT NULL UNIQUE,
  external_share_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_shared_artworks_owner
    FOREIGN KEY (parent_id, child_id) REFERENCES children (parent_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_shared_artworks_parent_created
  ON shared_artworks (parent_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shared_artworks_token_enabled
  ON shared_artworks (share_token) WHERE external_share_enabled = TRUE;

CREATE TABLE IF NOT EXISTS registered_devices (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL,
  child_id TEXT NOT NULL,
  install_id_hash TEXT NOT NULL,
  device_name TEXT NOT NULL,
  device_type TEXT NOT NULL CHECK (device_type IN ('Desktop', 'Laptop', 'Other')),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL CHECK (status IN ('active', 'revoked', 'selection-required')),
  revoked_at TIMESTAMPTZ,
  session_version INTEGER NOT NULL DEFAULT 1,
  session_token_hash TEXT NOT NULL DEFAULT '',
  session_expires_at BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT fk_registered_devices_owner
    FOREIGN KEY (parent_id, child_id) REFERENCES children (parent_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_registered_devices_parent_status
  ON registered_devices (parent_id, status);
CREATE INDEX IF NOT EXISTS idx_registered_devices_parent_install
  ON registered_devices (parent_id, install_id_hash);

CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  expires_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires_at ON revoked_tokens (expires_at);

CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  attempt_count INTEGER NOT NULL,
  reset_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_reset_at ON rate_limit_buckets (reset_at);

CREATE TABLE IF NOT EXISTS app_config (
  config_key TEXT PRIMARY KEY,
  config_value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS library_illustrations (
  image_id TEXT PRIMARY KEY,
  subject_key TEXT NOT NULL,
  variant_seed INTEGER NOT NULL DEFAULT 0,
  fingerprint TEXT NOT NULL UNIQUE,
  geometry_hash TEXT NOT NULL UNIQUE,
  image_name TEXT NOT NULL,
  main_category TEXT NOT NULL,
  category_label TEXT NOT NULL,
  subcategory TEXT NOT NULL,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_location TEXT NOT NULL,
  approval_status TEXT NOT NULL CHECK (approval_status IN ('approved', 'pending', 'rejected')),
  action_description TEXT NOT NULL,
  age_complexity TEXT NOT NULL CHECK (age_complexity IN ('3-4', '5-6', '7-8', '9-10', '11+')),
  recommended_outline_width DOUBLE PRECISION NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('procedural-rie', 'ai-assisted')),
  regions JSONB NOT NULL,
  details JSONB NOT NULL DEFAULT '[]'::jsonb,
  generation_reason TEXT NOT NULL,
  assigned_count INTEGER NOT NULL DEFAULT 0,
  last_assigned_at TIMESTAMPTZ,
  custom_prompt TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_library_cat_status_age
  ON library_illustrations (main_category, approval_status, age_complexity);

CREATE TABLE IF NOT EXISTS analytics_visitor_sessions (
  session_id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  first_seen_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL,
  day_key TEXT NOT NULL,
  country_code TEXT NOT NULL,
  country_name TEXT NOT NULL,
  device_category TEXT NOT NULL,
  browser_category TEXT NOT NULL,
  referrer_source TEXT NOT NULL,
  pages_visited JSONB NOT NULL DEFAULT '[]'::jsonb,
  page_view_count INTEGER NOT NULL DEFAULT 1,
  consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  is_returning_visitor BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_analytics_sessions_day ON analytics_visitor_sessions (day_key);
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_visitor ON analytics_visitor_sessions (visitor_id);

CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'registration', 'sign_in', 'failed_sign_in')),
  day_key TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  parent_id TEXT,
  visitor_id TEXT,
  session_id TEXT,
  page TEXT,
  country_code TEXT NOT NULL,
  country_name TEXT NOT NULL,
  device_category TEXT,
  browser_category TEXT,
  referrer_source TEXT,
  initial_plan TEXT,
  subscription_plan TEXT,
  email_masked TEXT,
  reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_type_day
  ON analytics_events (event_type, day_key);
