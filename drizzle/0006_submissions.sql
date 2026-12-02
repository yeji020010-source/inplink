ALTER TABLE content_submissions ADD COLUMN idempotency_key uuid;
CREATE UNIQUE INDEX submission_retry ON content_submissions(seeding_assignment_id,idempotency_key);
ALTER TABLE seeding_assignments ADD COLUMN uploaded_at timestamptz;
GRANT UPDATE(status) ON seeding_assignments TO pickly_influencer;
DROP POLICY influencer_update ON seeding_assignments;
CREATE POLICY influencer_receipt ON seeding_assignments FOR UPDATE TO pickly_influencer
 USING(influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id=nullif(current_setting('pickly.user_id',true),'')::uuid) AND status IN ('approved','awaiting_fulfillment','fulfilled','overdue'))
 WITH CHECK(influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id=nullif(current_setting('pickly.user_id',true),'')::uuid) AND status='fulfilled' AND received_confirmed_at IS NOT NULL);
