ALTER TABLE campaigns ADD COLUMN idempotency_key uuid;
CREATE UNIQUE INDEX campaigns_request_key ON campaigns(tenant_id,idempotency_key);
GRANT INSERT ON audit_logs TO pickly_brand;
CREATE POLICY brand_audit ON audit_logs FOR INSERT TO pickly_brand WITH CHECK(
 actor_user_id=nullif(current_setting('pickly.user_id',true),'')::uuid AND actor_role='brand'
 AND tenant_id=nullif(current_setting('pickly.tenant_id',true),'')::uuid
 AND action IN ('profile.save','campaign.create','candidate.decision','note.save'));
