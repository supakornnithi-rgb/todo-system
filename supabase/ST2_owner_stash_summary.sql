-- ST2_owner_stash_summary.sql
-- ทำอะไร: เปิด line_users.daily_summary = true ให้เจ้าของ (mode='stash') เพื่อให้ตัวส่ง 9:00/16:00
--   ส่ง Flex carousel ของ Stash ให้เจ้าของ (ST1 เคยปิดไว้เป็น false)
-- รันเมื่อไหร่: รัน "หลังจาก" push apps-script/LineSupabase.gs ตัวใหม่ (ST2) ขึ้น Apps Script แล้วเท่านั้น
--   ถ้ารันก่อน โค้ดเก่าจะเห็น daily_summary=true แล้วส่งสรุปงาน Office แบบเก่าให้เจ้าของ
-- รันซ้ำได้ (idempotent)

update public.line_users
set daily_summary = true
where user_id = (select id from auth.users where lower(email) = 'supakorn.nithi@gmail.com')
  and mode = 'stash';

-- ตรวจผล: เจ้าของต้องเป็น stash/true, Pink ต้องเป็น tasks/true
select display_name, mode, daily_summary from public.line_users order by display_name;
