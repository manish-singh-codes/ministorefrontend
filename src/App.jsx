import { Component, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Outlet, NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuth, clearSession } from './lib/store';
import { http, message } from './api/client';
import { Skeleton, Empty } from './components/ui';
import { useCart } from './features/cart/useCart';

const named = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const products = () => import('./features/products/ProductPages');
const auth = () => import('./features/auth/AuthPages');
const checkout = () => import('./features/checkout/CheckoutPages');
const orders = () => import('./features/orders/OrderPages');
const admin = () => import('./features/admin/AdminPages');

const Home = named(products, 'Home');
const ProductList = named(products, 'ProductList');
const ProductDetail = named(products, 'ProductDetail');
const CartPage = lazy(() => import('./features/cart/CartPage'));
const Login = named(auth, 'Login');
const Register = named(auth, 'Register');
const Profile = named(auth, 'Profile');
const Checkout = named(checkout, 'Checkout');
const Payment = named(checkout, 'Payment');
const Result = named(checkout, 'Result');
const OrderList = named(orders, 'OrderList');
const OrderDetail = named(orders, 'OrderDetail');
const Dashboard = lazy(() => import('./features/admin/Dashboard'));
const AdminProducts = named(admin, 'AdminProducts');
const AdminOrders = named(admin, 'AdminOrders');
const AdminUsers = named(admin, 'AdminUsers');

// UI guard only. The API enforces the real permissions.
function Guard({ role }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Skeleton />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return <Outlet />;
}

class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="panel"><h2>This page didn’t load</h2><button onClick={() => location.reload()}>Reload</button></div>;
  }
}

function Header() {
  const user = useAuth((s) => s.user);
  const { data } = useCart();
  const count = data?.items.reduce((n, i) => n + i.quantity, 0) || 0;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function logout() {
    try {
      await http.post('/auth/logout');
      clearSession();
      queryClient.clear();
      navigate('/');
    } catch (error) {
      toast.error(message(error));
    }
  }

  return (
    <header>
      <nav className="wrap" aria-label="Main">
        <Link to="/" className="brand">Mini Store</Link>
        <NavLink to="/products">Shop</NavLink>
        {user?.role !== 'admin' && <NavLink to="/cart">Cart ({count})</NavLink>}
        {user?.role === 'customer' && <NavLink to="/orders">Orders</NavLink>}
        {user?.role === 'admin' && (
          <>
            <NavLink to="/admin" end>Dashboard</NavLink>
            <NavLink to="/admin/products">Products</NavLink>
            <NavLink to="/admin/orders">Orders</NavLink>
            <NavLink to="/admin/users">Users</NavLink>
          </>
        )}
        {user ? (
          <>
            <NavLink to="/profile">Profile</NavLink>
            <button className="ghost" onClick={logout}>Log out</button>
          </>
        ) : (
          <NavLink to="/login">Log in</NavLink>
        )}
      </nav>
    </header>
  );
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      <Header />
      <main className="wrap">
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<Skeleton />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/products" element={<ProductList />} />
              <Route path="/products/:slug" element={<ProductDetail />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route element={<Guard />}>
                <Route path="/profile" element={<Profile />} />
              </Route>
              <Route element={<Guard role="customer" />}>
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/checkout/payment/:id" element={<Payment />} />
                <Route path="/orders" element={<OrderList />} />
                <Route path="/orders/:id" element={<OrderDetail />} />
                <Route path="/orders/:id/result" element={<Result />} />
              </Route>
              <Route path="/admin" element={<Guard role="admin" />}>
                <Route index element={<Dashboard />} />
                <Route path="products" element={<AdminProducts />} />
                <Route path="orders" element={<AdminOrders />} />
                <Route path="users" element={<AdminUsers />} />
              </Route>
              <Route path="*" element={<Empty title="Page not found" to="/" action="Go home" />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
    </>
  );
}
