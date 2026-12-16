-- Run once in Supabase SQL Editor: adds the reusable box choice to orders
alter table reservations add column if not exists box text not null default 'own';
drop function if exists reserve(uuid);
create function reserve(lid uuid, box text default 'own') returns reservations language plpgsql security definer set search_path=public as $$
declare l listings; p int; r reservations;
begin
 if not exists(select 1 from profiles where id=auth.uid() and role='buyer') then raise exception 'Only student accounts can reserve'; end if;
 select * into l from listings where id=lid for update;
 if not found or l.closes_at<=now() then raise exception 'This listing has closed'; end if;
 if l.portions<=0 then raise exception 'Sold out'; end if;
 p:=round(l.start_price-(l.start_price-l.floor_price)*least(1,greatest(0,extract(epoch from now()-l.opens_at)/extract(epoch from l.closes_at-l.opens_at))));
 update listings set portions=portions-1 where id=lid;
 insert into reservations(listing_id,buyer_id,price,code,box) values(lid,auth.uid(),p,upper(substr(md5(random()::text||clock_timestamp()::text),1,6)),case when box='new' then 'new' else 'own' end) returning * into r;
 return r;
end $$;
grant execute on function reserve(uuid,text) to authenticated;
