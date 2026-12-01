-- =============================================================================
-- ST1_stash.sql — Stash: กล่องจดข้อความ/ลิงก์ไว้ใช้ซ้ำ (เก็บผ่าน LINE bot และหน้าเว็บ) + ปิดสรุปงาน LINE ของเจ้าของ
-- สิ่งที่ไฟล์นี้ทำ:
--   1) เพิ่มคอลัมน์ line_users.mode ('tasks' | 'stash') และ line_users.daily_summary (boolean)
--   2) ตั้งเจ้าของ (supakorn.nithi@gmail.com) เป็น mode='stash', daily_summary=false (Pink ไม่ถูกแตะ)
--   3) ให้เว็บอ่านได้เฉพาะ mode ของตัวเอง (policy + column grant)
--   4) สร้างตาราง public.stash_items + RLS + index + trigger updated_at + realtime
--   5) ตั้ง pg_cron 'stash-purge-trash' ลบของในถังขยะที่เกิน 7 วัน ทุกวัน 00:30 น. เวลาไทย
-- วิธีใช้: เปิด Supabase Dashboard -> SQL Editor -> วางไฟล์นี้ทั้งไฟล์ -> กด Run
-- รันซ้ำได้ไม่พัง (idempotent): ทุก create/add มี guard
-- =============================================================================

begin;

-- 1. line_users.mode + check constraint (drop แล้ว add ใหม่เพื่อให้รันซ้ำได้)
alter table public.line_users add column if not exists mode text not null default 'tasks';
alter table public.line_users drop constraint if exists line_users_mode_check;
alter table public.line_users add constraint line_users_mode_check check (mode in ('tasks','stash'));

-- 2. line_users.daily_summary
alter table public.line_users add column if not exists daily_summary boolean not null default true;

-- 3. เจ้าของ: ข้อความ LINE เข้า Stash และหยุดรับสรุปงาน 9:00/16:00 (แถวของ Pink ไม่ถูกแตะ)
update public.line_users set mode = 'stash', daily_summary = false
where user_id = (select id from auth.users where lower(email) = 'supakorn.nithi@gmail.com');

-- 4. ให้เว็บแอพอ่านได้เฉพาะ user_id + mode ของแถวตัวเอง (column-level grant — ไม่ให้เห็น line_user_id/display_name/daily_summary)
drop policy if exists line_users_select_own on public.line_users;
create policy line_users_select_own on public.line_users for select to authenticated
  using ((select auth.uid()) = user_id);
grant select (user_id, mode) on public.line_users to authenticated;

-- 5. ตาราง stash_items
create table if not exists public.stash_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  kind text generated always as (case when body ~* 'https?://[^[:space:]]+' then 'link' else 'text' end) stored,
  tags text[] not null default '{}',
  pinned boolean not null default false,
  source text not null default 'app' check (source in ('app','line')),
  trashed_at timestamptz,                       -- null = ใช้งานอยู่, ไม่ null = อยู่ในถังขยะตั้งแต่เวลานี้
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_stash_items_user_active
  on public.stash_items (user_id, trashed_at, created_at desc);

drop trigger if exists trg_stash_items_set_updated_at on public.stash_items;
create trigger trg_stash_items_set_updated_at
  before update on public.stash_items
  for each row execute function public.set_updated_at();

alter table public.stash_items enable row level security;

drop policy if exists stash_items_select_own on public.stash_items;
create policy stash_items_select_own on public.stash_items for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists stash_items_insert_own on public.stash_items;
create policy stash_items_insert_own on public.stash_items for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists stash_items_update_own on public.stash_items;
create policy stash_items_update_own on public.stash_items for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists stash_items_delete_own on public.stash_items;
create policy stash_items_delete_own on public.stash_items for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.stash_items from anon, authenticated;
grant select, insert, update, delete on public.stash_items to authenticated;
grant all on public.stash_items to service_role;

commit;

-- 6. Realtime — เพิ่ม stash_items เข้า publication (guarded)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stash_items'
  ) then
    alter publication supabase_realtime add table public.stash_items;
  end if;
end $$;

-- 7. pg_cron: ลบของในถังขยะที่เกิน 7 วัน ทุกวัน 17:30 UTC = 00:30 น. เวลาไทย (guarded unschedule แล้ว schedule ใหม่)
create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'stash-purge-trash') then
    perform cron.unschedule('stash-purge-trash');
  end if;
end;
$$;

select cron.schedule(
  'stash-purge-trash',
  '30 17 * * *',
  $$delete from public.stash_items where trashed_at is not null and trashed_at < now() - interval '7 days'$$
);

-- 8. ตรวจผล
-- 8.1 เจ้าของต้องเป็น mode=stash, daily_summary=false ; Pink ต้องเป็น tasks, true
select l.display_name, u.email, l.mode, l.daily_summary
from public.line_users l join auth.users u on u.id = l.user_id;

-- 8.2 คอลัมน์ของ stash_items
select column_name, data_type, is_nullable, column_default, is_generated
from information_schema.columns
where table_schema = 'public' and table_name = 'stash_items'
order by ordinal_position;

-- 8.3 cron job ต้องเห็น stash-purge-trash '30 17 * * *'
select jobname, schedule, command from cron.job where jobname = 'stash-purge-trash';

-- 8.4 realtime publication ต้องมี 1 แถว
select pubname, schemaname, tablename from pg_publication_tables
where pubname = 'supabase_realtime' and tablename = 'stash_items';
