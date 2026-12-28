// Review clone safety boundary. This snapshot must never connect to a hosted patient database.
export function assertLocalSageBackend(url: string): void {
  const target = new URL(url);
  if (target.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(target.hostname)
    || target.username || target.password || target.port !== "54321") {
    throw new Error("Sage review clone permits only a local Supabase instance on port 54321.");
  }
}
