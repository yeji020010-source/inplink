CREATE ROLE pickly_auth NOLOGIN NOINHERIT;
CREATE TABLE auth_verification_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_account_id uuid NOT NULL REFERENCES user_accounts(id),
  token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL, used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE auth_sessions (
  token_hash text PRIMARY KEY, user_account_id uuid NOT NULL REFERENCES user_accounts(id), expires_at timestamptz NOT NULL
);
CREATE TABLE auth_rate_limits (bucket text PRIMARY KEY, window_start timestamptz NOT NULL, attempts integer NOT NULL);
ALTER TABLE auth_verification_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_verification_tokens FORCE ROW LEVEL SECURITY;
ALTER TABLE auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE auth_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_rate_limits FORCE ROW LEVEL SECURITY;
REVOKE ALL ON auth_verification_tokens,auth_sessions,auth_rate_limits FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON auth_verification_tokens,auth_sessions,auth_rate_limits TO pickly_auth;
GRANT DELETE ON auth_sessions,auth_rate_limits TO pickly_auth;
CREATE POLICY auth_only ON auth_sessions TO pickly_auth USING(true) WITH CHECK(true);
CREATE POLICY auth_only ON auth_verification_tokens TO pickly_auth USING(true) WITH CHECK(true);
CREATE POLICY auth_only ON auth_rate_limits TO pickly_auth USING(true) WITH CHECK(true);
GRANT SELECT ON tenants,user_accounts,invitation_tokens TO pickly_auth;
GRANT UPDATE(last_login_at) ON user_accounts TO pickly_auth;
GRANT UPDATE(used_at) ON invitation_tokens TO pickly_auth;
GRANT INSERT ON audit_logs TO pickly_auth;
CREATE POLICY auth_read ON tenants FOR SELECT TO pickly_auth USING(true);
CREATE POLICY auth_read ON user_accounts FOR SELECT TO pickly_auth USING(true);
CREATE POLICY auth_login ON user_accounts FOR UPDATE TO pickly_auth USING(is_active) WITH CHECK(is_active);
CREATE POLICY auth_read ON invitation_tokens FOR SELECT TO pickly_auth USING(true);
CREATE POLICY auth_consume ON invitation_tokens FOR UPDATE TO pickly_auth USING(used_at IS NULL AND revoked_at IS NULL AND expires_at>now()) WITH CHECK(used_at IS NOT NULL);
CREATE POLICY auth_audit ON audit_logs FOR INSERT TO pickly_auth WITH CHECK(action IN ('auth.login','auth.invite.accept','auth.logout'));
CREATE INDEX auth_verification_account ON auth_verification_tokens(user_account_id,expires_at);
CREATE INDEX auth_session_account ON auth_sessions(user_account_id);
CREATE UNIQUE INDEX invitation_active_account ON invitation_tokens(user_account_id) WHERE used_at IS NULL AND revoked_at IS NULL;
CREATE UNIQUE INDEX user_accounts_email_lower ON user_accounts(lower(email));
