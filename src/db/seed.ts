import "server-only";
import { type Client } from "pg";
import { encryptPii } from "../modules/pii-vault/crypto";

export const fixtureId = (group: number, n: number) =>
  `00000000-0000-4000-8000-${String(group * 100 + n).padStart(12, "0")}`;

// Only explicitly named disposable databases may receive demonstration data.
export async function seedLocal(client: Client) {
  const { rows } = await client.query(
    "select current_database() as name, inet_server_addr() as host",
  );
  if (
    !["pickly_test", "pickly_dev"].includes(rows[0].name) ||
    !["127.0.0.1", "::1"].includes(rows[0].host)
  )
    throw new Error("Local development database required");
  await client.query("begin");
  try {
    for (let i = 1; i <= 2; i++) {
      const tenant = fixtureId(1, i),
        brand = fixtureId(2, i),
        admin = fixtureId(3, i);
      await client.query(
        "insert into tenants(id,name) values($1,$2) on conflict do nothing",
        [tenant, `Demo Brand ${i}`],
      );
      await client.query(
        "insert into user_accounts(id,tenant_id,email,role,preferred_locale) values($1,$2,$3,'brand','ko') on conflict do nothing",
        [brand, tenant, `brand${i}@example.invalid`],
      );
      await client.query(
        "insert into user_accounts(id,email,role,preferred_locale,has_shipping_access) values($1,$2,'admin','ko',$3) on conflict do nothing",
        [admin, `admin${i}@example.invalid`, i === 2],
      );
      await client.query(
        "insert into brand_profiles(tenant_id,brand_name,industry,contact_name,contact_phone,product_summary) values($1,$2,'cosmetics','Demo','010-0000-0000','Sample') on conflict do nothing",
        [tenant, `Demo Brand ${i}`],
      );
      await client.query(
        `insert into campaigns(id,tenant_id,title,campaign_type,target_influencer_count,target_channel,brand_tone_description,guideline_text,pr_disclosure_agreed,pr_disclosure_agreed_at,pr_disclosure_version,desired_start_date,desired_end_date,status,created_by_user_id)
        values($1,$2,$3,'product_shipping',50,'instagram','Natural','Sample',true,now(),'v1',current_date,current_date+30,'recruiting',$4) on conflict do nothing`,
        [fixtureId(6, i), tenant, `Demo campaign ${i}`, brand],
      );
    }
    for (let i = 1; i <= 5; i++) {
      const user = fixtureId(4, i),
        profile = fixtureId(5, i),
        org = (i % 2) + 1;
      await client.query(
        "insert into user_accounts(id,email,role,preferred_locale) values($1,$2,'influencer','ja') on conflict do nothing",
        [user, `creator${i}@example.invalid`],
      );
      await client.query(
        "insert into influencer_profiles(id,user_account_id,handle,primary_channel,channel_url) values($1,$2,$3,'instagram',$4) on conflict do nothing",
        [profile, user, `demo${i}`, `https://example.invalid/${i}`],
      );
      await client.query(
        `insert into influencer_pii_vault(influencer_profile_id,legal_name_enc,phone_enc,postal_code_enc,address_enc,cross_border_consent_version,cross_border_consented_at)
        values($1,$2,$3,$4,$5,'v1',now()) on conflict do nothing`,
        [profile, ...["Demo", "000", "000", "Test address"].map(encryptPii)],
      );
      const tenant = fixtureId(1, org),
        assignment = fixtureId(7, i);
      await client.query(
        "insert into seeding_assignments(id,campaign_id,tenant_id,influencer_profile_id) values($1,$2,$3,$4) on conflict do nothing",
        [assignment, fixtureId(6, org), tenant, profile],
      );
      await client.query(
        "insert into ai_recommendations(seeding_assignment_id,fit_score,reason_ko,is_fallback_rule_based,model_name,input_snapshot_hash) values($1,50,'테스트 추천',true,'rules','demo') on conflict do nothing",
        [assignment],
      );
      await client.query(
        "insert into brand_notes(id,seeding_assignment_id,tenant_id,author_user_id,note_text) values($1,$2,$3,$4,'테스트') on conflict do nothing",
        [fixtureId(8, i), assignment, tenant, fixtureId(2, org)],
      );
      await client.query(
        "insert into content_submissions(id,seeding_assignment_id,tenant_id,post_url) values($1,$2,$3,'https://example.invalid/post') on conflict do nothing",
        [fixtureId(9, i), assignment, tenant],
      );
      await client.query(
        "insert into daily_metric_snapshots(id,content_submission_id,tenant_id,snapshot_date,recorded_by_user_id) values($1,$2,$3,current_date,$4) on conflict do nothing",
        [fixtureId(10, i), fixtureId(9, i), tenant, fixtureId(3, 1)],
      );
    }
    await client.query(
      "insert into audit_logs(id,actor_user_id,actor_role,action,target_table,target_id) values($1,$2,'admin','seed','tenants',$3) on conflict do nothing",
      [fixtureId(11, 1), fixtureId(3, 1), fixtureId(1, 1)],
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}
