import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { http } from '../../api/client';
import { money } from '../../lib/format';
import { Query } from '../../components/ui';

export default function Dashboard() {
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => http.get('/admin/dashboard') });
  return (
    <>
      <h1>Dashboard</h1>
      <Query query={query}>
        {(d) => (
          <>
            <div className="stats">
              <div className="panel">Total revenue<strong>{money(d.totalRevenue)}</strong></div>
              <div className="panel">Orders today<strong>{d.ordersToday}</strong></div>
              <div className="panel">Low-stock products<strong>{d.lowStock.length}</strong></div>
            </div>
            <h2 style={{ marginTop: '2rem' }}>Revenue, last 30 days</h2>
            {d.revenueByDay.length ? (
              <div role="img" aria-label="Bar chart of daily revenue">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={d.revenueByDay}>
                    <XAxis dataKey="date" />
                    <YAxis width={90} tickFormatter={money} />
                    <Tooltip formatter={(v) => money(v)} />
                    <Bar dataKey="revenue" fill="#17694c" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <p>No paid orders in this period.</p>}
            <div className="split">
              <section>
                <h2>Top selling</h2>
                {d.topProducts.length ? (
                  <ol>{d.topProducts.map((p) => <li key={p._id}>{p.name}: {p.sold} sold</li>)}</ol>
                ) : <p>No sales yet.</p>}
              </section>
              <section>
                <h2>Low stock</h2>
                {d.lowStock.length ? (
                  <ul>{d.lowStock.map((p) => <li key={p._id}>{p.name} ({p.sku}): {p.stock} left</li>)}</ul>
                ) : <p>Everything has 5 or more units.</p>}
              </section>
            </div>
          </>
        )}
      </Query>
    </>
  );
}
