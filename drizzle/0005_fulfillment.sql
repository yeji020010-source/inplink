ALTER TABLE brand_notes ADD COLUMN idempotency_key uuid, ADD COLUMN internal_comment text, ADD COLUMN acknowledged_at timestamptz;
CREATE UNIQUE INDEX brand_note_retry ON brand_notes(seeding_assignment_id,idempotency_key);
GRANT UPDATE(acknowledged_at) ON brand_notes TO pickly_admin;
CREATE POLICY admin_ack ON brand_notes FOR UPDATE TO pickly_admin USING(true) WITH CHECK(true);
CREATE FUNCTION pickly_private.flag_note() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE public.campaigns SET has_unread_brand_update=true WHERE tenant_id=NEW.tenant_id AND id=(SELECT campaign_id FROM public.seeding_assignments WHERE id=NEW.seeding_assignment_id);
 RETURN NEW;
END; $$;
ALTER FUNCTION pickly_private.flag_note() OWNER TO pickly_admin;
REVOKE ALL ON FUNCTION pickly_private.flag_note() FROM PUBLIC;
CREATE TRIGGER flag_new_note AFTER INSERT ON brand_notes FOR EACH ROW EXECUTE FUNCTION pickly_private.flag_note();
