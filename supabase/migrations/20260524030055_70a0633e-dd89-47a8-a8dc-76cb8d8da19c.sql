
-- Restrict the signup trigger function (it's only meant to run via the auth trigger)
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Add search_path to touch_updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
