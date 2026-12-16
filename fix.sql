-- Run once in Supabase SQL Editor if you made an account BEFORE running schema.sql
insert into profiles(id,role,shop) select id,case when raw_user_meta_data->>'role'='seller' then 'seller' else 'buyer' end,coalesce(raw_user_meta_data->>'shop','') from auth.users on conflict do nothing;
