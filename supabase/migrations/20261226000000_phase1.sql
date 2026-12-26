create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  normalized_name text not null,
  quantity numeric(12,3) not null default 1,
  measurement_unit text not null default 'pcs',
  storage_location text not null default 'Fridge'
    check (storage_location in ('Fridge', 'Freezer', 'Pantry')),
  expiration_date date,
  date_added timestamptz not null default now(),
  last_updated timestamptz not null default now(),
  image_url text,
  barcode text,
  category text,
  product_information jsonb not null default '{}'::jsonb
);

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  ingredients jsonb not null default '[]'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  prep_minutes integer,
  cook_minutes integer,
  servings integer,
  source text,
  source_data jsonb not null default '{}'::jsonb,
  is_ai_generated boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_recipes (
  user_id uuid not null references auth.users(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table if not exists public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'My Shopping List',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  shopping_list_id uuid not null references public.shopping_lists(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  quantity numeric(12,3),
  measurement_unit text,
  category text,
  is_purchased boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dietary_preferences jsonb not null default '[]'::jsonb,
  allergies jsonb not null default '[]'::jsonb,
  disliked_ingredients jsonb not null default '[]'::jsonb,
  preferred_cuisines jsonb not null default '[]'::jsonb,
  household_servings integer not null default 1,
  preferred_unit text not null default 'metric',
  notification_preferences jsonb not null default '{}'::jsonb,
  appearance text not null default 'light',
  updated_at timestamptz not null default now()
);

create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  planned_date date not null,
  meal_type text not null check (meal_type in ('Breakfast', 'Lunch', 'Dinner')),
  recipe_id uuid references public.recipes(id) on delete set null,
  recipe_data jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.scan_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scan_type text not null check (scan_type in ('camera', 'barcode')),
  status text not null,
  detected_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ingredient_id uuid references public.ingredients(id) on delete set null,
  ingredient_name text not null,
  change_type text not null check (change_type in ('added', 'edited', 'consumed', 'discarded', 'deleted')),
  quantity numeric(12,3),
  measurement_unit text,
  storage_location text,
  recorded_at timestamptz not null default now()
);

create index if not exists ingredients_user_id_idx on public.ingredients(user_id);
create index if not exists ingredients_expiration_idx on public.ingredients(user_id, expiration_date);
create index if not exists ingredients_normalized_idx on public.ingredients(normalized_name);
create index if not exists shopping_items_list_idx on public.shopping_list_items(shopping_list_id);
create index if not exists meal_plans_user_date_idx on public.meal_plans(user_id, planned_date);
create index if not exists scan_history_user_idx on public.scan_history(user_id, created_at desc);
create index if not exists inventory_changes_user_idx on public.inventory_changes(user_id, recorded_at desc);

alter table public.profiles enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipes enable row level security;
alter table public.saved_recipes enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_list_items enable row level security;
alter table public.user_preferences enable row level security;
alter table public.meal_plans enable row level security;
alter table public.scan_history enable row level security;
alter table public.inventory_changes enable row level security;

create policy "Users manage their profile"
  on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users manage their ingredients"
  on public.ingredients for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Recipe catalog is readable"
  on public.recipes for select using (true);

create policy "Users manage saved recipes"
  on public.saved_recipes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage shopping lists"
  on public.shopping_lists for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage shopping items"
  on public.shopping_list_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage preferences"
  on public.user_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage meal plans"
  on public.meal_plans for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage scan history"
  on public.scan_history for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage inventory changes"
  on public.inventory_changes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email, updated_at = now();
  insert into public.user_preferences (user_id) values (new.id) on conflict do nothing;
  insert into public.shopping_lists (user_id, name) values (new.id, 'My Shopping List')
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.delete_account()
returns void
language plpgsql
security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_account() from public;
grant execute on function public.delete_account() to authenticated;
