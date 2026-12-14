-- Google 登入（Supabase Auth 的 Google provider）。
--
-- 用 Google 第一次登入時，Auth 會建立帳號，但沒有網站需要的會員資料（學校、同意蒐集說明），
-- 註冊觸發器 private.handle_member_signup 也不會處理（它只處理信箱註冊）。
-- 網站會請使用者補填姓名、縣市學校並勾選同意，再呼叫 member_complete_oauth_signup 建立會員資料。
-- 建好的資料和信箱註冊的會員完全一樣（account_type = 'member'，school_id = 'member'，教師後台看不到）。
--
-- 已經有帳號的人（信箱註冊會員、已綁定登入信箱的名單學生）用同一個 Gmail 登入時，
-- Supabase 會自動連到原本的帳號，不會走到這裡。
--
-- 還沒補填就想改用學號登入的同學，可以按「取消」：member_discard_oauth_signup 會刪掉這個
-- 只有 Google 身分、沒有任何網站資料的帳號，之後用學號綁定同一個 Gmail 才不會被擋。
begin;

create or replace function public.member_complete_oauth_signup(name_value text, school_value text, updates_value boolean, consent_value text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  account auth.users%rowtype;
  display_name text := btrim(coalesce(name_value, ''));
  consent text := btrim(coalesce(consent_value, ''));
  school public.schools%rowtype;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into account from auth.users where id = uid;
  -- 只給用 Google 等外部身分登入、還沒有網站資料的帳號使用。
  if not found
    or not exists(select 1 from auth.identities i where i.user_id = uid and i.provider <> 'email')
    or exists(select 1 from public.students s where s.id = uid)
    or exists(select 1 from public.teacher_access t where t.id = uid) then
    raise exception 'signup not allowed' using errcode = '42501';
  end if;
  if account.email is null or account.email ~* '\.invalid$' or account.email_confirmed_at is null then
    raise exception 'MEMBER_EMAIL_NOT_ALLOWED' using errcode = '22023';
  end if;
  if length(display_name) not between 1 and 50 then
    raise exception 'MEMBER_NAME_INVALID' using errcode = '22023';
  end if;
  if consent !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'MEMBER_CONSENT_REQUIRED' using errcode = '22023';
  end if;
  select * into school from public.schools where code = school_value;
  if not found then
    raise exception 'MEMBER_SCHOOL_INVALID' using errcode = '22023';
  end if;
  insert into public.students(
    id, school_id, student_id, name, teaching_group, original_class, original_seat_number, auth_email,
    account_type, county, school_code, school_name,
    contact_email, contact_email_updated_at, consent_version, consent_at, wants_updates, wants_updates_at, login_email_bound_at)
  values (
    uid, 'member', null, display_name, '會員', '', '', lower(account.email),
    'member', school.county, school.code, school.name,
    lower(account.email), now(), consent, now(), coalesce(updates_value, false), now(), now());
end;
$$;
revoke all on function public.member_complete_oauth_signup(text, text, boolean, text) from public, anon;
grant execute on function public.member_complete_oauth_signup(text, text, boolean, text) to authenticated;

create or replace function public.member_discard_oauth_signup()
returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  -- 只刪「只有外部身分（沒有密碼登入身分）、沒有任何網站資料」的帳號。
  delete from auth.users u
  where u.id = uid
    and exists(select 1 from auth.identities i where i.user_id = uid and i.provider <> 'email')
    and not exists(select 1 from auth.identities i where i.user_id = uid and i.provider = 'email')
    and not exists(select 1 from public.students s where s.id = uid)
    and not exists(select 1 from public.teacher_access t where t.id = uid);
end;
$$;
revoke all on function public.member_discard_oauth_signup() from public, anon;
grant execute on function public.member_discard_oauth_signup() to authenticated;

do $$ begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations(version, name) values ('20261214150000', 'google_signin') on conflict do nothing;
  end if;
end $$;
commit;
