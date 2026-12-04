-- Reports now live in GitHub Issues. The Auth configuration turns the custom
-- access token hook off before this migration runs, so dropping its function
-- does not break sign-in. The report-attachments storage bucket is not dropped
-- here: Supabase refuses direct deletes on storage tables.

drop table if exists
  public.report_attachments,
  public.report_upload_sessions,
  public.report_status_events,
  public.reports,
  public.rate_limit_buckets,
  public.beta_membership_events,
  public.beta_profiles,
  public.beta_invitations,
  public.beta_applications
  cascade;

do $$
declare
  fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = any (array[
        'project_builder_access_token_hook',
        'submit_beta_application',
        'approve_beta_application',
        'create_report_upload_session',
        'prepare_report_attachment',
        'get_pending_report_attachment',
        'complete_report_attachment',
        'fail_report_attachment',
        'set_report_updated_at',
        'reject_report_status_event_change',
        'update_report_status',
        'reject_beta_membership_event_change',
        'create_beta_invitation',
        'redeem_beta_invitation',
        'consume_rate_limit'
      ])
  loop
    execute format('drop function if exists %s cascade', fn);
  end loop;
end
$$;
