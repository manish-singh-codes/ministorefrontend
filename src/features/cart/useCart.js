import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { http, message } from '../../api/client';
import { useAuth, useGuestCart } from '../../lib/store';

// One interface for both carts: server cart for customers, local cart for guests
export function useCart() {
  const { user, ready } = useAuth();
  const guest = useGuestCart();
  const queryClient = useQueryClient();
  const isCustomer = user?.role === 'customer';
  const key = isCustomer ? ['cart', user._id] : ['cart', 'guest', guest.items];

  const query = useQuery({
    queryKey: key,
    queryFn: () => (isCustomer ? http.get('/cart') : http.post('/cart/quote', { items: guest.items })),
    enabled: ready && user?.role !== 'admin',
    placeholderData: isCustomer ? undefined : keepPreviousData,
  });

  const update = useMutation({
    mutationKey: ['cart-update'],
    // Runs updates one after another so rapid clicks cannot conflict
    scope: { id: 'cart' },
    mutationFn: ({ product, quantity }) =>
      quantity < 1 ? http.delete(`/cart/items/${product}`) : http.patch(`/cart/items/${product}`, { quantity }),
    onMutate: async ({ product, quantity }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (cart) => {
        if (!cart) return cart;
        const items = cart.items
          .map((i) => (i.product === product ? { ...i, quantity } : i))
          .filter((i) => i.quantity > 0);
        const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
        return { ...cart, items, subtotal, total: subtotal + cart.shipping };
      });
      return { previous };
    },
    onError: (error, _vars, context) => {
      queryClient.setQueryData(key, context.previous);
      toast.error(message(error));
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: ['cart-update'] }) === 1) queryClient.invalidateQueries({ queryKey: key });
    },
  });

  const add = useMutation({
    mutationFn: async (product) => {
      if (isCustomer) return http.post('/cart/items', { product: product._id, quantity: 1 });
      const current = guest.items.find((i) => i.product === product._id)?.quantity || 0;
      if (current >= product.stock) throw new Error('stock');
      guest.setItem(product._id, current + 1);
    },
    onSuccess: () => {
      toast.success('Added to cart');
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
    onError: (error) => toast.error(error.message === 'stock' ? 'No more in stock' : message(error)),
  });

  const setQuantity = (product, quantity) =>
    isCustomer ? update.mutate({ product, quantity }) : guest.setItem(product, quantity);

  return { ...query, query, add, setQuantity, updating: update.isPending };
}
