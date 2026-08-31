import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { usePageMeta } from '@/hooks/usePageMeta';
import { logout } from '@/services/auth.service';
import { listMyOrders } from '@/services/orders.service';
import { useToast } from '@/context/ToastContext';
import { Button, EmptyState, Skeleton } from '@/components/ui';
import {
  IconUser,
  IconLibrary,
  IconBookmark,
  IconClock,
  IconShield,
  IconLogout,
  IconTruck,
} from '@/components/icons';
import { formatDate } from '@/lib/format';
import { formatMoney } from '@/lib/format';
import type { StoreOrder } from '@/types';

function AccountProfile() {
  usePageMeta({ title: 'Account', noindex: true });
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  if (!user) return null;

  const doLogout = async () => {
    await logout();
    toast('You have been signed out.', 'info');
    navigate('/');
  };

  return (
    <div className="stack">
      <div className="panel panel-pad">
        <p className="eyebrow mb-2">Profile</p>
        <h2 className="mb-3" style={{ fontSize: 'var(--fs-2xl)' }}>{user.name}</h2>
        <p className="muted mb-2">{user.email}</p>
        <div className="row flex-wrap mt-3">
          <span className="chip">{user.role}</span>
          <span className="chip">{user.country}</span>
          <span className="chip">Member since {formatDate(user.createdAt)}</span>
        </div>
        <p className="form-note mt-4">
          Track your orders, manage your library, and return to reading from your account.
        </p>
      </div>

      <div className="panel panel-pad">
        <p className="eyebrow mb-2">Session & security</p>
        <p className="muted" style={{ lineHeight: 'var(--lh-relaxed)' }}>
          Your session is managed securely. Use the password reset link on the sign-in page if
          needed. Purchases are always attached to your account.
        </p>
        <div className="row mt-4">
          <Button variant="danger" onClick={doLogout} icon={<IconLogout size={16} />}>Sign Out</Button>
        </div>
      </div>
    </div>
  );
}

const FULFILMENT_LABEL: Record<string, string> = {
  preorder_confirmed: 'Pre-order confirmed',
  awaiting_processing: 'Awaiting processing',
  processing: 'Processing',
  packed: 'Packed',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

function OrderHistory() {
  usePageMeta({ title: 'My Orders', noindex: true });
  const { user } = useAuth();
  const [orders, setOrders] = useState<StoreOrder[] | null>(null);

  useEffect(() => {
    if (!user) return;
    setOrders(null);
    listMyOrders(user.id).then(setOrders);
  }, [user]);

  if (!user) return null;
  if (!orders) return <Skeleton style={{ height: 200 }} />;

  if (orders.length === 0) {
    return (
      <EmptyState
        icon={<IconTruck size={24} />}
        title="No orders yet"
        body="When you place an order — physical, e-book or pre-order — it will appear here."
        action={<Link to="/books" className="btn btn-primary">Browse Books</Link>}
      />
    );
  }

  return (
    <div className="stack">
      <p className="eyebrow mb-2">Orders</p>
      {orders.map((o) => (
        <div key={o.id} className="panel panel-pad" style={{ borderBottom: 0 }}>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            <div>
              <strong style={{ fontSize: 'var(--fs-lg)' }}>{o.reference}</strong>
              <p className="muted" style={{ fontSize: 'var(--fs-xs)' }}>
                {formatDate(o.createdAt)} · {o.paymentMethod}
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span className={`chip ${o.status === 'paid' ? 'chip-success' : o.status === 'pending' ? '' : 'chip-warn'}`}>
                {o.status.toUpperCase()}
              </span>
              <p className="muted" style={{ fontSize: 'var(--fs-xs)', marginTop: 4 }}>
                {FULFILMENT_LABEL[o.fulfilment] ?? o.fulfilment}
              </p>
            </div>
          </div>
          <ul className="mt-3" style={{ listStyle: 'none' }}>
            {o.items.map((item, i) => (
              <li key={i} className="row-between" style={{ padding: 'var(--space-2) 0', borderTop: '1px solid var(--sns-border)' }}>
                <span>{item.title} · <span className="muted">{item.editionLabel}</span> × {item.quantity}</span>
                <span>{formatMoney(item.unitPrice * item.quantity, item.currency)}</span>
              </li>
            ))}
          </ul>
          <div className="row-between mt-2" style={{ paddingTop: 'var(--space-2)', borderTop: '1px solid var(--sns-border)' }}>
            <span className="muted">Total</span>
            <strong>{formatMoney(o.total, o.currency)}</strong>
          </div>
          <div className="row mt-3" style={{ gap: 'var(--space-2)' }}>
            <Link to={`/track?ref=${o.reference}&email=${encodeURIComponent(o.email)}`} className="btn btn-ghost btn-sm">
              Track order
            </Link>
            {o.courierRef && <span className="muted" style={{ fontSize: 'var(--fs-xs)' }}>Courier: {o.courierRef}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

const LINKS = [
  { label: 'Profile', to: '/account', end: true, icon: <IconUser size={17} /> },
  { label: 'My Orders', to: '/account/orders', icon: <IconTruck size={17} /> },
  { label: 'My Library', to: '/library', icon: <IconLibrary size={17} /> },
  { label: 'Bookmarks', to: '/bookmarks', icon: <IconBookmark size={17} /> },
  { label: 'History', to: '/history', icon: <IconClock size={17} /> },
];

export function Account() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  if (!user) return null;

  const doLogout = async () => {
    await logout();
    toast('You have been signed out.', 'info');
    navigate('/');
  };

  return (
    <div className="container">
      <section className="section" style={{ paddingTop: 'var(--space-7)' }}>
        <p className="eyebrow">Your account</p>
        <h1 className="page-title mt-2">ACCOUNT</h1>
      </section>

      <div className="account-grid">
        <aside className="account-side">
          <div className="account-side-head">
            <span className="account-side-avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong style={{ display: 'block' }}>{user.name}</strong>
              <span className="muted" style={{ fontSize: 'var(--fs-xs)' }}>{user.email}</span>
            </div>
          </div>
          <nav className="account-side-nav" aria-label="Account">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `account-side-link ${isActive ? 'account-side-link-active' : ''}`}>
                {l.icon} {l.label}
              </NavLink>
            ))}
            {user.role === 'ADMIN' && (
              <NavLink to="/admin" className="account-side-link">
                <IconShield size={17} /> Admin Dashboard
              </NavLink>
            )}
          </nav>
          <div style={{ padding: 'var(--space-4)' }}>
            <Button variant="ghost" block size="sm" onClick={doLogout} icon={<IconLogout size={15} />}>
              Sign Out
            </Button>
          </div>
        </aside>

        <div>
          <Routes>
            <Route index element={<AccountProfile />} />
            <Route path="orders" element={<OrderHistory />} />
            <Route path="*" element={<AccountProfile />} />
          </Routes>
          <p className="form-note mt-5">
            <Link to="/about#privacy">Privacy</Link> · <Link to="/about#terms">Terms</Link> · SNS Books
          </p>
        </div>
      </div>
    </div>
  );
}