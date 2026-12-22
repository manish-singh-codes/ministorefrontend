import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { http, message } from '../../api/client';
import { money, date } from '../../lib/format';
import { Query, Empty, Pager, Badge } from '../../components/ui';

export function OrderList() {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page')) || 1;
  const query = useQuery({ queryKey: ['orders', page], queryFn: () => http.get('/orders', { params: { page, limit: 10 } }) });
  return (
    <>
      <h1>Your orders</h1>
      <Query query={query}>
        {(d) => d.items.length ? (
          <>
            {d.items.map((o) => (
              <p className="panel row between" key={o._id}>
                <Link to={`/orders/${o._id}`}>{o.orderNumber}</Link>
                <span>{date(o.createdAt)}</span>
                <Badge status={o.status} />
                <strong>{money(o.total)}</strong>
              </p>
            ))}
            <Pager page={d.page} pages={d.pages} onPage={(p) => setParams({ page: p })} />
          </>
        ) : <Empty title="You haven’t ordered anything yet" to="/products" action="Browse products" />}
      </Query>
    </>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['order', id], queryFn: () => http.get(`/orders/${id}`) });
  const cancel = useMutation({
    mutationFn: () => http.post(`/orders/${id}/cancel`),
    onSuccess: () => {
      toast.success('Order cancelled');
      for (const key of [['order', id], ['orders'], ['product'], ['products']]) queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (error) => toast.error(message(error)),
  });
  return (
    <Query query={query}>
      {(o) => (
        <>
          <h1>Order {o.orderNumber}</h1>
          <p>{date(o.createdAt)} <Badge status={o.status} /></p>
          {o.refundStatus !== 'none' && <p>{o.refundStatus === 'refunded' ? 'Payment refunded.' : 'Refund in progress.'}</p>}
          <div className="split summary">
            <div>
              {o.items.map((i) => (
                <p className="row between" key={i.product}><span>{i.name} × {i.quantity} at {money(i.price)}</span><span>{money(i.price * i.quantity)}</span></p>
              ))}
              <p>Ship to {o.shippingAddress.fullName}, {o.shippingAddress.line1}, {o.shippingAddress.city} {o.shippingAddress.postalCode}</p>
            </div>
            <aside className="panel">
              <p>Subtotal {money(o.subtotal)}</p>
              <p>Shipping {money(o.shipping)}</p>
              <p><strong>Total {money(o.total)}</strong></p>
              <div className="row">
                {o.status === 'pending' && <Link className="btn" to={`/checkout/payment/${id}`}>Pay now</Link>}
                {['pending', 'paid'].includes(o.status) && (
                  <button className="danger" disabled={cancel.isPending}
                    onClick={() => window.confirm('Cancel this order?') && cancel.mutate()}>Cancel order</button>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </Query>
  );
}
