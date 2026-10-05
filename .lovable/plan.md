# Read-only PlayDen backend comparison

## Goal
Explain how PlayDen is currently storing its real data and compare it with the separately managed Supabase project the user named. This is inspection and reporting only; no migration, configuration changes, or deletion.

## Current findings already confirmed
- PlayDen currently points to the Lovable-managed Supabase project `bwtzfzcejboucowrnbnk`, not the target project `hotlvvieliehzcexajgf`.
- The app uses Supabase Auth for email/password registration and login. Auth sessions are handled by the Supabase client; preview session storage can use browser localStorage as a session mechanism, not an application-data store.
- Current database tables include `profiles`, `user_roles`, `venues`, `venue_invites`, `slots`, `bookings`, `payments`, and `reviews`. All are in the connected database with RLS enabled.
- Current live row counts: 9 Auth users, 9 profiles, 27 venues, 1,377 slots, 17 bookings, 9 payment records, 2 reviews, 10 role rows, and 27 venue invitation rows.
- Domain reads/writes use Supabase. Browser persistence is limited to auth session handling and a cached venue invitation code. The Razorpay fallback can simulate payment confirmation, but still writes booking/payment/slot records to the current database; it is not a real payment.
- The app environment and `supabase/config.toml` reference the current Lovable-managed project. No frontend service-role key was found in the inspected client configuration.

## Inspection steps
1. Map the current project’s Supabase Auth, environment configuration, database tables, triggers, RLS policies, storage, and data-writing paths into a clear inventory.
2. Inspect the target project’s existing tables, Auth configuration, policies, functions, storage, and row counts through an authorized read-only connection.
3. If the target project is not accessible through the available connection, state exactly which target facts remain unverified and what access is needed; do not infer its state from the URL.
4. Explain what currently lives in the current project versus browser session storage, what would need a future migration, and risks such as user sign-in/session changes, linked IDs, uploaded photos, and payment history.

## Safety boundaries
- Do not create or alter schemas, policies, functions, Auth settings, storage, environment variables, or application code.
- Do not copy, move, seed, or delete any data.
- Only after the inspection report, wait for a separate explicit approval before planning or performing a migration.

## Technical notes
- Current app Supabase URL is `https://bwtzfzcejboucowrnbnk.supabase.co`; its project is confirmed as Lovable-managed.
- The requested target URL is `https://hotlvvieliehzcexajgf.supabase.co`. The available project-inspection tools are currently bound to the current project; target-project schema and data cannot be claimed without an authorized target connection.
