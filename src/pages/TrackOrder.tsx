import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { usePageMeta } from '@/hooks/usePageMeta';
import { lookupOrderGuest } from '@/services/orders.service';
import { Button } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { formatMoney } from '@/lib/format';
import { IconPackage, IconSearch } from '@/components/icons';
import type { StoreOrder } from '@/types';

const FULFILMENT_STEPS = [
  { key: 'preorder_confirmed', label: 'Pre-order confirmed' },
  { key: 'awaiting_processing', label: 'Processing' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'delivered', label: 'Delivered' },
];

export function TrackOrderPage() {
  usePageMeta({ title: 'Track Order', noindex: true });
  const [searchParams] = useSearchParams();

  const [ref, setRef] = useState(searchParams.get('ref') ?? '');
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<StoreOrder | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const r = searchParams.get('ref');
    const e = searchParams.get('email');
    if (r && e) {
      setRef(r);
      setEmail(e);
      search(r, e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function search(reference: string, contact: string) {
    if (!reference.trim() || !contact.trim()) return;
    setBusy(true);
    setNotFound(false);
    setOrder(null);
    try {
      const found = await lookupOrderGuest(reference.trim(), contact.trim());
      if (found) setOrder(found);
      else setNotFound(true);
    } catch {
      setNotFound(true);
    } finally {
      setBusy(false);
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void search(ref, email);
  };

  const stepIndex = order
    ? FULFILMENT_STEPS.findIndex((s) => s.key === order.fulfilment)
    : -1;

  return (
    <div className="container">
      <section className="section" style={{ paddingTop: 'var(--space-7)' }}>
        <p className="eyebrow">Delivery & status</p>
        <h1 className="page-title mt-2">TRACK YOUR ORDER</h1>
        <p className="muted mt-2" style={{ maxWidth: 560 }}>
          Enter your order reference and email (or phone) to see the current status of your
          order. You can also track orders from <Link to="/account/orders" className="orange">My Orders</Link>.
        </p>

        <form onSubmit={submit} className="panel panel-pad mt-4" style={{ maxWidth: 560 }}>
          <div className="stack">
            <div className="field">
              <label className="field-label" htmlFor="tr-ref">Order reference</label>
              <input
                id="tr-ref" className="input" required value={ref}
                onChange={(e) => setRef(e.target.value)}
                placeholder="SNS-XXXXXX"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="tr-email">Email or phone used at checkout</label>
              <input
                id="tr-email" className="input" required value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
              />
            </div>
            <Button type="submit" loading={busy} icon={<IconSearch size={16} />}>
              {busy ? 'Looking up…' : 'Track Order'}
            </Button>
          </div>
        </form>

        {notFound && (
          <div className="panel panel-pad mt-4" style={{ maxWidth: 560 }}>
            <p className="form-error mb-2">No order found.</p>
            <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
              Double-check the reference and email. If it's a pre-order before fulfilment starts,
              it may still be reserved — contact support if you need help.
            </p>
          </div>
        )}

        {order && (
          <div className="mt-6" style={{ maxWidth: 640 }}>
            <div className="panel panel-pad">
              <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                <div>
                  <strong style={{ fontSize: 'var(--fs-lg)' }}>{order.reference}</strong>
                  <p className="muted" style={{ fontSize: 'var(--fs-xs)' }}>
                    Placed {formatDate(order.createdAt)}
                  </p>
                </div>
                <span className={`chip ${order.status === 'paid' ? 'chip-success' : ''}`}>
                  {order.status.toUpperCase()}
                </span>
              </div>

              <ul className="mt-4" style={{ listStyle: 'none' }}>
                {order.items.map((item, i) => (
                  <li key={i} className="row-between" style={{ padding: 'var(--space-2) 0', borderTop: '1px solid var(--sns-border)' }}>
                    <span>{item.title} · <span className="muted">{item.editionLabel}</span> × {item.quantity}</span>
                    <span>{formatMoney(item.unitPrice * item.quantity, item.currency)}</span>
                  </li>
                ))}
              </ul>
              <div className="row-between" style={{ paddingTop: 'var(--space-2)', borderTop: '1px solid var(--sns-border)' }}>
                <span className="muted">Total</span>
                <strong>{formatMoney(order.total, order.currency)}</strong>
              </div>

              {order.courierRef && (
                <p className="muted mt-3" style={{ fontSize: 'var(--fs-sm)' }}>
                  Courier / tracking reference: <strong>{order.courierRef}</strong>
                </p>
              )}
            </div>

            {/* Fulfilment progress */}
            <div className="panel panel-pad mt-4">
              <p className="eyebrow mb-3">FULFILMENT STATUS</p>
              {stepIndex >= 0 ? (
                <ol className="track-steps">
                  {FULFILMENT_STEPS.map((step, i) => {
                    const done = i <= stepIndex;
                    const current = i === stepIndex;
                    return (
                      <li key={step.key} className={`track-step ${done ? 'track-step-done' : ''} ${current ? 'track-step-current' : ''}`}>
                        <span className="track-step-dot" />
                        <span className="track-step-label">{step.label}</span>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
                  Status: <strong>{order.fulfilment.replace(/_/g, ' ')}</strong>
                </p>
              )}
            </div>

            <p className="form-note mt-3">
              For e-book orders, your title is available instantly in <Link to="/library" className="orange">My Library</Link>{' '}
              after payment. Physical orders update here as they're packed and dispatched.
            </p>
          </div>
        )}

        <div className="mt-8 text-center">
          <span className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
            <IconPackage size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            Need help? <Link to="/contact" className="orange">Contact SNS Books</Link>
          </span>
        </div>
      </section>
    </div>
  );
}