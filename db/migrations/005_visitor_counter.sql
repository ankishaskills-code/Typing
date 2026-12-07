-- Site visitor counter. A visitor is a browser with a random, anonymous cookie id: no IP address
-- or personal data is stored. A visit is one page load (counted once per browser tab session).
CREATE TABLE IF NOT EXISTS site_visitors (
  visitor_id CHAR(32) NOT NULL PRIMARY KEY,
  first_seen DATETIME NOT NULL,
  last_seen DATETIME NOT NULL
);
CREATE TABLE IF NOT EXISTS site_visitor_days (
  day DATE NOT NULL,
  visitor_id CHAR(32) NOT NULL,
  PRIMARY KEY (day, visitor_id)
);
CREATE TABLE IF NOT EXISTS site_counters (
  counter_key VARCHAR(40) NOT NULL PRIMARY KEY,
  counter_value BIGINT UNSIGNED NOT NULL DEFAULT 0
);
INSERT IGNORE INTO site_counters (counter_key, counter_value) VALUES ('page_views', 0);
