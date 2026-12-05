-- Supabase SQL Editor에서 실행하세요.
-- 최초 관리자 지정은 본인 계정으로 가입한 뒤 아래 주석의 UPDATE를 직접 실행합니다.
create extension if not exists pgcrypto;

create table if not exists public.member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected','blocked')),
  is_admin boolean not null default false,
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

alter table public.member_profiles enable row level security;

create or replace function public.create_member_profile()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.member_profiles(user_id, display_name, status)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name',''), 'pending')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_member_profile on auth.users;
create trigger on_auth_user_created_member_profile
after insert on auth.users
for each row execute procedure public.create_member_profile();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.member_profiles
    where user_id = auth.uid() and is_admin = true and status = 'approved'
  );
$$;

drop policy if exists "member reads own profile" on public.member_profiles;
create policy "member reads own profile"
on public.member_profiles for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "admin updates member profiles" on public.member_profiles;
create policy "admin updates member profiles"
on public.member_profiles for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admin reads all profiles" on public.member_profiles;
create policy "admin reads all profiles"
on public.member_profiles for select to authenticated
using (public.is_admin());

-- 관리자 계정 최초 지정 방법:
-- 1) Supabase Authentication에서 관리자 계정으로 회원가입
-- 2) 해당 계정으로 로그인하여 member_profiles의 user_id 확인
-- 3) 아래 UUID를 실제 본인 user_id로 바꾸어 SQL Editor에서 실행:
-- update public.member_profiles
-- set status='approved', is_admin=true, reviewed_at=now()
-- where user_id='YOUR_AUTH_USER_UUID';

-- 승인/거절/차단은 관리자 세션에서만 허용됩니다.
-- 일반 사용자는 자신의 승인 상태를 변경할 수 없습니다.
