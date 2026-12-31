CREATE TABLE lab_login_limits (
  bucket TEXT PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX lab_login_expiry ON lab_login_limits(expires);
