-- Row-level security. Everything is denied unless a line below allows it.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Published to everyone
grant select on public.motorcycles, public.motorcycle_colours, public.dealers to anon, authenticated;
create policy "active motorcycles are public" on public.motorcycles for select to anon, authenticated using (active);
create policy "active colours are public" on public.motorcycle_colours for select to anon, authenticated using (active);
create policy "active dealers are public" on public.dealers for select to anon, authenticated using (active);

-- Your own profile. Column grants stop anyone changing their own role or email.
grant select on public.profiles to authenticated;
grant update (full_name, phone, city) on public.profiles to authenticated;
create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Your own garage
grant select, insert, update, delete on public.wishlist_items, public.cart_items to authenticated;
create policy "own wishlist" on public.wishlist_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own cart" on public.cart_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Orders are readable by their owner but only written by the server, which works out the amounts itself.
grant select on public.orders, public.order_items, public.order_events, public.payments to authenticated;
create policy "read own orders" on public.orders for select to authenticated using (user_id = (select auth.uid()));
create policy "read own order items" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy "read own order events" on public.order_events for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy "read own payments" on public.payments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));

-- Requests: a customer may ask, and may not answer on the dealer's behalf (the checks pin status and reply).
grant select on public.test_rides, public.availability_requests to authenticated;
grant insert on public.test_rides, public.availability_requests to authenticated;
create policy "read own test rides" on public.test_rides for select to authenticated using (user_id = (select auth.uid()));
create policy "ask for a test ride" on public.test_rides for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'requested' and dealer_reply is null);
create policy "read own availability requests" on public.availability_requests for select to authenticated using (user_id = (select auth.uid()));
create policy "ask about availability" on public.availability_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'requested' and dealer_reply is null);

-- Administrators work through the same roles, so their access is checked by the database too.
do $$ declare t text; begin
  foreach t in array array['motorcycles','motorcycle_colours','dealers','inventory','demo_inventory','orders','order_items',
    'order_events','payments','test_rides','availability_requests','settings','audit_log'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "admin full access" on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;
grant usage on all sequences in schema public to authenticated;
create policy "admin reads profiles" on public.profiles for select to authenticated using ((select public.is_admin()));
-- The audit trail is append-only, for administrators as well.
revoke update, delete on public.audit_log from authenticated;
