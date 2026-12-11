-- ============================================================
--  CIRCLE QUEST: the Sunday goal post note (PUSH-GOALPOST-PLAN.md)
--
--  UNDO (stops every goal post note, leaves the daily reminder alone):
--    select cron.unschedule('circle-quest-goalpost-sunday');
--
--  Adds ONE job, 'circle-quest-goalpost-sunday': every Sunday 15:00 SA
--  (pg_cron runs on UTC, SA is UTC+2: '0 13 * * 0') it calls send-push
--  with {"type": "goalpost"}. The function itself decides whether tomorrow
--  has a goal post and whether this Sunday is skipped, so most Sundays it
--  sends nothing.
--
--  RUN THIS ONLY AFTER the new send-push (with goalpost mode) is deployed
--  and its dry runs came back right. The OLD send-push ignores "type" and
--  would send the DAILY reminder to everyone at 15:00 every Sunday.
--
--  No secret is typed here: the job's command is copied from the live
--  daily job, with only the body swapped. It refuses (and schedules
--  nothing) if the daily job is missing or not the shape the repo shows.
--  Safe to run twice: it removes its own old copy first.
-- ============================================================

do $$
declare
  daily text;
  cmd   text;
  hits  int;
begin
  select command into daily
    from cron.job where jobname = 'circle-quest-daily-reminder';
  if daily is null then
    raise exception 'daily job not found: nothing scheduled';
  end if;

  -- exactly one  'type', 'daily'  in the daily command, plus the URL and the secret header
  -- Spaces around the comma are allowed: the live job is written 'type','daily'.
  hits := (select count(*) from regexp_matches(daily, '''type''\s*,\s*''daily''', 'g'));
  if hits <> 1
     or position('functions/v1/send-push' in daily) = 0
     or position('x-cron-secret' in daily) = 0 then
    raise exception 'daily job is not the expected shape: nothing scheduled';
  end if;

  cmd := regexp_replace(daily, '''type''\s*,\s*''daily''', '''type'', ''goalpost''');

  perform cron.unschedule(jobid) from cron.job where jobname = 'circle-quest-goalpost-sunday';
  perform cron.schedule('circle-quest-goalpost-sunday', '0 13 * * 0', cmd);
end $$;

-- Check (NEVER select the command column: it holds the secret):
--   select jobname, schedule, active from cron.job order by jobname;
-- Expect two rows: circle-quest-daily-reminder '0 16 * * *' and
-- circle-quest-goalpost-sunday '0 13 * * 0', both active.
