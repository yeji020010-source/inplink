CREATE ROLE pickly_jobs NOLOGIN NOINHERIT;
GRANT USAGE ON SCHEMA pickly_private TO pickly_jobs;
--> statement-breakpoint
CREATE TABLE pickly_private.daily_rollups (
  snapshot_date date NOT NULL,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  totals jsonb NOT NULL,
  PRIMARY KEY (snapshot_date, tenant_id)
);
ALTER TABLE pickly_private.daily_rollups ENABLE ROW LEVEL SECURITY;
ALTER TABLE pickly_private.daily_rollups FORCE ROW LEVEL SECURITY;
REVOKE ALL ON pickly_private.daily_rollups FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON pickly_private.daily_rollups TO pickly_jobs;
CREATE POLICY job_rollup ON pickly_private.daily_rollups TO pickly_jobs USING (true) WITH CHECK (true);
GRANT SELECT (tenant_id, snapshot_date, views_count, reach_count, saves_count, comments_count, likes_count)
  ON public.daily_metric_snapshots TO pickly_jobs;
CREATE POLICY job_metrics ON public.daily_metric_snapshots FOR SELECT TO pickly_jobs USING (true);
--> statement-breakpoint
CREATE FUNCTION pickly_private.refresh_daily_rollups() RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  INSERT INTO pickly_private.daily_rollups (snapshot_date, tenant_id, totals)
  SELECT snapshot_date, tenant_id, jsonb_build_object(
    'views', sum(views_count), 'reach', sum(reach_count), 'saves', sum(saves_count),
    'comments', sum(comments_count), 'likes', sum(likes_count)
  )
  FROM public.daily_metric_snapshots
  WHERE snapshot_date = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Seoul')::date - 1
  GROUP BY snapshot_date, tenant_id
  ON CONFLICT (snapshot_date, tenant_id) DO UPDATE SET totals = EXCLUDED.totals
$$;
REVOKE ALL ON FUNCTION pickly_private.refresh_daily_rollups() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pickly_private.refresh_daily_rollups() TO pickly_jobs;
