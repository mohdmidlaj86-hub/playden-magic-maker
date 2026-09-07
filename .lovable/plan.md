# Hidden Admin Panel for PlayDen

A private admin area at `/admin`, reachable only by typing the address. No admin link, button or menu anywhere on the public site.

## Access rules

- Only accounts marked as administrator can open it. Today exactly one account has that mark, and it stays that way unless you grant it to someone else.
- Signed-out visitor at `/admin`: sent to the sign-in page, then back to the dashboard if they are an admin.
- Signed-in player or turf owner at `/admin`: an "Access Denied" page with a link back home.
- Every admin action is re-checked on the server, so nobody can get in by tampering with the browser.

## What the dashboard does

Overview
- Totals for players, turf owners, venues, bookings, and revenue.
- Recent activity: latest bookings and newly registered users.

Venues (the 27 currently on the site)
- Searchable list with status, sport, prices, rating.
- Edit any venue: name, sport, address, description, tags, amenities, opening hours, map position, approved/pending/rejected status.
- Day Price and Night Price editable per venue.
- Photos: upload straight from your device, reorder, set the cover photo, delete. Stored in the app's own file storage.
- Add a new venue from the panel (so you can add the remaining turfs yourself).

Booking schedule
- Per venue, pick a date and see the full 24-hour grid (6 AM through 5 AM) with day/night shading, matching the public page.
- Block or unblock any hour manually, and see who booked a taken hour.

Bookings
- Full list with filters by venue, date and status; open a booking to see amounts and payment state; cancel with a reason.

People
- All registered players and all turf owners, with contact details, join date and counts.
- Switch a turf owner's access off or on. When off, they are signed out of the owner dashboard and cannot sign back into it until re-enabled.

Look and feel: same dark PlayDen theme, green/gold accents, cards and typography, fully responsive.

## Technical notes

- Route group `src/routes/_authenticated/admin/*` with an admin gate layout that checks `has_role(uid,'admin')` client-side for UX and redirects non-admins to an Access Denied view; nothing linked from `__root` navigation.
- All data access via `createServerFn` with `requireSupabaseAuth` plus an `assertAdmin` guard (extending the existing `src/lib/admin.functions.ts`), so authorization is enforced server-side.
- Database migration:
  - `profiles.is_active boolean not null default true` (owner enable/disable), enforced in owner server functions and the owner dashboard gate.
  - Admin RLS policies where missing: admin read on `profiles`, admin manage on `bookings` and `slots`.
  - `slots.blocked boolean not null default false` for manual hour blocking; booking flow rejects blocked hours.
- New private storage bucket `venue-photos` with admin-only write and public read of image URLs; upload from the admin UI via the browser Supabase client, paths recorded in `venues.images`.
- New files: `src/lib/admin-venues.functions.ts`, `src/lib/admin-users.functions.ts`, `src/lib/admin-bookings.functions.ts`, and admin route files (overview, venues, venue editor, schedule, bookings, users).
- Existing public pages and booking logic are untouched apart from honouring blocked hours and owner deactivation.
