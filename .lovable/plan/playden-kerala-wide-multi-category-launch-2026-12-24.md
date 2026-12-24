# PlayDen: Kerala-wide multi-category launch

## Goal

Expand PlayDen so players can discover and book real approved venues in all 14 Kerala districts from launch, across sports turfs, Game Zones, and gyms. Keep the existing PlayDen visual identity, player login, separate invitation-code owner login, and hidden admin area.

## Confirmed product decisions

- All 14 districts are selectable from launch. Show only real, approved venues; districts or categories without listings show a clear “not available yet” state.
- Launch turf, Game Zone, and gym experiences together.
- Game Zones show named games or resources such as pool tables, their booking availability, session time limits, and owner-set prices. Assigned owners manage these settings and see private revenue; players see availability and booking details only.
- Gyms offer daily access and one-month memberships. Memberships are paid for one period and renewed manually; no automatic monthly charges.
- Keep the existing turf 24-hour schedule and 20% advance. Game Zone sessions, gym day passes, and one-month memberships charge the full displayed price online.
- Keep venue-owner access separate and invitation-only, with each owner limited to their assigned venue. Do not add public owner registration.
- Players need venue ratings, written reviews, and review-photo uploads. Keep the existing review eligibility behavior; do not add a verified-booking-only rule without a separate decision.

## Current state verified

- The browse page and its fallback map center are Kasaragod-specific. Filters and page copy use a hardcoded Kasaragod locality list; the venue query can filter by city but not district or category.
- The live database has 27 approved venues, all in Kasaragod localities. It has city and sport fields, but no district or business-category field. 23 approved venues have coordinates; 4 do not.
- The admin venue form defaults to Kasaragod, and both admin and owner editing currently manage city rather than district. New venues are added through the private admin area.
- Current public venue details support turf hourly slots, day/night prices, and 20% advance booking. There are no Game Zone resource or gym membership records yet.
- Reviews currently store a star rating and comment; review-photo upload is not present. Existing owner and admin dashboards already report turf collections, so the expansion should extend their reporting rather than replace it.
- The current Razorpay code can confirm a booking through a mock path when payment setup or order creation fails. No Razorpay project connection is currently linked, so real payment work must wait for that connection and must not treat a failed or missing payment as paid.

## Implementation plan

### 1. Add statewide venue information and category-specific records

- Add district and business category to venue records while retaining city as the locality. Backfill existing venues as Kasaragod turfs, then update all venue creation and editing paths to require the correct district and category.
- Add secure Game Zone resource and timed-booking records for tables or stations. Store owner-set price, allowed session duration, date/time, player, booking status, and payment status.
- Add gym plan records for daily access and monthly membership, plus player membership records with start/end dates and payment status. A monthly renewal is a new one-time purchase, not a recurring charge.
- Add review-photo support to the existing review flow and store photo references separately from venue gallery photos. Use protected storage and signed links so photos follow the review and approved-venue access rules.
- Keep the existing turf tables and booking records working. Apply additive migrations with grants, RLS policies, foreign-key indexes, and category-specific access boundaries.

### 2. Extend private admin and owner management

- Let admins add, edit, approve, and locate venues across Kerala by district, locality, category, and real coordinates. Keep approval and invitation-code creation under admin control; never seed invented venues or prices.
- Keep the current venue invitation login. Extend its server-checked, single-venue scope to the new Game Zone and gym controls.
- In the owner area, preserve turf schedule/pricing and add Game Zone resource availability, duration and price controls, plus gym daily/monthly plan and membership-status management.
- Extend private owner/admin collection reports to include paid Game Zone sessions, day passes, and monthly memberships. Do not expose revenue, other players’ identities, or owner controls to players.

### 3. Make discovery statewide and category-aware

- Add district, locality, category, and sport filters. Keep filters in the page URL and apply them in the database with pagination as inventory grows.
- Replace the fixed Kasaragod map fallback with statewide/district-aware map bounds and real venue coordinates. Keep venues without coordinates visible in lists, but do not place fabricated pins; let admins or owners add verified coordinates.
- Add clear empty states for districts or categories with no approved listings. Keep the homepage, browse cards, and venue details on PlayDen’s existing dark palette and responsive design.

### 4. Add category-specific player flows and live availability

- Turfs keep the current 24-hour, day/night priced booking experience.
- Game Zones show each named table or station as available or booked, allow a player to select a time and duration, and calculate the full owner-set price before checkout.
- Gyms show facility details, daily-pass price, and one-month membership price. A player buys a period, sees its start/end dates in their account, and chooses whether to renew.
- Update player booking/history screens for all three categories while keeping owner dashboards private.
- Refresh availability as bookings or owner changes happen, using narrowly scoped real-time updates and the existing access rules.

### 5. Make payment state trustworthy

- Keep 20% advance payments for turfs; charge the full owner-set amount for Game Zone sessions and gym passes/memberships.
- Before changing payment code, link the Razorpay project connection. Replace the current mock-success fallback with verified payment status; if Razorpay is unavailable, leave the purchase unpaid and explain that payment is not set up.
- Verify charges server-side and handle repeat callbacks safely. Only confirmed paid records grant a booking or gym access period. Manual monthly renewal never creates an automatic future charge.

### 6. Verify security and user-visible behavior

- Test district/category filters and honest empty states, existing turf bookings and pricing, Game Zone time/price totals, full-price gym purchases, manual membership expiry/renewal, and review-photo access.
- Test that an owner cannot read or change another venue, players cannot see revenue or other players’ booking details, and only approved venue details/availability are public.
- Exercise live availability updates, payment failure handling, and key screens on mobile and desktop before launch.

## Technical details

- Keep `venues.city` as the locality; add `district` and a category value such as `turf`, `game_zone`, or `gym`. Existing rows backfill to `Kasaragod` and `turf`; switch code to write the new values before making required fields non-null.
- Use separate tables for Game Zone resources/bookings and gym plans/memberships, because they have different time, payment, and access rules from turf slots. Keep owner operations behind server-side invitation validation and admin operations behind the existing admin guard.
- Scope public reads to approved venues and safe availability fields. Scope player records to their own bookings/memberships; scope management and revenue to the assigned venue owner or admin. Apply RLS and indexes to every new table.
- Use real approved inventory only. The 4 existing venues without coordinates remain listable until their locations are verified and entered.
- Razorpay is currently not linked to the project. Its connection is a prerequisite for implementing or testing online charges; this plan does not assume live payment readiness.

## Not included unless requested later

- Public owner registration, fabricated statewide venue listings, automatic gym renewals, cash-based walk-in timer billing, or a new review-verification/moderation rule.