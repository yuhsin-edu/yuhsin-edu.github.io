-- 名單學生（學號帳號）與教師連結 Google 帳號，之後只能用 Google 登入。
--
-- 流程：用學號（或教師帳號）登入 → 網站以 Supabase 的「手動連結」（Allow manual linking）
-- 把 Google 身分加到同一個 Auth 帳號 → 回到網站後呼叫 student_link_google／teacher_link_google 完成。
-- 完成後 Auth 帳號信箱改為 Google 信箱（Google 已驗證），並清除密碼：
-- 學號／教師帳號＋密碼不能再登入，用 Google 信箱＋舊密碼也不行，只能按「用 Google 登入」。
-- 名單學生另記 login_email_bound_at，學號登入停用（lookup_student_login 只回傳尚未綁定者）。
-- 沒有 Google 帳號的學生仍可用 student_bind_login_email 綁定一般信箱（保留密碼）。
begin;

create or replace function public.student_link_google(updates_value boolean, consent_value text)
returns table(contact_email text, wants_updates boolean, consent_version text, consent_at timestamptz)
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  version text := btrim(coalesce(consent_value, ''));
  google_email text;
begin
  if uid is null or not exists(select 1 from public.students s where s.id = uid and s.active and s.account_type = 'roster' and s.login_email_bound_at is null) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select lower(btrim(i.identity_data->>'email')) into google_email
    from auth.identities i where i.user_id = uid and i.provider = 'google'
    order by i.created_at desc limit 1;
  if google_email is null then
    raise exception 'google not linked' using errcode = '22023';
  end if;
  if length(google_email) > 254 or google_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or google_email ~ '\.invalid$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  if version !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'consent required' using errcode = '22023';
  end if;
  if exists(select 1 from auth.users u where lower(u.email) = google_email and u.id <> uid) then
    raise exception 'email taken' using errcode = '23505';
  end if;
  update auth.users set email = google_email, email_confirmed_at = coalesce(email_confirmed_at, now()), encrypted_password = null, updated_at = now() where id = uid;
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', google_email), updated_at = now()
    where user_id = uid and provider = 'email';
  update public.students s set
    auth_email = google_email,
    contact_email_updated_at = case when s.contact_email is distinct from google_email then now() else s.contact_email_updated_at end,
    contact_email = google_email,
    wants_updates_at = case when s.wants_updates is distinct from coalesce(updates_value, false) or s.wants_updates_at is null then now() else s.wants_updates_at end,
    wants_updates = coalesce(updates_value, false),
    consent_at = case when s.consent_version is distinct from version then now() else s.consent_at end,
    consent_version = version,
    login_email_bound_at = now()
  where s.id = uid;
  return query select s.contact_email, s.wants_updates, s.consent_version, s.consent_at from public.students s where s.id = uid;
end;
$$;
revoke all on function public.student_link_google(boolean, text) from public, anon;
grant execute on function public.student_link_google(boolean, text) to authenticated;

-- 教師連結 Google：信箱改為 Google 信箱並清除密碼，之後教師帳號＋密碼不能再登入。回傳 Google 信箱。
create or replace function public.teacher_link_google()
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  google_email text;
begin
  if uid is null or not exists(select 1 from public.teacher_access t where t.id = uid and t.active) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select lower(btrim(i.identity_data->>'email')) into google_email
    from auth.identities i where i.user_id = uid and i.provider = 'google'
    order by i.created_at desc limit 1;
  if google_email is null then
    raise exception 'google not linked' using errcode = '22023';
  end if;
  if length(google_email) > 254 or google_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or google_email ~ '\.invalid$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  if exists(select 1 from auth.users u where lower(u.email) = google_email and u.id <> uid) then
    raise exception 'email taken' using errcode = '23505';
  end if;
  update auth.users set email = google_email, email_confirmed_at = coalesce(email_confirmed_at, now()), encrypted_password = null, updated_at = now() where id = uid;
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', google_email), updated_at = now()
    where user_id = uid and provider = 'email';
  return google_email;
end;
$$;
revoke all on function public.teacher_link_google() from public, anon;
grant execute on function public.teacher_link_google() to authenticated;

do $$ begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations(version, name) values ('20261215100000', 'link_google') on conflict do nothing;
  end if;
end $$;
commit;
