# Sage

Private product exploration repository for a personal health agent. A sanitized source baseline from the latest Lovable app is included for review. Do not connect this repository to a live backend, use actual health records, or deploy before explicit review.

## Isolated review snapshot

This private repository is an imported, deliberately disconnected source snapshot of the latest Lovable Sage project at `88d98f43219abf12c1f6ac27f73a7a0cd4a194c2`. It is for redesign and code audit, not deployment or health-care use.

## Local review
- The original TanStack/Vite source and `bun.lock` are included. Dependency install/build have not been run here. Use `bun install --frozen-lockfile` then `bun run build` in an isolated local workspace if dependencies are available. For development, use `bun run dev` with synthetic fixtures only.
- `.env.example` contains blank key placeholders and loopback-only Supabase locations. Do not use the hosted project's credentials or real records. Auth/data routes require an isolated mock/local backend before they can be exercised. A safety guard rejects non-loopback Supabase URLs. The AI helper is disabled by default and targets only a local synthetic fixture if explicitly enabled. No AI call, database connection, migration, or deployment was performed.
- DDL migrations are provided for source inspection. The historical existing-user profile backfill was removed, and the original Supabase project link was not imported. Do not apply any migrations to a hosted instance. A separate local mock dataset and UI demo should be built from fictional data.
- The mic image is the same-path fallback from the older private GitHub snapshot because Lovable's file API does not return binary bytes. Latest-image parity is unverified.

Review `SAGE_SOURCE_SNAPSHOT.json` for all original source paths and exact/sanitized hashes, exclusions, and generated review-only scaffolding. No product/clinical assertions are validated by this import.
