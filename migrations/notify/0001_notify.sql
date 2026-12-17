-- Outage reports and notification subscriptions (D1 database "funkloch-check").
-- Binding NOTIFY_DB. Apply: npx wrangler d1 migrations apply funkloch-check --remote (migrations_dir = "migrations/notify")

-- One row per "Hier hab ich auch kein Netz" click. ip_hash is a salted, daily-rotating hash used
-- only to count one report per person and hour; rows are deleted after 30 days.
CREATE TABLE reports (
  id INTEGER PRIMARY KEY,
  country TEXT NOT NULL,
  carrier TEXT NOT NULL,
  city TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL -- unix seconds
);
CREATE INDEX reports_place_time ON reports (country, carrier, city, created_at);

-- An outage is opened when reports in the last hour reach the threshold. Alerts go out once per event.
CREATE TABLE outage_events (
  id INTEGER PRIMARY KEY,
  country TEXT NOT NULL,
  carrier TEXT NOT NULL,
  city TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  reports INTEGER NOT NULL
);
CREATE INDEX outage_events_place ON outage_events (country, carrier, city, started_at);

-- One row per subscription. kind = 'outage' (alerts for carrier/city) or 'reminder' (contract end).
-- channel = 'email' (double opt-in: confirmed_at stays NULL until the link is clicked) or 'push'.
CREATE TABLE subscriptions (
  id INTEGER PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,          -- secret for confirm and unsubscribe links
  kind TEXT NOT NULL CHECK (kind IN ('outage', 'reminder')),
  channel TEXT NOT NULL CHECK (channel IN ('email', 'push')),
  email TEXT,
  push_endpoint TEXT,
  push_p256dh TEXT,
  push_auth TEXT,
  locale TEXT NOT NULL,
  country TEXT NOT NULL,
  carrier TEXT,                        -- outage: watched network; reminder: best network at the user's places
  city TEXT,                           -- outage: city slug, NULL = whole country
  end_date TEXT,                       -- reminder: end of minimum term (YYYY-MM-DD)
  gb INTEGER,                          -- reminder: wanted data volume
  budget REAL,                         -- reminder: monthly budget
  stage INTEGER NOT NULL DEFAULT 0,    -- reminder: reminders already sent
  alerts_sent INTEGER NOT NULL DEFAULT 0,
  last_event_id INTEGER,               -- outage: last outage event this subscription was alerted about
  last_sent_at INTEGER,
  consent TEXT NOT NULL,               -- wording the person agreed to (proof of consent)
  ip_hash TEXT,                        -- only until confirmation, for rate limits
  created_at INTEGER NOT NULL,
  confirmed_at INTEGER
);
CREATE INDEX subscriptions_outage ON subscriptions (kind, country, carrier, confirmed_at);
CREATE INDEX subscriptions_reminder ON subscriptions (kind, end_date, confirmed_at);
CREATE INDEX subscriptions_email ON subscriptions (email);
CREATE INDEX subscriptions_endpoint ON subscriptions (push_endpoint);
CREATE INDEX subscriptions_ip ON subscriptions (ip_hash, created_at);
