ALTER TABLE campaign_applications ADD COLUMN idempotency_key uuid;
CREATE UNIQUE INDEX application_retry ON campaign_applications(influencer_profile_id,idempotency_key);
GRANT INSERT ON audit_logs TO pickly_influencer;
CREATE POLICY influencer_audit ON audit_logs FOR INSERT TO pickly_influencer WITH CHECK(
 actor_user_id=nullif(current_setting('pickly.user_id',true),'')::uuid AND actor_role='influencer' AND action IN ('pii.save','application.submit','receipt.confirm','post.submit'));
CREATE FUNCTION pickly_private.has_address(profile uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.influencer_pii_vault WHERE influencer_profile_id=profile)
$$;
ALTER FUNCTION pickly_private.has_address(uuid) OWNER TO pickly_shipping_reader;
REVOKE ALL ON FUNCTION pickly_private.has_address(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pickly_private.has_address(uuid) TO pickly_admin;
