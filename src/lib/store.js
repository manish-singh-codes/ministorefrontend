import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuth = create(() => ({ user: null, token: null, ready: false }));

export const setSession = ({ user, accessToken }) => useAuth.setState({ user, token: accessToken, ready: true });
export const clearSession = () => useAuth.setState({ user: null, token: null, ready: true });

export const useGuestCart = create(
  persist(
    (set) => ({
      items: [],
      // quantity 0 removes the line
      setItem: (product, quantity) =>
        set(({ items }) => {
          const rest = items.filter((i) => i.product !== product);
          if (quantity < 1) return { items: rest };
          const next = { product, quantity };
          return { items: items.some((i) => i.product === product) ? items.map((i) => (i.product === product ? next : i)) : [...items, next] };
        }),
      clear: () => set({ items: [] }),
    }),
    { name: 'guest-cart' }
  )
);
