create table admins(user_id uuid primary key references auth.users on delete cascade);
create table profiles(id uuid primary key references auth.users on delete cascade,name text,phone text,email text,blocked boolean not null default false,created_at timestamptz default now());
create table videos(id uuid primary key default gen_random_uuid(),title text not null,description text default '',category text not null default 'Nyingine',price int not null check(price>0),thumb_path text,trailer_path text,video_path text not null,published boolean not null default true,created_at timestamptz default now());
create table orders(id uuid primary key default gen_random_uuid(),user_id uuid not null references profiles on delete cascade,video_id uuid not null references videos on delete restrict,amount int not null,txn_ref text not null,payer_phone text not null,status text not null default 'pending' check(status in('pending','approved','rejected')),created_at timestamptz default now(),verified_at timestamptz);
create unique index one_ref on orders(txn_ref) where status<>'rejected';
create unique index one_buy on orders(user_id,video_id) where status<>'rejected';

create function is_admin() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from admins where user_id=auth.uid())$$;
create function is_active() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from profiles where id=auth.uid() and not blocked)$$;
create function new_user() returns trigger language plpgsql security definer set search_path=public as $$begin
 insert into profiles(id,name,phone,email) values(new.id,new.raw_user_meta_data->>'name',new.raw_user_meta_data->>'phone',new.email);return new;end$$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

create function submit_payment(vid uuid,ref text,phone text) returns void language plpgsql security definer set search_path=public as $$
declare p int; r text:=upper(regexp_replace(ref,'\s','','g'));
begin
 if not is_active() then raise exception 'Akaunti haijaruhusiwa';end if;
 if r is null or r !~ '^[A-Z0-9.\-]{6,40}$' then raise exception 'Namba ya muamala si sahihi';end if;
 if phone is null or phone !~ '^\+?[0-9 ]{10,15}$' then raise exception 'Namba ya simu si sahihi';end if;
 select price into p from videos where id=vid and published;
 if p is null then raise exception 'Video haipatikani';end if;
 insert into orders(user_id,video_id,amount,txn_ref,payer_phone) values(auth.uid(),vid,p,r,phone);
exception when unique_violation then raise exception 'Muamala huu umeshatumwa, au tayari una ombi la video hii';
end$$;
create function review(oid uuid,ok boolean) returns void language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then raise exception 'Hairuhusiwi';end if;
 update orders set status=case when ok then 'approved' else 'rejected' end,verified_at=now() where id=oid;end$$;
create function set_blocked(uid uuid,b boolean) returns void language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then raise exception 'Hairuhusiwi';end if;
 update profiles set blocked=b where id=uid;end$$;
create function stats() returns table(kind text,label text,total bigint) language sql stable security definer set search_path=public as $$
 select k,to_char(verified_at at time zone 'Africa/Dar_es_Salaam',f),sum(amount) from orders,(values('siku','YYYY-MM-DD'),('mwezi','YYYY-MM'))x(k,f)
 where status='approved' and is_admin() group by 1,2 order by 1,2 desc$$;

alter table admins enable row level security;
alter table profiles enable row level security;
alter table videos enable row level security;
alter table orders enable row level security;
create policy p1 on profiles for select using(id=auth.uid() or is_admin());
create policy v1 on videos for select using(published or is_admin() or exists(select 1 from orders o where o.video_id=videos.id and o.user_id=auth.uid()));
create policy v2 on videos for all using(is_admin()) with check(is_admin());
create policy o1 on orders for select using(user_id=auth.uid() or is_admin());

insert into storage.buckets(id,name,public) values('media','media',true),('videos','videos',false);
create policy s1 on storage.objects for all using(bucket_id in('media','videos') and is_admin()) with check(bucket_id in('media','videos') and is_admin());
create policy s2 on storage.objects for select using(bucket_id='videos' and is_active() and exists(
 select 1 from public.orders o join public.videos v on v.id=o.video_id where o.user_id=auth.uid() and o.status='approved' and v.video_path=storage.objects.name));
