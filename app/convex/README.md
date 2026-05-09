# Convex

The app ships with `schema.ts` so the target realtime data model is explicit.

Run this after creating a Convex project:

```bash
npx convex dev
```

Convex will generate `convex/_generated/*`, which enables typed function files such as queries and mutations.

The Next.js app itself uses seeded fallback data until `NEXT_PUBLIC_CONVEX_URL` is configured.
