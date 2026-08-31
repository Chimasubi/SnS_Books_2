import { useCallback, useEffect, useState } from 'react';
import type { FulfilmentStatus, OrderPaymentStatus, StoreOrder } from '@/types';
import {
  listAllOrders,
  updateOrderStatus,
  updateOrderFulfilment,
  setCourierRef,
  ordersToCsv,
  downloadCsv,
} from '@/services/orders.service';
import { listProducts } from '@/services/products.service';
import { EmptyState, Skeleton } from '@/components/ui';
import { IconDollar, IconDownload, IconSearch } from '@/components/icons';
import { formatDate, formatMoney } from '@/lib/format';
import type { CatalogProduct } from '@/types';

const PAYMENT_STATUSES: OrderPaymentStatus[] = ['pending', 'paid', 'failed', 'refunded', 'cancelled'];
const FULFILMENTS: { value: FulfilmentStatus; label: string }[] = [
  { value: 'preorder_confirmed', label: 'Pre-order confirmed' },
  { value: 'awaiting_processing', label: 'Awaiting processing' },
  { value: 'processing', label: 'Processing' },
  { value: 'packed', label: 'Packed' },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

function statusChipClass(status: string): string {
  if (status === 'paid' || status === 'delivered') return 'chip-success';
  if (status === 'failed' || status === 'cancelled') return 'chip-ghost';
  return '';
}

export function AdminOrders() {
  const [orders, setOrders] = useState<StoreOrder[] | null>(null);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [filter, setFilter] = useState<{
    status: string;
    fulfilment: string;
    product: string;
    q: string;
  }>({ status: '', fulfilment: '', product: '', q: '' });
  const [selected, setSelected] = useState<StoreOrder | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await listAllOrders({
      status: (filter.status as OrderPaymentStatus) || undefined,
      fulfilment: (filter.fulfilment as FulfilmentStatus) || undefined,
      product: filter.product || undefined,
      q: filter.q || undefined,
    });
    setOrders(data);
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listProducts().then(setProducts);
  }, []);

  useEffect(() => {
    if (selected) {
      const updated = orders?.find((o) => o.id === selected.id);
      if (updated) setSelected(updated);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);

  const changeStatus = async (o: StoreOrder, status: OrderPaymentStatus) => {
    setBusy(true);
    try {
      await updateOrderStatus(o.id, status);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const changeFulfilment = async (o: StoreOrder, fulfilment: FulfilmentStatus) => {
    setBusy(true);
    try {
      await updateOrderFulfilment(o.id, fulfilment);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const changeCourier = async (o: StoreOrder, courier: string) => {
    setBusy(true);
    try {
      await setCourierRef(o.id, courier);
      await load();
      setSelected((s) => (s && s.id === o.id ? { ...s, courierRef: courier } : s));
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    if (!orders) return;
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`sns-orders-${stamp}.csv`, ordersToCsv(orders));
  };

  if (!orders) return <Skeleton style={{ height: 300 }} />;

  return (
    <div className="stack">
      <div className="row-between flex-wrap">
        <p className="muted">{orders.length} orders</p>
        <div className="row flex-wrap" style={{ gap: 'var(--space-3)' }}>
          <div className="searchbox" style={{ maxWidth: 220 }}>
            <IconSearch size={16} />
            <input className="input" placeholder="Reference, name, phone, email" value={filter.q} onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))} aria-label="Search orders" />
          </div>
          <select className="select select-sm" value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))} aria-label="Filter by payment status">
            <option value="">All payment</option>
            {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="select select-sm" value={filter.fulfilment} onChange={(e) => setFilter((f) => ({ ...f, fulfilment: e.target.value }))} aria-label="Filter by fulfilment">
            <option value="">All fulfilment</option>
            {FULFILMENTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select className="select select-sm" value={filter.product} onChange={(e) => setFilter((f) => ({ ...f, product: e.target.value }))} aria-label="Filter by product">
            <option value="">All products</option>
            {products.map((p) => <option key={p.bookSlug} value={p.bookSlug}>{p.title}</option>)}
          </select>
          <button className="btn btn-outline btn-sm" onClick={exportCsv} disabled={orders.length === 0}>
            <IconDownload size={15} /> Export CSV
          </button>
        </div>
      </div>

      {orders.length === 0 ? (
        <EmptyState icon={<IconDollar size={24} />} title="No orders yet" body="Completed purchases are recorded here." />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Fulfilment</th>
                <th>Date</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><strong>{o.reference}</strong>{o.isPreorder && <span className="chip chip-highlight ml-1">pre-order</span>}</td>
                  <td>
                    <div>{o.customerName}</div>
                    <div className="muted" style={{ fontSize: 'var(--fs-xs)' }}>{o.email} · {o.phone}</div>
                  </td>
                  <td>{o.items.map((i) => `${i.title} (${i.editionLabel}) x${i.quantity}`).join(', ')}</td>
                  <td>{formatMoney(o.total, o.currency)}</td>
                  <td><span className={`chip ${statusChipClass(o.status)}`}>{o.status}</span></td>
                  <td>{o.fulfilment.replace(/_/g, ' ')}</td>
                  <td>{formatDate(o.createdAt)}</td>
                  <td>
                    <button className="btn btn-ghost btn-sm" onClick={() => setSelected(o)}>Manage</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="admin-modal-backdrop" onClick={() => setSelected(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="row-between mb-3">
              <h3 style={{ fontSize: 'var(--fs-lg)' }}>ORDER {selected.reference}</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>Close</button>
            </div>

            <div className="stack-sm" style={{ fontSize: 'var(--fs-sm)' }}>
              <p><strong>Customer:</strong> {selected.customerName} · {selected.email} · {selected.phone}</p>
              <p><strong>Delivery:</strong> {selected.country} · {selected.region} · {selected.address}</p>
              {selected.notes && <p><strong>Notes:</strong> {selected.notes}</p>}
              <p><strong>Payment method:</strong> {selected.paymentMethod} · via {selected.provider}</p>
            </div>

            <div className="mt-4">
              <label className="field-label">Payment status</label>
              <select className="select" value={selected.status} disabled={busy} onChange={(e) => changeStatus(selected, e.target.value as OrderPaymentStatus)}>
                {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div className="mt-3">
              <label className="field-label">Fulfilment status</label>
              <select className="select" value={selected.fulfilment} disabled={busy} onChange={(e) => changeFulfilment(selected, e.target.value as FulfilmentStatus)}>
                {FULFILMENTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>

            <div className="mt-3">
              <label className="field-label">Courier / tracking reference</label>
              <input type="text" className="input" defaultValue={selected.courierRef ?? ''} placeholder="e.g. TRK-12345" onBlur={(e) => { if (e.target.value !== (selected.courierRef ?? '')) void changeCourier(selected, e.target.value); }} />
            </div>

            <div className="mt-4 row flex-wrap" style={{ gap: 'var(--space-2)' }}>
              <button className="btn btn-outline btn-sm" onClick={() => changeFulfilment(selected, 'dispatched')}>Mark Dispatched</button>
              <button className="btn btn-outline btn-sm" onClick={() => changeFulfilment(selected, 'delivered')}>Mark Delivered</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}