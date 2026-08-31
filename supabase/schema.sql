-- =====================================================================
-- SNS Books 2 — Commerce schema (Supabase/Postgres)
-- Run this in: Supabase Dashboard → SQL Editor → New query → Run
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Profiles (mirrors auth.users, holds customer + role data)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  phone text not null default '',
  country text not null default 'Tanzania',
  region text not null default '',
  address text not null default '',
  role text not null default 'USER' check (role in ('USER','ADMIN','AUTHOR')),
  marketing_consent boolean not null default false,
  disabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'ADMIN' and not p.disabled
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, country, role, marketing_consent)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'country', 'Tanzania'),
    coalesce(nullif(new.raw_user_meta_data->>'role',''), 'USER'),
    coalesce((new.raw_user_meta_data->>'marketing_consent')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id or public.is_admin());
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id or public.is_admin()) with check (auth.uid() = id or public.is_admin());

-- Admin-only helper returning profiles joined with auth email, and accounts
-- for users who have registered but whose profile row has not yet been created.
create or replace function public.admin_list_users()
returns table (
  id uuid,
  name text,
  email text,
  country text,
  role text,
  disabled boolean,
  created_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
  select
    p.id,
    p.name,
    u.email,
    p.country,
    p.role,
    p.disabled,
    coalesce(p.created_at, u.created_at)
  from auth.users u
  left join public.profiles p on p.id = u.id
  where public.is_admin()
  order by p.created_at desc nulls last;
$$;

-- ---------------------------------------------------------------------
-- Products (catalogue reflects seed content; commerce data lives here)
-- editions: jsonb array [{type,label,price,currency,stock(integer|null),preorder}]
--   type in ('physical','ebook','bundle'), stock NULL = unlimited
-- ---------------------------------------------------------------------
create table public.book_products (
  id uuid primary key default gen_random_uuid(),
  book_slug text unique not null,
  book_id text not null,
  title text not null,
  subtitle text not null default '',
  cover text,
  category text not null default 'Fiction',
  status text not null default 'live' check (status in ('live','draft','preorder','out_of_stock')),
  sample_count integer not null default 1,
  editions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.book_products enable row level security;

create policy "products_select_public" on public.book_products for select using (status <> 'draft' or public.is_admin());
create policy "products_admin_insert" on public.book_products for insert with check (public.is_admin());
create policy "products_admin_update" on public.book_products for update using (public.is_admin()) with check (public.is_admin());
create policy "products_admin_delete" on public.book_products for delete using (public.is_admin());

-- ---------------------------------------------------------------------
-- Coupons
-- ---------------------------------------------------------------------
create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  percent_off numeric not null check (percent_off between 0 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.coupons enable row level security;

create policy "coupons_select_active" on public.coupons for select using (active or public.is_admin());
create policy "coupons_admin_insert" on public.coupons for insert with check (public.is_admin());
create policy "coupons_admin_update" on public.coupons for update using (public.is_admin()) with check (public.is_admin());
create policy "coupons_admin_delete" on public.coupons for delete using (public.is_admin());

-- ---------------------------------------------------------------------
-- FAQ
-- ---------------------------------------------------------------------
create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  section text not null default 'General',
  question text not null,
  answer text not null,
  sort integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.faqs enable row level security;

create policy "faqs_select_active" on public.faqs for select using (active or public.is_admin());
create policy "faqs_admin_insert" on public.faqs for insert with check (public.is_admin());
create policy "faqs_admin_update" on public.faqs for update using (public.is_admin()) with check (public.is_admin());
create policy "faqs_admin_delete" on public.faqs for delete using (public.is_admin());

-- ---------------------------------------------------------------------
-- Site settings (key/value)
-- ---------------------------------------------------------------------
create table public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb
);

alter table public.site_settings enable row level security;

create policy "settings_select" on public.site_settings for select using (true);
create policy "settings_admin_insert" on public.site_settings for insert with check (public.is_admin());
create policy "settings_admin_update" on public.site_settings for update using (public.is_admin()) with check (public.is_admin());
create policy "settings_admin_delete" on public.site_settings for delete using (public.is_admin());

-- ---------------------------------------------------------------------
-- Orders
-- items jsonb: [{bookId,bookSlug,title,edition,quantity,unitPrice,currency,stockItem}]
-- ---------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  user_id uuid references public.profiles(id) on delete set null,
  email text not null,
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded','cancelled')),
  fulfilment text not null default 'awaiting_processing' check (fulfilment in ('preorder_confirmed','awaiting_processing','processing','packed','dispatched','delivered','cancelled')),
  total numeric not null check (total >= 0),
  currency text not null default 'TZS',
  items jsonb not null default '[]'::jsonb,
  payment_method text not null default '',
  provider text not null default 'Flutterwave',
  tx_ref text,
  customer_name text not null,
  phone text not null,
  country text not null default 'Tanzania',
  region text not null default '',
  address text not null default '',
  notes text,
  marketing_consent boolean not null default false,
  coupon_code text,
  discount numeric not null default 0,
  courier_ref text,
  is_preorder boolean not null default false,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

create policy "orders_select" on public.orders for select using (auth.uid() = user_id or public.is_admin());
create policy "orders_insert" on public.orders for insert with check (auth.uid() = user_id or public.is_admin());
create policy "orders_admin_update" on public.orders for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  tx_ref text unique not null,
  provider text not null default 'Flutterwave',
  method text not null default '',
  amount numeric not null,
  currency text not null default 'TZS',
  status text not null default 'pending' check (status in ('created','pending','confirmed','failed')),
  meta jsonb,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

alter table public.payments enable row level security;

create policy "payments_select" on public.payments for select using (auth.uid() = user_id or public.is_admin());
create policy "payments_insert" on public.payments for insert with check (auth.uid() = user_id or public.is_admin());
create policy "payments_admin_update" on public.payments for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Entitlements (e-book access). Unique per user+book: rebuy refreshes grant.
-- ---------------------------------------------------------------------
create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_slug text not null,
  order_id uuid references public.orders(id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked boolean not null default false,
  revoked_at timestamptz,
  granted_by uuid references public.profiles(id) on delete set null,
  unique (user_id, book_slug)
);

alter table public.entitlements enable row level security;

create policy "entitlements_select" on public.entitlements for select using (auth.uid() = user_id or public.is_admin());
create policy "entitlements_admin_insert" on public.entitlements for insert with check (public.is_admin());
create policy "entitlements_admin_update" on public.entitlements for update using (public.is_admin()) with check (public.is_admin());
create policy "entitlements_admin_delete" on public.entitlements for delete using (public.is_admin());

-- ---------------------------------------------------------------------
-- Reading progress + bookmarks
-- ---------------------------------------------------------------------
create table public.reading_progress (
  user_id uuid references public.profiles(id) on delete cascade,
  book_slug text not null,
  chapter_slug text not null default '',
  position numeric not null default 0,
  percentage numeric not null default 0,
  last_read_at timestamptz not null default now(),
  primary key (user_id, book_slug)
);

alter table public.reading_progress enable row level security;

create policy "progress_own_all" on public.reading_progress for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  book_slug text not null,
  chapter_slug text not null,
  chapter_title text not null default '',
  position numeric not null default 0,
  note text,
  created_at timestamptz not null default now()
);

alter table public.bookmarks enable row level security;

create policy "bookmarks_own_all" on public.bookmarks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- Analytics
-- ---------------------------------------------------------------------
create table public.analytics_events (
  id bigserial primary key,
  type text not null,
  user_id uuid,
  book_slug text,
  meta jsonb,
  at timestamptz not null default now()
);

alter table public.analytics_events enable row level security;

create policy "events_insert" on public.analytics_events for insert to anon, authenticated with check (true);
create policy "events_select_admin" on public.analytics_events for select using (public.is_admin());

-- =====================================================================
-- complete_purchase: atomic stock reservation + order finalisation.
-- Called by the Flutterwave verify endpoint (service role) once the
-- gateway confirms payment. Idempotent.
-- =====================================================================
create or replace function public.complete_purchase(p_tx_ref text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay public.payments%rowtype;
  v_order public.orders%rowtype;
  v_item jsonb;
  v_edition jsonb;
  v_book public.book_products%rowtype;
  v_editions jsonb;
  v_updated int;
  v_result jsonb;
begin
  select * into v_pay from public.payments where tx_ref = p_tx_ref;
  if not found then
    raise exception 'payment_not_found';
  end if;

  if v_pay.status = 'confirmed' then
    select * into v_order from public.orders where id = v_pay.order_id;
    return to_jsonb(v_order);
  end if;

  if v_pay.status <> 'pending' then
    raise exception 'payment_not_pending';
  end if;

  select * into v_order from public.orders where id = v_pay.order_id for update;
  if v_order.status <> 'pending' then
    raise exception 'order_not_pending';
  end if;

  -- Reserve stock for physical/bundle items (atomic, non-preorder only).
  for v_item in select * from jsonb_array_elements(v_order.items) loop
    if (v_item->>'edition') in ('physical','bundle') and coalesce((v_item->>'stockItem')::boolean, false) then
      select * into v_book from public.book_products where book_slug = v_item->>'bookSlug' for update;
      if not found then
        raise exception 'book_not_found';
      end if;

      select e into v_edition
      from jsonb_array_elements(v_book.editions) e
      where e->>'type' = v_item->>'edition'
      limit 1;
      if v_edition is null then
        raise exception 'edition_not_found';
      end if;

      if (v_edition->>'preorder')::boolean then
        v_order.is_preorder := true;
      elsif v_edition->>'stock' is not null then
        v_editions := (
          select jsonb_agg(
            case when x->>'type' = v_item->>'edition'
              then x || jsonb_build_object('stock', coalesce((x->>'stock')::int, 0) - (v_item->>'quantity')::int)
              else x
            end
          )
          from jsonb_array_elements(v_book.editions) x
        );
        update public.book_products
          set editions = v_editions,
              updated_at = now()
          where id = v_book.id
            and (select (x->>'stock')::int from jsonb_array_elements(editions) x where x->>'type' = v_item->>'edition') >= (v_item->>'quantity')::int;
        get diagnostics v_updated = row_count;
        if v_updated = 0 then
          raise exception 'insufficient_stock';
        end if;
      end if;
    end if;
  end loop;

  update public.orders
    set status = 'paid',
        paid_at = now(),
        is_preorder = v_order.is_preorder,
        fulfilment = case when v_order.is_preorder then 'preorder_confirmed' else 'awaiting_processing' end,
        updated_at = now()
    where id = v_order.id
    returning * into v_order;

  update public.payments
    set status = 'confirmed',
        confirmed_at = now()
    where id = v_pay.id;

  -- Grant e-book entitlements (upsert: rebuy refreshes access).
  if v_order.user_id is not null then
    for v_item in select * from jsonb_array_elements(v_order.items) loop
      if (v_item->>'edition') in ('ebook','bundle') then
        insert into public.entitlements (user_id, book_slug, order_id, granted_at, revoked)
        values (v_order.user_id, v_item->>'bookSlug', v_order.id, now(), false)
        on conflict (user_id, book_slug)
        do update set revoked = false, revoked_at = null, order_id = excluded.order_id, granted_at = now();
      end if;
    end loop;
  end if;

  insert into public.analytics_events (type, user_id, book_slug, meta)
  values ('purchase', v_order.user_id, null, jsonb_build_object('order', v_order.reference, 'total', v_order.total));

  select to_jsonb(v_order) into v_result;
  return v_result;
end;
$$;

-- =====================================================================
-- Guest order tracking: returns limited order info when ref+email match.
-- =====================================================================
create or replace function public.lookup_order(p_ref text, p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_o public.orders%rowtype;
begin
  select * into v_o
  from public.orders o
  where o.reference = p_ref and lower(o.email) = lower(p_email)
  limit 1;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'reference', to_jsonb(v_o.reference),
    'status', to_jsonb(v_o.status),
    'fulfilment', to_jsonb(v_o.fulfilment),
    'courier_ref', to_jsonb(v_o.courier_ref),
    'items', v_o.items,
    'total', to_jsonb(v_o.total),
    'currency', to_jsonb(v_o.currency),
    'is_preorder', to_jsonb(v_o.is_preorder),
    'created_at', to_jsonb(v_o.created_at),
    'updated_at', to_jsonb(v_o.updated_at)
  );
end;
$$;

grant execute on function public.lookup_order(text, text) to anon, authenticated;

-- =====================================================================
-- Storage buckets
--   covers  -> public book covers (optional; static covers used today)
--   ebooks  -> protected e-book files (future protected distribution)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('covers', 'covers', true), ('ebooks', 'ebooks', false)
on conflict (id) do nothing;

create policy "ebooks_admin_all" on storage.objects
  for all using (bucket_id = 'ebooks' and public.is_admin())
  with check (bucket_id = 'ebooks' and public.is_admin());

create policy "covers_read" on storage.objects
  for select using (bucket_id = 'covers');

create policy "covers_admin_insert" on storage.objects
  for insert with check (bucket_id = 'covers' and public.is_admin());