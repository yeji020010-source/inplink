import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { sql } from "drizzle-orm";
import { database } from "../../db";
import { withDbContext, type DbActor, type DbTx } from "../../db/context";

export type SessionUser = DbActor & {
  preferredLocale: "ko" | "ja";
  hasShippingAccess: boolean;
};
export class AccessError extends Error {
  constructor(
    public readonly status: number,
    public readonly code = "REQUEST_FAILED",
  ) {
    super("Request denied");
  }
}
export const roleHome = {
  brand: "/ko/brand/dashboard",
  admin: "/ko/admin/campaigns",
  influencer: "/ja/influencer/campaigns",
};
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
function signed(value: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32)
    throw new Error("Invalid authentication configuration");
  return createHmac("sha256", secret).update(value).digest("base64url");
}
const accountFields = sql`u.id as "userId", u.role, u.tenant_id as "tenantId", u.preferred_locale as "preferredLocale", u.has_shipping_access as "hasShippingAccess"`;
const activeAccount = sql`u.is_active and (u.role <> 'brand' or exists(select 1 from tenants t where t.id=u.tenant_id and t.status='active'))`;
function authTx<T>(fn: (tx: DbTx) => Promise<T>) {
  return database().transaction(async (tx) => {
    await tx.execute(sql`set local role pickly_auth`);
    return fn(tx);
  });
}
export async function checkRate(key: string, limit = 12) {
  const bucket = signed("rate:" + key);
  const allowed = await authTx((tx) =>
    tx.execute(sql`insert into auth_rate_limits(bucket,window_start,attempts)
    values(${bucket}, now(),1) on conflict(bucket) do update set attempts=case when auth_rate_limits.window_start < now()-interval '15 minutes' then 1 else auth_rate_limits.attempts+1 end,
    window_start=case when auth_rate_limits.window_start < now()-interval '15 minutes' then now() else auth_rate_limits.window_start end returning attempts`),
  );
  if (Number(allowed.rows[0].attempts) > limit) throw new AccessError(429);
}
export async function requestVerification(
  email: string,
  deliver: (email: string, token: string) => Promise<void>,
) {
  const token = randomBytes(32).toString("base64url");
  const result = await authTx((tx) =>
    tx.execute(sql`insert into auth_verification_tokens(user_account_id, token_hash, expires_at)
    select u.id,${hash(token)},now()+interval '15 minutes' from user_accounts u where lower(u.email)=${email.toLowerCase()} and ${activeAccount} returning id`),
  );
  if (result.rowCount) await deliver(email, token);
}
export function issueInvitationToken(actor: DbActor, userId: string) {
  if (actor.role !== "admin") throw new AccessError(403);
  return withDbContext(actor, async (tx) => {
    const account = await tx.execute(
      sql`select u.tenant_id from user_accounts u where u.id=${userId} and u.role='brand' and ${activeAccount} for update`,
    );
    if (!account.rowCount) throw new AccessError(404);
    await tx.execute(
      sql`update invitation_tokens set revoked_at=now() where user_account_id=${userId} and revoked_at is null and used_at is null`,
    );
    const token = randomBytes(32).toString("base64url");
    const created = await tx.execute(
      sql`insert into invitation_tokens(user_account_id,tenant_id,token_hash,expires_at,issued_by_user_id) values(${userId},${account.rows[0].tenant_id},${hash(token)},now()+interval '72 hours',${actor.userId}) returning id, expires_at`,
    );
    await tx.execute(
      sql`insert into audit_logs(actor_user_id,actor_role,tenant_id,action,target_table,target_id) values(${actor.userId},'admin',${account.rows[0].tenant_id},'auth.invite.issue','invitation_tokens',${created.rows[0].id})`,
    );
    return { token, expiresAt: created.rows[0].expires_at };
  });
}
export async function invitationValid(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const row = await authTx((tx) =>
    tx.execute(
      sql`select 1 from invitation_tokens i join user_accounts u on u.id=i.user_account_id and u.tenant_id=i.tenant_id where i.token_hash=${hash(token)} and i.expires_at>now() and i.used_at is null and i.revoked_at is null and u.role='brand' and ${activeAccount}`,
    ),
  );
  return Boolean(row.rowCount);
}
export async function consumeToken(
  token: string,
  kind: "invite" | "verification",
) {
  return authTx(async (tx) => {
    const table =
      kind === "invite"
        ? sql`invitation_tokens`
        : sql`auth_verification_tokens`;
    const conditions =
      kind === "invite"
        ? sql`and t.revoked_at is null and u.tenant_id=t.tenant_id and u.role='brand'`
        : sql.empty();
    const result = await tx.execute(
      sql`update ${table} t set used_at=now() from user_accounts u where u.id=t.user_account_id and t.token_hash=${hash(token)} and t.used_at is null and t.expires_at>now() ${conditions} and ${activeAccount} returning ${accountFields}`,
    );
    if (!result.rowCount) throw new AccessError(401);
    const user = result.rows[0] as SessionUser;
    const raw = randomBytes(32).toString("base64url");
    await tx.execute(
      sql`insert into auth_sessions(token_hash,user_account_id,expires_at) values(${hash(raw)},${user.userId},now()+interval '7 days')`,
    );
    await tx.execute(
      sql`update user_accounts set last_login_at=now() where id=${user.userId}`,
    );
    await tx.execute(
      sql`insert into audit_logs(actor_user_id,actor_role,tenant_id,action,target_table,target_id) values(${user.userId},${user.role},${user.tenantId},${kind === "invite" ? "auth.invite.accept" : "auth.login"},'user_accounts',${user.userId})`,
    );
    return { cookie: raw + "." + signed(raw), user };
  });
}
export async function readSession(cookie?: string) {
  if (!cookie || !/^[\w-]{43}\.[\w-]{43}$/.test(cookie)) return null;
  const [raw, sig] = cookie.split(".");
  if (!timingSafeEqual(Buffer.from(signed(raw)), Buffer.from(sig))) return null;
  const result = await authTx((tx) =>
    tx.execute(
      sql`select ${accountFields} from auth_sessions s join user_accounts u on u.id=s.user_account_id where s.token_hash=${hash(raw)} and s.expires_at>now() and ${activeAccount}`,
    ),
  );
  return (result.rows[0] as SessionUser | undefined) ?? null;
}
export async function logout(cookie: string | undefined) {
  const user = await readSession(cookie);
  if (!user || !cookie) return;
  await authTx(async (tx) => {
    await tx.execute(
      sql`delete from auth_sessions where token_hash=${hash(cookie.split(".")[0])}`,
    );
    await tx.execute(
      sql`insert into audit_logs(actor_user_id,actor_role,tenant_id,action,target_table,target_id) values(${user.userId},${user.role},${user.tenantId},'auth.logout','user_accounts',${user.userId})`,
    );
  });
}
