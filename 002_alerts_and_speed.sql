-- Run once, after schema.sql.

---------------- faster lists
alter table items add column thumb_path text;
alter table items add column search_text text generated always as (lower(name || ' ' || description || ' ' || code)) stored;
grant insert (thumb_path), update (thumb_path) on items to authenticated;
create index items_list_idx on items (college_id, item_type, status, created_at desc);
create index items_owner_idx on items (user_id);
create index claims_claimant_idx on claims (claimant_id);

create function check_thumb() returns trigger language plpgsql set search_path = public as $$
begin
  if new.thumb_path is not null and split_part(new.thumb_path,'/',1) <> new.user_id::text then
    raise exception 'Invalid photo'; end if;
  return new;
end $$;
-- named to run after items_prepare, which sets user_id
create trigger items_thumb before insert or update of thumb_path on items for each row execute function check_thumb();

create policy read_thumb on storage.objects for select to authenticated
  using (bucket_id = 'item-images' and exists (select 1 from public.items i where i.thumb_path = storage.objects.name));

create function college_stats() returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(t), '[]') from (
    select item_type, status, count(*)::int as n from items
    where college_id = my_college() and not hidden group by 1, 2) t $$;

---------------- match alerts
create table notifications (
  id bigserial primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,        -- the new report
  about_item_id uuid not null references items(id) on delete cascade,  -- your report it may match
  read boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, item_id)
);
alter table private_contacts add column email_alerts boolean not null default true;
grant update (email_alerts) on private_contacts to authenticated;

create function words(t text) returns text[] language sql immutable as
$$ select coalesce(array_agg(w), '{}') from regexp_split_to_table(lower(t), '[^a-z0-9஀-௿]+') w
   where char_length(w) > 2 and w not in ('the','and','with','near','floor','room','block') $$;

create function notify_matches() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, item_id, about_item_id)
  select distinct on (i.user_id) i.user_id, new.id, i.id
  from items i
  where i.college_id = new.college_id and i.item_type <> new.item_type and i.category_id = new.category_id
    and i.user_id <> new.user_id and not i.hidden and i.status in ('active','claim_pending')
    and abs(i.event_date - new.event_date) <= 14
    and words(i.name || ' ' || i.location) && words(new.name || ' ' || new.location)
  order by i.user_id, i.created_at desc
  limit 10
  on conflict do nothing;
  return new;
end $$;
create trigger items_notify after insert on items for each row execute function notify_matches();

alter table notifications enable row level security;
revoke all on notifications from anon, authenticated;
revoke all on sequence notifications_id_seq from anon, authenticated;
grant select, update (read) on notifications to authenticated;
create policy read_alerts on notifications for select to authenticated using (user_id = auth.uid() and can_see_item(item_id));
create policy mark_alerts on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke execute on function college_stats(), notify_matches(), check_thumb(), words(text) from public, anon, authenticated;
grant execute on function college_stats() to authenticated;
