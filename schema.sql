-- Paste this whole file into Supabase > SQL Editor > Run
create table profiles(id uuid primary key references auth.users on delete cascade,role text not null check(role in('buyer','seller')),shop text);
create table listings(id uuid primary key default gen_random_uuid(),seller_id uuid not null references profiles(id) on delete cascade,title text not null,description text,photo_url text not null,start_price int not null check(start_price>0),floor_price int not null check(floor_price>0 and floor_price<=start_price),portions int not null check(portions>=0),cooked_at timestamptz not null,eat_by timestamptz not null,opens_at timestamptz not null default now(),closes_at timestamptz not null,created_at timestamptz default now(),check(closes_at>opens_at));
create table reservations(id uuid primary key default gen_random_uuid(),listing_id uuid not null references listings on delete cascade,buyer_id uuid not null references profiles(id),price int not null,code text not null unique,status text not null default 'reserved' check(status in('reserved','collected')),created_at timestamptz default now());
alter table profiles enable row level security;alter table listings enable row level security;alter table reservations enable row level security;
create policy "read profiles" on profiles for select using(true);
create policy "read listings" on listings for select using(true);
create policy "sellers add" on listings for insert with check(seller_id=auth.uid() and exists(select 1 from profiles p where p.id=auth.uid() and p.role='seller'));
create policy "sellers edit" on listings for update using(seller_id=auth.uid());
create policy "sellers delete" on listings for delete using(seller_id=auth.uid());
create policy "own orders" on reservations for select using(buyer_id=auth.uid() or exists(select 1 from listings l where l.id=listing_id and l.seller_id=auth.uid()));
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,role,shop) values(new.id,case when new.raw_user_meta_data->>'role'='seller' then 'seller' else 'buyer' end,coalesce(new.raw_user_meta_data->>'shop','')); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function handle_new_user();
-- The price is recalculated here on the server at the moment of purchase
create function reserve(lid uuid) returns reservations language plpgsql security definer set search_path=public as $$
declare l listings; p int; r reservations;
begin
 if not exists(select 1 from profiles where id=auth.uid() and role='buyer') then raise exception 'Only student accounts can reserve'; end if;
 select * into l from listings where id=lid for update;
 if not found or l.closes_at<=now() then raise exception 'This listing has closed'; end if;
 if l.portions<=0 then raise exception 'Sold out'; end if;
 p:=round(l.start_price-(l.start_price-l.floor_price)*least(1,greatest(0,extract(epoch from now()-l.opens_at)/extract(epoch from l.closes_at-l.opens_at))));
 update listings set portions=portions-1 where id=lid;
 insert into reservations(listing_id,buyer_id,price,code) values(lid,auth.uid(),p,upper(substr(md5(random()::text||clock_timestamp()::text),1,6))) returning * into r;
 return r;
end $$;
create function collect(c text) returns text language plpgsql security definer set search_path=public as $$
declare r reservations; t text;
begin
 select rs.* into r from reservations rs join listings l on l.id=rs.listing_id where rs.code=c and l.seller_id=auth.uid() for update of rs;
 if not found then raise exception 'Code not found for your stall'; end if;
 if r.status='collected' then raise exception 'Already collected'; end if;
 update reservations set status='collected' where id=r.id;
 select title into t from listings where id=r.listing_id;
 return t||' ฿'||r.price;
end $$;
insert into storage.buckets(id,name,public) values('food','food',true);
create policy "sellers upload photos" on storage.objects for insert to authenticated with check(bucket_id='food' and (storage.foldername(name))[1]=auth.uid()::text);
