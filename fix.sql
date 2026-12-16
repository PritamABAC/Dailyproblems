-- Run once in Supabase SQL Editor if you made an account BEFORE running schema.sql
insert into profiles(id,role,shop) select id,case when raw_user_meta_data->>'role'='seller' then 'seller' else 'buyer' end,coalesce(raw_user_meta_data->>'shop','') from auth.users on conflict do nothing;

-- Permissions (needed on newer Supabase projects)
grant usage on schema public to anon, authenticated;
grant select on profiles, listings to anon, authenticated;
grant select on reservations to authenticated;
grant insert, update, delete on listings to authenticated;
grant execute on function reserve(uuid), collect(text) to authenticated;
