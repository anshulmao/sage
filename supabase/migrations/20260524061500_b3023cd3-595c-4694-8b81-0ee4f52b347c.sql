
-- Ensure trigger exists on auth.users to call public.handle_new_user
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Local-review snapshot: omitted existing-user profile backfill. Never apply to a live project.
