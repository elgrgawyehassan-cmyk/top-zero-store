# TOP ZERO online store

Bilingual (Arabic RTL primary / English LTR) e-commerce store for the Egyptian brand TOP ZERO. Static front end (GitHub Pages) + Supabase (Postgres, Auth, Storage, Edge Functions). Free to run. Setup guide in Egyptian Arabic: **SETUP.md**.

## Structure
- `index.html, shop.html, product.html, landing.html (ads), cart.html, checkout.html, account.html, wishlist.html, track.html, contact/about/privacy/terms/shipping/faq.html` storefront. No returns page by design (handled by customer service).
- `admin/` admin panel (own path, login required, not linked from the store).
- `invoice.html` printable A4 invoice and 80mm receipt (opened from an order).
- `js/config.js` the only file you edit: Supabase URL + anon key.
- `supabase/schema.sql` full schema, RLS policies, RPC functions, seed data.
- `supabase/functions/ai-agent` admin AI assistant (Gemini tool calling). `supabase/functions/support-chat` customer chat bot.
- `supabase/checkout-spam.sql` checkout spam protection (honeypot + time-trap + per-phone rate limits) inside `place_order`.
- `docs/ADMIN-GUIDE.md` admin panel user guide (Egyptian Arabic). `docs/INTEGRATIONS.md` external services, status and costs.

## What is implemented
Catalog with main/sub categories, bilingual products, per color+size stock across multiple warehouses (transfers, movement log with before/after/reason/actor, low-stock alerts with a settable threshold), discount badge and struck price, per-variant price override, search/sort, product pages with JSON-LD + landing pages for ads, full visit funnel (views / add-to-cart / buy-now / checkout / purchase / conversion rate) in Reports, cart, checkout (COD) with spam protection (honeypot, time-trap, per-phone rate limits), server-side `place_order` (prices, stock, shipping, coupons validated in the DB; row locks; idempotency key so retries never double-deduct; order numbers from 5100 via a sequence), order status log, cancel/return restock exactly once, manual order entry, returning-customer badge, order delete with stock restore (owner or granted staff), printable A4 invoice + 80mm receipt, customer accounts (orders with status tracker, addresses, favourites, profile), reviews with admin approval, coupons (percentage, fixed, buy X get Y, free shipping; min order, max discount, max uses = first-N offers, per customer, scope, dates, specific customers), shipping per governorate frozen at order time, staff permissions (per-section none/view/edit matrix + role templates, owner guards) enforced by RLS and RPC checks, audit log, cookie consent gating Meta Pixel and visit analytics, admin AI assistant (real tools, confirmations for sensitive actions, on/off switches, owner-only), customer chat bot (real product/order data, human support requests), live chat takeover, optional Telegram new-order alerts, WhatsApp manual send with per-event switches + editable bilingual templates + send log, SEO (titles, canonical, JSON-LD, sitemap, robots).

Deployed and tested end to end on the live project: schema, all three Edge Functions, a real test order, and the AI chat.

## What is NOT included (needs accounts or a paid/approved service)
- **Official WhatsApp Business API sending**: not implemented. The panel opens WhatsApp with a prefilled message (manual send, free) and logs it. Templates, per-event switches and preview work.
- **Meta Conversions API and Product Catalog feed**: not implemented. Browser Pixel only (with event ids, consent-gated).
- **AI features** need a Gemini API key set as a Supabase secret (done on the live project). Without it the assistant falls back to a few local commands and says so; the chat bot saves messages and tells the customer staff will reply.
- Online payment: schema keeps `payment_method` ready, no gateway is wired.
- The logo in `assets/logo.svg` is a placeholder TZ mark: replace it with the real logo.
- `sitemap.xml` lists static pages plus current products; add new product URLs to it by hand when products change.
- City-level shipping rules are not implemented (governorate-level only).

## Costs
GitHub Pages and Supabase free tier: 0. Domain: yearly price from the registrar. Gemini: free tier limits set by Google. WhatsApp official API (if enabled later): per-message pricing from Meta.

## Secrets
Only the Supabase anon key lives in `js/config.js`. Service role, Gemini, Resend and WhatsApp keys go only in Supabase Edge Function secrets. `.env` files are git-ignored.
