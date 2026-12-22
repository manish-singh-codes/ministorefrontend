import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/store';
import { money } from '../../lib/format';
import { Query, Empty } from '../../components/ui';
import { useCart } from './useCart';

export function Summary({ cart, children }) {
  return (
    <aside className="panel">
      <h2>Summary</h2>
      <p className="row between"><span>Subtotal</span><span>{money(cart.subtotal)}</span></p>
      <p className="row between"><span>Shipping</span><span>{money(cart.shipping)}</span></p>
      <p className="row between"><strong>Total</strong><strong>{money(cart.total)}</strong></p>
      {children}
    </aside>
  );
}

export default function CartPage() {
  const { query, setQuantity, updating } = useCart();
  const user = useAuth((s) => s.user);
  if (user?.role === 'admin') return <Empty title="Admin accounts don’t have a cart" to="/admin" action="Open dashboard" />;

  return (
    <>
      <h1>Your cart</h1>
      <Query query={query}>
        {(cart) => {
          if (!cart.items.length) return <Empty title="Your cart is empty" to="/products" action="Browse products" />;
          const blocked = cart.items.some((i) => !i.available);
          return (
            <div className="split summary">
              <ul style={{ padding: 0, margin: 0, listStyle: 'none' }}>
                {cart.items.map((item) => (
                  <li className="line" key={item.product}>
                    <img src={item.image} alt={item.name} width="72" height="72" loading="lazy" />
                    <div>
                      <Link to={`/products/${item.slug}`}>{item.name}</Link>
                      <div>{money(item.price)}</div>
                      <div className="row">
                        <button className="ghost" aria-label={`Decrease ${item.name}`} disabled={item.quantity <= 1}
                          onClick={() => setQuantity(item.product, item.quantity - 1)}>−</button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button className="ghost" aria-label={`Increase ${item.name}`} disabled={item.quantity >= item.stock}
                          onClick={() => setQuantity(item.product, item.quantity + 1)}>+</button>
                        <button className="ghost" onClick={() => setQuantity(item.product, 0)}>Remove</button>
                      </div>
                      {!item.available && (
                        <span className="error">
                          {item.stock ? `Only ${item.stock} left. ` : 'Out of stock. Remove this item. '}
                          {item.stock > 0 && <button onClick={() => setQuantity(item.product, item.stock)}>Set to {item.stock}</button>}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <Summary cart={cart}>
                {blocked || updating ? (
                  <button disabled>Checkout</button>
                ) : (
                  <Link className="btn" to="/checkout">Checkout</Link>
                )}
              </Summary>
            </div>
          );
        }}
      </Query>
    </>
  );
}
