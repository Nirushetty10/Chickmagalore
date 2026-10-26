# Architecture decisions (Phase 1)

1. **Rendering: Next.js (App Router) for `web/`.** Public pages need server-rendered metadata for SEO; client-only Vite would need custom prerendering. Keeps React, MUI, TypeScript. Trade-off: MUI needs the Emotion SSR cache adapter (included).
2. **Separate Express API** under `/api/v1` (modular monolith). Next.js handles rendering only; business logic stays in `server/`.
3. **Auth (Phase 5 build):** HTTP-only cookie sessions with rotating refresh tokens (hashed in DB), Argon2id, CSRF protection. Token tables exist in the schema already.
4. **IDs:** UUIDs. **Money:** `Decimal`, currency stored explicitly (INR default) when pricing models arrive.
5. **Spelling variants:** one `Destination` record plus `DestinationAlias` rows.
6. **No fabricated data:** seed contains the destination and categories only; attractions need sourced facts via admin tooling.

## Phase 2 (partial) – implemented
- Models: `EditorialAuthor`, `TravelGuide`, `SlugRedirect`; `Attraction.area`.
- Public API: `GET /places`, `/places/:slug`, `/places/slugs`, `/guides`, `/guides/:slug`, `/guides/slugs` (published-only; renamed slugs 301).
- Web: `/places`, `/places/[slug]`, `/guides`, `/guides/[slug]` (server-rendered, canonical URLs, JSON-LD built only from stored fields), `sitemap.xml`, `robots.txt`.

## Authentication (implemented, mocked-DB tested only)
- Endpoints: `POST /auth/register|login|refresh|logout`, `GET /auth/me`. Argon2id passwords; 15-minute JWT access cookie + opaque 30-day refresh cookie (path `/api/v1/auth`, hashed in DB, rotated each use; reuse revokes the whole family).
- CSRF: SameSite=Lax + `Origin` allowlist on unsafe methods. Requires frontend and API on the same site in production.
- Login/register/refresh are rate limited per IP (in-memory store: single instance only; behind a proxy set `trust proxy` and consider a shared store). `requireRole(...)` guards routes; ADMIN cannot be self-assigned.
- Web: `/login`, `/register` (noindex), silent refresh on 401, open-redirect-safe `next` param.
- Not built: email verification, forgot/reset password (both need the notification service), audit logging, account deletion.

## Admin content management (implemented, mocked-DB tested only)
- API (all `ADMIN`-only, enforced server-side): `/admin/destinations`, `/admin/places`, `/admin/guides` (list incl. drafts, get, create, patch), `/admin/authors`, `/admin/audit-logs`.
- Rules: publishing a place needs an overview; a guide needs body text; hero images need alt text; lat/long come as a pair. Rules run on the merged record for updates. Publishing a guide without a date sets it to now.
- Every write runs in one transaction with an `AuditLog` row (actor, action, entity, changed fields, status/slug transitions).
- Renaming a slug records a 301 redirect, repoints earlier redirects, and removes any that would loop.
- Web: `/admin/places`, `/admin/guides` (list, filter, new, edit), `/admin/audit-logs`. Guarded by `RequireRole` (UI convenience; the API is authoritative). Noindex.
- No delete: set status to ARCHIVED instead. NEEDS_CONFIRMATION: add hard delete?
- Not built: image upload, tags/categories, provider/listing/enquiry/review moderation, dashboard metrics, site settings.

## Marketplace (implemented, mocked-DB tested only)
- Models: `Business` (one per provider account), `Listing`, `ListingModerationEvent`; `priceFrom` is `Decimal(10,2)` with an explicit `PriceBasis` and currency (INR).
- Lifecycle: DRAFT → (submit) PENDING_REVIEW → APPROVED | REJECTED | NEEDS_CHANGES; APPROVED ⇄ SUSPENDED (admin). Rules live in `listing.transitions.ts`; each change records a `ListingModerationEvent` (and an `AuditLog` row for admin actions). Submit requires short + full description, area, and a phone or WhatsApp number.
- Public visibility = `status = APPROVED` AND `pausedAt IS NULL`, defined once in `public.service.ts`. Providers can pause/resume without re-review. Editing an APPROVED listing returns it to review (NEEDS_CONFIRMATION).
- "Verified" (`verifiedAt`) is a separate admin action; approval never sets it.
- Provider authorization: all listing lookups go through `{ id, business.ownerId = caller }`; foreign ids return 404.
- Slugs are generated (`name`, `name-2`, …) using the DB unique constraint, and never change after creation.
- API: `GET /categories`, `GET /listings` (filters: category, area, q, verified, sort), `GET /listings/:slug`, `/provider/business`, `/provider/listings[/:id][/submit|archive|pause|resume]`, `/admin/listings[/:id][/moderation|/verification]`.
- Web: `/stays`, `/transport`, `/activities` (URL-driven search), `/listings/[slug]` (indicative price label, WhatsApp click-to-chat, call link, no claim that anything was sent/booked), `/provider/*` (noindex), `/admin/listings` moderation queue.
- Not built: enquiry forms and quotes, listing images and amenities, provider analytics, team members, reviews/reports, trip-planner links, full-text/trigram search (currently case-insensitive `contains`), area/budget/amenity filters beyond the ones above.

