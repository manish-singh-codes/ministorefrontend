import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { http, message } from '../../api/client';
import { useAuth } from '../../lib/store';
import { money, date } from '../../lib/format';
import { Query, Empty, Pager, Badge, Field } from '../../components/ui';
import ProductForm from './ProductForm';

function useAdminList(name, params) {
  return useQuery({
    queryKey: [`admin-${name}`, params],
    queryFn: () => http.get(`/admin/${name}`, { params }),
    placeholderData: keepPreviousData,
  });
}

function useSave(keys, done) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ method, url, data }) => http({ method, url, data }),
    onSuccess: () => {
      toast.success(done);
      keys.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
    },
    onError: (error) => toast.error(message(error)),
  });
}

function StockForm({ product, onSave }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(z.object({ stock: z.string().regex(/^\d+$/, 'Whole number') })),
    defaultValues: { stock: String(product.stock) },
  });
  return (
    <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={handleSubmit((v) => onSave(Number(v.stock)))}>
      <input type="number" min="0" aria-label={`Stock for ${product.name}`} {...register('stock')} />
      <button className="ghost">Update</button>
      {errors.stock && <span className="error">{errors.stock.message}</span>}
    </form>
  );
}

function CategoryForm() {
  const save = useSave(['categories'], 'Category added');
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(z.object({ name: z.string().trim().min(1, 'Required').max(100) })),
  });
  return (
    <form className="row" onSubmit={handleSubmit((data) => save.mutate({ method: 'post', url: '/admin/categories', data }, { onSuccess: () => reset() }))}>
      <Field label="New category" error={errors.name} {...register('name')} />
      <button className="ghost" disabled={save.isPending}>Add category</button>
    </form>
  );
}

export function AdminProducts() {
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // null, 'new' or a product
  const query = useAdminList('products', { page, limit: 10, ...(q && { q }) });
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => http.get('/categories') });
  const queryClient = useQueryClient();
  const save = useSave(['admin-products', 'products', 'product', 'dashboard'], 'Saved');

  useEffect(() => {
    const timer = setTimeout(() => {
      if (text !== q) {
        setQ(text);
        setPage(1);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [text, q]);

  return (
    <>
      <h1>Products</h1>
      {editing ? (
        <ProductForm key={editing._id || 'new'} product={editing === 'new' ? null : editing} categories={categories.data || []}
          onDone={() => {
            setEditing(null);
            ['admin-products', 'products', 'product'].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
          }} />
      ) : (
        <button onClick={() => setEditing('new')}>New product</button>
      )}
      <CategoryForm />
      <Field label="Search products" type="search" value={text} onChange={(e) => setText(e.target.value)} />
      <Query query={query}>
        {(d) => d.items.length ? (
          <>
            <div className="scroll">
              <table>
                <thead><tr><th>Name</th><th>SKU</th><th>Price</th><th>Stock</th><th>Actions</th></tr></thead>
                <tbody>
                  {d.items.map((p) => (
                    <tr key={p._id}>
                      <td>{p.name}</td>
                      <td>{p.sku}</td>
                      <td>{money(p.price)}</td>
                      <td>
                        <StockForm key={p.stock} product={p}
                          onSave={(stock) => save.mutate({ method: 'patch', url: `/admin/products/${p._id}/stock`, data: { stock } })} />
                      </td>
                      <td className="row">
                        <button className="ghost" onClick={() => { setEditing(p); window.scrollTo(0, 0); }}>Edit</button>
                        <button className="danger" onClick={() => window.confirm(`Delete ${p.name}?`) && save.mutate({ method: 'delete', url: `/admin/products/${p._id}` })}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={d.page} pages={d.pages} onPage={setPage} />
          </>
        ) : <Empty title="No products found" />}
      </Query>
    </>
  );
}

export function AdminOrders() {
  const [filters, setFilters] = useState({ status: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
  const query = useAdminList('orders', { ...active, page, limit: 15 });
  const save = useSave(['admin-orders', 'dashboard'], 'Order updated');
  const change = (name) => (e) => {
    setFilters({ ...filters, [name]: e.target.value });
    setPage(1);
  };
  return (
    <>
      <h1>Orders</h1>
      <div className="row">
        <Field label="Status" as="select" value={filters.status} onChange={change('status')}>
          {['', 'pending', 'paid', 'shipped', 'delivered', 'cancelled'].map((s) => <option key={s} value={s}>{s || 'All'}</option>)}
        </Field>
        <Field label="From" type="date" value={filters.from} onChange={change('from')} />
        <Field label="To" type="date" value={filters.to} onChange={change('to')} />
      </div>
      <Query query={query}>
        {(d) => d.items.length ? (
          <>
            <div className="scroll">
              <table>
                <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {d.items.map((o) => {
                    const next = { paid: 'shipped', shipped: 'delivered' }[o.status];
                    return (
                      <tr key={o._id}>
                        <td>{o.orderNumber}</td>
                        <td>{o.user?.email}</td>
                        <td>{date(o.createdAt)}</td>
                        <td>{money(o.total)}</td>
                        <td><Badge status={o.status} /></td>
                        <td>
                          {next && <button disabled={save.isPending}
                            onClick={() => save.mutate({ method: 'patch', url: `/admin/orders/${o._id}/status`, data: { status: next } })}>Mark {next}</button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager page={d.page} pages={d.pages} onPage={setPage} />
          </>
        ) : <Empty title="No orders match these filters" />}
      </Query>
    </>
  );
}

export function AdminUsers() {
  const [page, setPage] = useState(1);
  const me = useAuth((s) => s.user);
  const query = useAdminList('users', { page, limit: 20 });
  const save = useSave(['admin-users'], 'User updated');
  return (
    <>
      <h1>Users</h1>
      <Query query={query}>
        {(d) => (
          <>
            <div className="scroll">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Account</th></tr></thead>
                <tbody>
                  {d.items.map((u) => (
                    <tr key={u._id}>
                      <td>{u.name}</td>
                      <td>{u.email}</td>
                      <td>{u.role}</td>
                      <td>
                        {u._id === me._id ? 'You' : (
                          <button className={u.isActive ? 'danger' : 'ghost'}
                            onClick={() => save.mutate({ method: 'patch', url: `/admin/users/${u._id}/status`, data: { isActive: !u.isActive } })}>
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={d.page} pages={d.pages} onPage={setPage} />
          </>
        )}
      </Query>
    </>
  );
}
