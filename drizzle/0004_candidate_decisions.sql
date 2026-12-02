ALTER TABLE seeding_assignments ADD COLUMN decision_key uuid;
GRANT UPDATE(decision_key) ON seeding_assignments TO pickly_brand;
