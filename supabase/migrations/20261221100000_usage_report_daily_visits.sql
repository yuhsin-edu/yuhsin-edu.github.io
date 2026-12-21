-- 管理者報表多回傳 daily_visits（每天的「網站造訪」次數），讓後台的每日趨勢圖畫的是造訪數，
-- 而不是「造訪＋各頁開啟」混在一起的頁面瀏覽量。其餘欄位與 20261211120000_usage_counters.sql 相同。
begin;

create or replace function public.owner_usage_report(p_from date, p_to date)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not exists(select 1 from public.teacher_access t where t.id = auth.uid() and t.active and t.can_manage_accounts) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  with c as (
    select * from public.usage_counters where day between coalesce(p_from, '2000-01-01') and coalesce(p_to, '2999-12-31')
  )
  select jsonb_build_object(
    'generated_at', now(),
    'first_day', (select min(day) from public.usage_counters),
    'totals', coalesce((select jsonb_object_agg(kind, total) from (select kind, sum(n) as total from c group by kind) x), '{}'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'kind', kind, 'n', total) order by day, kind)
      from (select day, kind, sum(n) as total from c group by day, kind) y), '[]'::jsonb),
    'daily_visits', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'n', n) order by day)
      from c where kind = 'view' and key = 'site-visit'), '[]'::jsonb),
    'top', coalesce((select jsonb_object_agg(kind, items) from (
      select kind, jsonb_agg(jsonb_build_object('key', key, 'n', total) order by total desc, key) as items
      from (select kind, key, sum(n) as total, row_number() over (partition by kind order by sum(n) desc, key) as rn from c group by kind, key) z
      where rn <= 200 group by kind) w), '{}'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.owner_usage_report(date, date) from public, anon;
grant execute on function public.owner_usage_report(date, date) to authenticated;

commit;
