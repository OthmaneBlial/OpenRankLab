ALTER TABLE lab_settings ADD COLUMN verified_at INTEGER;
UPDATE lab_workspace SET theme='light' WHERE onboarded=0 AND theme='system';
