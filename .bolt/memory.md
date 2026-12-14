# Project memory

## Product intent & audience

- Checkout platform (e-commerce checkout tool) in Brazilian Portuguese, owned by user "Lucas"; seller-oriented.
- Core features: product catalog (name, price, description, image, enable/disable), cart with quantities, order summary, up to 10 fees per checkout (percentage or fixed, toggleable/removable), orders persisted with fees snapshot at purchase time.
- **Biolink pages**: admin groups multiple checkouts into a public page (`/b/{slug}`) with cards (thumbnail left of name, price) linking to each checkout. Optional background image (upload ≤5 MB or URL) with darkening overlay slider.
- **Product image**: upload per product (≤2 MB, JPG/PNG/WebP, public Supabase bucket); thumbnail in Biolink cards and order summary.
- **Pix payment via Nexus gateway (NexusPag)**: `POST /api/pix/create` (`x-api-key` header) returns copia-e-cola + base64 QR Code with copy button; webhook confirms; client polls and updates to "Pagamento confirmado". After confirmation, sequential fees recap (Taxa 1/10, 2/10, …).
- NexusPag auth is **token-only**: single field "Token da API (x-api-key)", must start with `nxp_live_`. Pix generation only works after a valid token is saved; without it, orders still record normally.
- Admin panel at dedicated `/admin` route (not reachable from public pages), mandatory login gate; tabs: Produtos, Taxas, Biolinks, Aparência, Integrações.

## Brand personality & voice

- Conversational Brazilian Portuguese; user addressed by first name ("Lucas").
- Practical, seller-oriented tone; money math and correctness matter.

## Visual design & UX direction

- Vite + React SPA, Tailwind CSS, lucide-react icons only, `@/` path alias per `.bolt/prompt`.
- Public pages (checkout, Biolink) contain no admin entry point; Biolink items go straight to conversion-focused checkout screen (QR Code Pix, prominent copy button).
- Cart summary: subtotal, itemized fees, total (also in "Finalizar pedido" button); fees show type (% or fixed R$) and active state.
- Product thumbnails: compact square-ish (80–96px), rounded, left of product name.
- **Aparência tab**: color pickers for primary button, card, checkout background; applied to public pages with guaranteed text contrast. Biolink background + overlay keeps text readable.

## Decisions, constraints & rationale

- All money stored/computed as integer cents.
- Fee cap of 10 per checkout is explicit product rule; fees shown sequentially after confirmation.
- Orders snapshot fees at checkout; store Pix columns (status/code).
- Nexus credentials stored server-side via Edge Functions; never exposed to clients, masked in admin UI. Never share keys via message/image; users paste keys directly into the admin form. No demo/temporary key values anywhere.
- Nexus API per official docs (nexuspag.com/docs): `POST /api/pix/create` with `x-api-key`; webhook confirmation, client polls.
- Image uploads: public Supabase storage bucket (products ≤2 MB, biolink backgrounds ≤5 MB).
- Supabase via hosted env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`); no `.env`; do not re-provision/reconnect — DB already integrated.
- Security hardening done: `/admin` login gate (first access offers account creation); RLS blocks anonymous writes — only authenticated users modify. Token-only refactor shipped; typecheck/build passed.
- **Multi-usuário (em andamento, não concluído)**: planned full per-user isolation — invite-code signup (field "Código de Convite"), data bound to each user's `user_id`, and public pages using each owner's own configuration (appearance + own Pix key) instead of global settings. None of these three shipped yet; prior round ran out of tokens. Existing features (fees, Aparência, Taxas 1/10, Biolinks, Pix via Nexus) still work on the global config.

## Open questions & assumptions

- Assumed fees apply to cart subtotal; unconfirmed whether some should be per-item.
- Currency assumed BRL (R$).
- Anyone knowing `/admin` URL can currently create an account; invite-code signup is the planned fix (not yet implemented).
- Nexus webhook URL configured at gateway side; assumed verified.
- Whether old multi-field credential data was migrated/cleaned during token-only refactor is unconfirmed.
- Biolink slug uniqueness/collision handling not confirmed.
- Whether appearance colors are per-checkout vs global — relevant once per-owner isolation lands; not yet recorded.
- Unconfirmed: how invite codes will be issued/stored (who can generate them), and whether existing single-user data gets claimed by the first account.