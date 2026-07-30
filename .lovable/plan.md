# PlayDen — Full-Stack Build Plan

## Stack (locked)
- Frontend: React 19 + TanStack Start + Tailwind v4
- Backend: TanStack Start server functions + server routes (Express-equivalent on this platform)
- DB/Auth/Storage: Lovable Cloud (managed Supabase) — provisioned fresh
- Payments: Razorpay (test keys)
- Design: Ported 1:1 from `PLAYDENMAIN_SECOND.html` (colors, fonts, animations, cards, modals)

## Design system port (from HTML → Tailwind v4 tokens)
Ported as CSS vars in `src/styles.css` `@theme`:
- Colors: `--d0 #04080c`, `--d1 #080e14`, `--d2 #0d1520`, `--card #0f1924`, `--g #00e87a`, `--g2 #00b85e`, `--gold #f5c518`, `--red #ff3d5e`, `--blue #3b9eff`, `--purple #9b72f6`, plus text/muted/border tokens
- Fonts (via Google Fonts `<link>` in `__root.tsx` head): Clash Display, Cabinet Grotesk, Bebas Neue, JetBrains Mono
- Keyframes ported: pulse, fadeUp, floatY, orb1/orb2, ripple, cardIn, glowBorder, badgePop, spin
- Logo: uploaded PNG saved to `src/assets/playden-logo.png`, used in nav + footer

## Database schema (migration, with GRANTs + RLS)
- `profiles` (id→auth.users, name, phone, avatar_url) — auto-created via trigger
- `user_roles` (user_id, role enum: customer|owner|admin) + `has_role()` SECURITY DEFINER
- `venues` (id, owner_id, name, sport, city, address, description, price_per_hour, rating, images[], tags[], status: pending|approved|rejected)
- `slots` (id, venue_id, date, start_time, end_time, is_booked, booking_id)
- `bookings` (id, user_id, venue_id, slot_id, date, start_time, end_time, duration, total_amount, advance_paid, balance_amount, payment_status, booking_status)
- `payments` (id, booking_id, amount, method, status, razorpay_order_id, razorpay_payment_id, razorpay_signature)
- `reviews` (id, user_id, venue_id, rating, comment)
- RLS: customers see own bookings/reviews; owners see own venues + their venues' bookings; admins see all via `has_role`
- Seed 10 approved venues across cricket/football/badminton/tennis/basketball in 4 cities with slot generator for next 14 days

## Routes
Public:
- `/` — Home (hero with stats, activity chips, featured venues, testimonials, footer)
- `/browse` — Grid with sport/city/price filters + search
- `/venues/$id` — Detail page (gallery, info, reviews, booking widget)
- `/about`, `/contact`, `/privacy`, `/terms`
- `/auth` — Login/Register modal-style page with role picker (customer/owner)

Auth-gated (`_authenticated/`):
- `/dashboard` — role-router: sends customer/owner/admin to their view
- `/dashboard/customer` — my bookings, payment history, reviews, profile
- `/dashboard/owner` — my venues, slots manager, incoming bookings, revenue chart
- `/dashboard/admin` — pending venue approvals, all users, platform stats
- `/profile` — edit name/phone/password/avatar
- `/bookings/$id` — booking detail + pay balance

API routes:
- `/api/public/razorpay/webhook` — Razorpay payment webhook (HMAC verified)

## Server functions (auth-scoped)
- `listVenues` (public), `getVenue` (public), `listSlots` (public)
- `createBooking`, `myBookings`, `cancelBooking`
- `createRazorpayOrder`, `verifyRazorpayPayment`
- `submitReview`, `listReviews`
- Owner: `createVenue`, `updateVenue`, `generateSlots`, `ownerBookings`, `ownerRevenue`
- Admin: `pendingVenues`, `approveVenue`, `rejectVenue`, `listUsers`, `platformStats`

## Auth
Lovable Cloud email/password + Google sign-in. Role chosen at signup → written to `user_roles`. Owner accounts create venues in `pending` state until admin approves. First admin promoted via SQL in seed migration.

## Payments (Razorpay)
- User picks slot → `createRazorpayOrder` returns order_id + advance amount (20% of total)
- Client opens Razorpay Checkout with test key
- On success → `verifyRazorpayPayment` verifies signature, marks booking paid, marks slot booked
- Webhook route handles async confirmations
- Need secrets: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (will prompt after DB is up)

## Explicitly NOT built
Teams, chat, tournaments, streaming, stats/leaderboards, referees, social feed, fantasy, AI, sponsorship, blog, ticker, hamburger mobile menu (replaced with proper responsive nav).

## Build order (single continuous build)
1. Enable Lovable Cloud
2. Design tokens + fonts + logo asset + `__root.tsx` shell (nav + footer)
3. DB migration (schema + RLS + GRANTs + seed)
4. Auth pages + role gating
5. Home + Browse + Venue detail (real data)
6. Booking flow + Razorpay integration
7. Customer / Owner / Admin dashboards
8. Profile, About, Contact, Privacy, Terms
9. Reviews
10. Responsive polish + SEO head tags per route

## Realistic expectations
This is ~40–60 files. First pass will hit the major flows end-to-end but some polish (empty states, edge cases, error toasts on every action) will need follow-up iterations. I'll ship it in one go per your ask, then we iterate on anything rough.

After you approve, I'll enable Lovable Cloud and start executing. I'll ask for Razorpay keys after the DB and booking UI are in place so you can paste them into the secure form.