## Enquiries, notifications, analytics (implemented, mocked-DB tested only)
- Model: `Enquiry` (request) → `Quote` (offer) → `ACCEPTED` (traveler's decision) → `COMPLETED` (provider) are separate states; none implies a booking. Every move goes through `enquiry.transitions.ts` (who may move from which state) and writes `EnquiryStatusHistory`.
- Anonymous travelers get a private token once (only its SHA-256 hash is stored). It is sent in the `X-Enquiry-Token` header, never in API URLs; the status page is noindex with `no-referrer`. Signed-in travelers can also open their own enquiries. Wrong token / wrong user / malformed reference are all 404.
- Spam controls: server-side validation, consent required, hidden honeypot field (silently accepted, nothing stored), 5 submissions/hour per client, duplicate detection (same listing + contact + message within 10 minutes returns the existing reference).
- Providers only reach enquiries on their own listings (404 otherwise). Provider emails and notifications never contain traveler contact details; those are only in the provider dashboard.
- Notifications: in-app rows (`GET /notifications`, `POST /notifications/read-all`) plus an `EmailSender` interface. **No email provider is configured**: the default sender logs "Email NOT sent" and returns `not_configured`; the traveler-facing UI never claims an email was sent. Add an adapter (`setEmailSender`) to turn email on.
- Analytics: anonymous `ListingEvent` counts (views, WhatsApp clicks, call clicks; no IPs). `GET /provider/analytics` returns real aggregates. A WhatsApp click is not a sent message.
- Web: enquiry form on listing pages, `/enquiries/[reference]`, `/my-enquiries`, `/provider/enquiries[/id]`, `/provider/analytics`.
- Not built: admin enquiry oversight and ASSIGNED routing UI (state exists, no endpoint), notification bell/UI, email adapter, SMS/WhatsApp Business API, multi-service trip requests.

## Trip planner, trips, favorites (implemented, mocked-DB tested only)
- Engine: `trip-planner/planner.ts` is a pure, deterministic function (no DB, network or randomness). Places are scored by interest-tag overlap, split across days (pace: 2/3/4 places a day, 8-hour cap using only *stored* durations), seeded with the best place and extended by nearest neighbour (straight-line km, labelled as such). Stays/transport/activities are suggested from approved listings (same area first, then verified). It never invents data: no travel times, traffic, availability, durations or prices.
- Estimate: built only from stored provider "from" prices (nightly stay × nights × units, per-day/per-trip transport, per-person/per-trip activities). Meals, entry fees/permits, fuel/tolls and any unpriced item are listed as **not included**; the budget comparison says it covers priced items only. Assumptions and warnings are returned with every plan and shown in the UI.
- Data inputs added to `Attraction`: `visitMinutes`, `tags` (controlled vocabulary), `accessNote`, `excludeFromPlanner` (known restriction; never scheduled). **No attractions are seeded**; until an admin adds sourced places the planner reports that nothing is published.
- API: `POST /trip-planner/generate` (public, rate limited, stores nothing); `/trips` CRUD, duplicate, `/trips/:id/itinerary-stops` add/move/remove, `/trips/:id/share` (expiring, revocable, hashed token), `GET /shared-trips/:token` (read-only; no owner, budget or enquiry data); `/favorites`.
- Security: every trip/stop lookup includes the owner (404 for others). Saved items are re-verified as public and of the right kind on every write; saved stops whose target later becomes non-public are flagged `available:false`. Caps: 14 days, 12 items/day, 50 trips/user.
- Multi-service coordination: an enquiry can carry a `tripId` (owner-checked); each service keeps its own enquiry/quote/status. The trip page lists them and sums the latest live quotes, labelled as offers, not bookings. There is no combined "booking".
- Web: `/plan-your-trip` (anonymous; plan survives the sign-in redirect), `/my-trips`, `/my-trips/[id]` (reorder, move between days, add/remove, rename, duplicate, share/revoke, linked enquiries), `/shared/[token]` (noindex, no-referrer), `/my-favorites`, Save buttons on place and listing pages.
- Not built: routing/travel-time provider, trip date editing UI, attraction images/galleries, "nearby" links on place pages, planner use of opening hours, editing preferences and regenerating a saved trip, AI-assisted suggestions.

## Visual design system (implemented)
Built from the supplied mockups: cream background, deep-green primary, mint accent, serif headings, rounded cards, a hills-and-mist hero.
- Shared pieces: `Header`/`Footer`, `PageHero`, `IndexLayout` + `GetSearchBar` (plain GET forms: URL-driven, bookmarkable, no JS needed), `MediaCard` (used by places, stays, transport, experiences, guides, favorites), `PromoCard`/`WhyCard`, `AccountLayout` (banner + sidebar), `AuthShell` (split sign-in/up layout).
- Pages restyled: home, places (+ interest-tag filter, keyword search), place detail (nearby places, same-area providers, Maps link), stays/transport/experiences, listing detail (sticky price/enquiry card), guides, `/explore` (cross-section search), planner (day tabs, summary panel, home-search hand-off), sign-in/up, profile, saved trips, favorites, enquiries. Admin/provider screens inherit the theme.
- Photography: no photos are bundled. Cards show a gradient placeholder until a place/listing has an `imageUrl` (+ alt text, enforced). The hero is illustrated hills unless `NEXT_PUBLIC_HERO_IMAGE_URL` is set. Only use images you have the rights to use.
- Deliberately NOT built, because the platform has no data or feature behind them: star ratings and review counts, "AI-powered" labels (the planner is rule-based), map embeds/route maps (no map provider configured), Google/Apple/Facebook sign-in, phone-number login, "remember me", forgot-password/verify-email screens (no email provider yet), profile photo/DOB/bio, notification preference toggles, delete-account, guide-person profiles, amenities/rooms/host sections, best-time/difficulty/entry-fee facts (not stored or sourced), "response within hours" / "no advance payment" claims (those are the provider's, not ours).
- Content differences from the mockups: "Popular Destinations" is "Places to Visit" (no popularity data); "Must Visit" shows only for admin-featured places; the home hero's right card and "Watch Video" appear only when featured places / `NEXT_PUBLIC_HERO_VIDEO_URL` exist.

## Email, verification and password reset (implemented, mocked-DB tested only)
- `EmailSender` has three honest modes: `none` (default outside development: nothing is sent, and it is logged as such), `console` (development only: the whole message, including links, is printed in the server log and labelled "NOT delivered") and `live` (a real adapter, **not written yet**). `GET /features` reports the mode and the UI shows a warning next to every email-dependent screen when it is not `live`.
- Password reset: `POST /auth/forgot-password` always answers 202 with the same body (no account discovery) and is rate limited; links are random, stored only as hashes, work once, expire in 1 hour, and a newer request invalidates older links. `POST /auth/reset-password` claims the token atomically, stores an Argon2id hash, revokes **all** refresh tokens and clears cookies, then sends a "password changed" notice.
- Email verification: sent at sign-up (best effort, never fails registration), 24-hour one-time link, `POST /auth/verify-email`, `POST /auth/resend-verification` (3/hour). `emailVerifiedAt` is exposed on `/auth/me`; the profile shows "verified" only when the server says so. Verification does not gate any feature yet. NEEDS_CONFIRMATION: require it before a provider can submit a listing once email is live.
- Web: `/forgot-password`, `/reset-password`, `/verify-email` (noindex, no-referrer), "Forgot password?" on sign-in, verification status and resend on the profile; sign-up now lands on `/verify-email`.
- Still to do for production: write a real `EmailSender` adapter (Resend/SES/SMTP) and set up SPF/DKIM for the sending domain.

## Not yet built
homepage content sections, category/area pages, marketplace, planner, enquiries, analytics, uploads, notifications, image galleries.
