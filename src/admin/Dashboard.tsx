import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAllOrders } from '@/services/orders.service';
import { listAllProducts } from '@/services/products.service';
import { listUserProfiles } from '@/services/auth.service';
import { Skeleton } from '@/components/ui';
import { formatMoney, formatNumber } from '@/lib/format';
import { IconBook, IconUsers, IconDollar, IconChart, IconArrowRight } from '@/components/icons';
import type { StoreOrder } from '@/types';

type Stats = {
  orders: number;
  revenue: number;
  recentOrders: StoreOrder[];
  popularBook: { title: string; count: number } | null;
};

export function AdminDashboard() {
  const [bookCount, setBookCount] = useState<number | null>(null);
  const [userCount, setUserCount] = useState<number | null>(null);
  const [stats, setStats] = useState<Stats>({ orders: 0, revenue: 0, recentOrders: [], popularBook: null });

  useEffect(() => {
    let active = true;
    (async () => {
      const [products, users, orders] = await Promise.all([
        listAllProducts().catch(() => []),
        listUserProfiles().catch(() => []),
        listAllOrders().catch(() => []),
      ]);
      if (!active) return;
      const paidOrders = orders.filter((o) => o.status === 'paid');
      const revenue = paidOrders.reduce((sum, o) => sum + (o.currency === 'TZS' ? o.total : 0), 0);
      const counts = new Map<string, number>();
      for (const o of paidOrders) {
        for (const item of o.items) {
          counts.set(item.title, (counts.get(item.title) ?? 0) + item.quantity);
        }
      }
      let popularBook: Stats['popularBook'] = null;
      for (const [title, count] of counts) {
        if (!popularBook || count > popularBook.count) popularBook = { title, count };
      }
      setBookCount(products.length);
      setUserCount(users.length);
      setStats({
        orders: orders.length,
        revenue,
        recentOrders: orders.slice(0, 6),
        popularBook,
      });
    })();
    return () => {
      active = false;
    };
  }, []);

  if (bookCount === null || userCount === null) {
    return <Skeleton style={{ height: 320 }} />;
  }

  const cards = [
    { label: 'Books', value: formatNumber(bookCount), icon: <IconBook size={20} />, to: '/admin/books' },
    { label: 'Users', value: formatNumber(userCount), icon: <IconUsers size={20} />, to: '/admin/users' },
    { label: 'Orders', value: formatNumber(stats.orders), icon: <IconDollar size={20} />, to: '/admin/orders' },
    {
      label: 'Revenue (TZS)',
      value: stats.revenue > 0 ? formatMoney(stats.revenue, 'TZS') : 'TZS 0',
      icon: <IconChart size={20} />,
      to: '/admin/orders',
    },
  ];

  return (
    <div className="stack">
      <div className="stat-grid">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className="stat-card">
            <span className="orange">{c.icon}</span>
            <span className="stat-card-label">{c.label}</span>
            <span className="stat-card-value">{c.value}</span>
          </Link>
        ))}
      </div>

      <div className="admin-grid admin-grid-2">
        <div className="admin-panel">
          <div className="admin-panel-head">
            <h2>RECENT ORDERS</h2>
            <Link to="/admin/orders" className="btn btn-ghost btn-sm">All orders <IconArrowRight size={13} /></Link>
          </div>
          <div className="table-wrap">
            {stats.recentOrders.length === 0 ? (
              <div className="admin-panel-body"><p className="muted">No orders yet. Purchases will appear here.</p></div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Book</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td>{o.reference}</td>
                      <td>{o.items[0]?.title}</td>
                      <td>{formatMoney(o.total, o.currency)}</td>
                      <td><span className={`chip ${o.status === 'paid' ? 'chip-success' : ''}`}>{o.status}</span></td>
                      <td>{new Date(o.createdAt).toLocaleDateString('en-GB')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="admin-panel">
            <div className="admin-panel-head"><h2>READERS</h2></div>
            <div className="admin-panel-body stack-sm">
              <div className="row-between">
                <span className="muted">Accounts</span>
                <strong>{formatNumber(userCount)}</strong>
              </div>
              <div className="row-between">
                <span className="muted">Total orders</span>
                <strong>{formatNumber(stats.orders)}</strong>
              </div>
              {stats.popularBook && (
                <div className="row-between">
                  <span className="muted">Most purchased</span>
                  <strong>{stats.popularBook.title} · {stats.popularBook.count}</strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}