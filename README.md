# Sokoni

A Vinted-style secondhand marketplace for Nigeria.

- Buyers and sellers in one Flutter app
- Admin dashboard (next milestone)
- Payments through Flutterwave, with money held by Sokoni until delivery is confirmed
- Delivery through Shipbubble, with several courier options at checkout

## Layout

```
apps/mobile/          Flutter app (buyer + seller)
packages/domain/      Money, pricing, order state machine, double-entry ledger (no framework deps)
services/api/         Backend (Prisma schema now, NestJS API next)
```

## Money rules

- Amounts are integer kobo everywhere. Never floats.
- Money held for a seller is released only when the order reaches `COMPLETED`.
- A refund is allowed only before completion. The ledger rejects it after.
- A payout that would overdraw the seller's available balance is rejected.
- Every ledger journal is balanced (debits equal credits) and is posted at most once, keyed by a unique string.

## Commands

```bash
npm install                                  # install all workspaces
npm run test --workspace @sokoni/domain      # domain tests (order state, pricing, ledger)
npm run typecheck --workspace @sokoni/domain
npm run db:validate --workspace @sokoni/api  # needs DATABASE_URL set
```

## Status

- [x] Monorepo and domain core with tests
- [x] Database schema (Prisma)
- [ ] API service (NestJS): auth, listings, checkout, webhooks
- [ ] Flutter app screens
- [ ] Admin dashboard
- [ ] Shipbubble adapter (needs sandbox key)
- [ ] Flutterwave adapter (needs sandbox keys)
