-- Run once in Supabase SQL Editor: lets the site match every phone's clock to the server clock
create or replace function server_time() returns timestamptz language sql stable as $$ select now() $$;
grant execute on function server_time() to anon, authenticated;
