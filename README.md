# Mini Store client

React 18, Vite, React Router, TanStack Query, Zustand, React Hook Form with Zod, Stripe Payment Element.

## Run
1. Start the API on port 5000.
2. `cp .env.example .env` and add your Stripe **publishable** test key (same Stripe account as the API).
3. `npm install`, then `npm run dev` and open http://localhost:5173.

Test card: `4242 4242 4242 4242`, any future date and any CVC.

## Decisions
- **State:** server data lives in TanStack Query. Zustand holds only the auth user, access token (memory only) and guest cart.
- **Refresh:** a single in-flight request, locked across tabs, because the API rejects a reused refresh token.
- **Memoization:** no `React.memo` or `useCallback` yet. Nothing has been profiled that shows a benefit.
- **Code splitting:** routes are lazy, so Stripe and Recharts load only where used.

## Deploying
The dev proxy makes the API same-origin. In production, rewrite `/api` to the API on the same domain, or set
`VITE_API_URL` and the API's `CORS_ORIGINS` and `COOKIE_SAMESITE`. Serve `index.html` for unknown paths.

## To measure before submitting
- Gzipped size of the main chunk (printed by `npm run build`): target under 250 KB.
- Lighthouse performance score of `/products` on `npm run preview`: not yet measured.
- Layout at 360, 768 and 1280 px.
