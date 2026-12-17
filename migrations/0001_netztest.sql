-- Browser speed tests that visitors chose to share (opt-in).
-- No IP address, no exact position: location is a 1 km grid cell at most.
CREATE TABLE IF NOT EXISTS measurements (
  id          INTEGER PRIMARY KEY,
  created_at  TEXT    NOT NULL,              -- UTC, rounded down to the hour
  country     TEXT    NOT NULL,              -- DE, AT, CH
  carrier     TEXT    NOT NULL,              -- carrier id from markets.ts, or "other"
  asn         INTEGER,                       -- network the test ran over (Cloudflare edge data)
  connection  TEXT    NOT NULL,              -- cellular, wifi, other
  cell        TEXT,                          -- 1 km grid cell, EPSG:3035, e.g. "1kmN3210E4321"
  tile        TEXT,                          -- 10 km coverage tile "tx-ty", matches public/coverage
  loc_source  TEXT    NOT NULL DEFAULT 'none', -- gps, address, none
  down_mbps   REAL,
  up_mbps     REAL,
  latency_ms  REAL,
  jitter_ms   REAL,
  rl          TEXT,                          -- daily rate-limit key, wiped after 24 h
  version     INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS measurements_tile ON measurements (tile, carrier);
CREATE INDEX IF NOT EXISTS measurements_rl ON measurements (rl);
CREATE INDEX IF NOT EXISTS measurements_created ON measurements (created_at);
