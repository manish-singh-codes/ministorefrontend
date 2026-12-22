import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { loadStripe } from '@stripe/stripe-js/pure';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import toast from 'react-hot-toast';
import { http, message } from '../../api/client';
import { useAuth } from '../../lib/store';
import { money } from '../../lib/format';
import { Query, Empty, Badge } from '../../components/ui';
import { useCart } from '../cart/useCart';
import { Summary } from '../cart/CartPage';
import { AddressFields, addressSchema, emptyAddress } from './address';

const Steps = ({ current }) => (
  <ol className="row" aria-label="Checkout steps" style={{ paddingLeft: '1.2rem', gap: '2rem' }}>
    {['Address', 'Review', 'Payment'].map((name, i) => (
      <li key={name} aria-current={i === current ? 'step' : undefined} style={{ fontWeight: i === current ? 800 : 400 }}>{name}</li>
    ))}
  </ol>
);

function AddressStep({ initial, onDone }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(z.object({ shippingAddress: addressSchema })),
    defaultValues: { shippingAddress: { ...emptyAddress, ...initial } },
  });
  return (
    <form className="narrow" onSubmit={handleSubmit((v) => onDone(v.shippingAddress))}>
      <AddressFields register={register} errors={errors.shippingAddress} prefix="shippingAddress" />
      <button>Review order</button>
    </form>
  );
}

export function Checkout() {
  const user = useAuth((s) => s.user);
  const [address, setAddress] = useState(null);
  const [editing, setEditing] = useState(true);
  const { query } = useCart();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const place = useMutation({
    mutationFn: () => http.post('/orders', { shippingAddress: address }),
    onSuccess: (order) => {
      navigate(`/checkout/payment/${order._id}`, { replace: true });
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
    onError: (error) => {
      toast.error(message(error));
      query.refetch();
    },
  });

  return (
    <>
      <h1>Checkout</h1>
      <Steps current={editing ? 0 : 1} />
      {editing ? (
        <AddressStep initial={address || user.address} onDone={(a) => { setAddress(a); setEditing(false); }} />
      ) : (
        <Query query={query}>
          {(cart) =>
            !cart.items.length && !place.isSuccess ? (
              <Empty title="Your cart is empty" to="/products" action="Browse products" />
            ) : (
              <div className="split summary">
                <div>
                  <h2>Ship to</h2>
                  <p>{address.fullName}, {address.line1}, {address.city}, {address.state} {address.postalCode}</p>
                  <button className="ghost" onClick={() => setEditing(true)}>Edit address</button>
                  {cart.items.map((i) => (
                    <p className="row between" key={i.product}><span>{i.name} × {i.quantity}</span><span>{money(i.price * i.quantity)}</span></p>
                  ))}
                  {cart.items.some((i) => !i.available) && <p className="error">Some items exceed stock. <Link to="/cart">Fix your cart</Link></p>}
                </div>
                <Summary cart={cart}>
                  <button disabled={place.isPending || place.isSuccess || cart.items.some((i) => !i.available)} onClick={() => place.mutate()}>
                    Place order
                  </button>
                </Summary>
              </div>
            )
          }
        </Query>
      )}
    </>
  );
}

let stripePromise;
const getStripe = () => (stripePromise ??= loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY));

function PayForm({ orderId, amount }) {
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pay(event) {
    event.preventDefault();
    setBusy(true);
    const result = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/orders/${orderId}/result` },
      redirect: 'if_required',
    });
    setBusy(false);
    if (result.error?.type === 'validation_error') setError(result.error.message);
    else navigate(`/orders/${orderId}/result`, { state: { error: result.error?.message } });
  }

  return (
    <form className="narrow" onSubmit={pay}>
      <PaymentElement />
      {error && <p className="error" role="alert">{error}</p>}
      <p><button disabled={!stripe || busy}>{busy ? 'Processing…' : `Pay ${money(amount)}`}</button></p>
    </form>
  );
}

// Step 3, also used to retry payment on a pending order
export function Payment() {
  const { id } = useParams();
  const intent = useQuery({
    queryKey: ['intent', id],
    queryFn: () => http.post(`/orders/${id}/payment`),
    staleTime: Infinity,
    gcTime: 0,
  });
  return (
    <>
      <h1>Payment</h1>
      <Steps current={2} />
      <Query query={intent}>
        {(data) => (
          <Elements stripe={getStripe()} options={{ clientSecret: data.clientSecret }}>
            <PayForm orderId={id} amount={data.amount} />
          </Elements>
        )}
      </Query>
    </>
  );
}

export function Result() {
  const { id } = useParams();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const failure = state?.error || (params.get('redirect_status') === 'failed' && 'The payment was not completed.');
  // The webhook is what marks an order paid, so poll until it arrives
  const query = useQuery({
    queryKey: ['order', id],
    queryFn: () => http.get(`/orders/${id}`),
    refetchInterval: (q) => (!failure && q.state.data?.status === 'pending' ? 2000 : false),
  });

  return (
    <Query query={query}>
      {(order) => {
        const pending = order.status === 'pending';
        const title = pending ? (failure ? 'Payment failed' : 'Confirming your payment')
          : order.status === 'cancelled' ? 'Order cancelled' : 'Order placed';
        return (
          <div className="panel narrow" aria-live="polite">
            <h1>{title}</h1>
            <p>Order <strong>{order.orderNumber}</strong> <Badge status={order.status} /></p>
            {pending && failure && <p className="error">{failure}</p>}
            <div className="row">
              {pending && <Link className="btn" to={`/checkout/payment/${id}`}>Retry payment</Link>}
              <Link className="btn ghost" to={`/orders/${id}`}>View order</Link>
            </div>
          </div>
        );
      }}
    </Query>
  );
}
