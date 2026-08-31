import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { EditionType, StoreOrderItem } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { usePageMeta } from '@/hooks/usePageMeta';
import { getBookById } from '@/services/books.service';
import { paymentOptionsFor, initiatePayment } from '@/services/payments.service';
import { createOrder, hasEntitlement } from '@/services/orders.service';
import { validateCoupon, getProductByBookId } from '@/services/products.service';
import { CoverArt } from '@/components/CoverArt';
import { Button, Skeleton, EmptyState } from '@/components/ui';
import { IconShield, IconLock } from '@/components/icons';
import { formatMoney } from '@/lib/format';
import { getAuthor } from '@/lib/store';
import type { CatalogProduct } from '@/types';

const COUNTRIES = [
  'Tanzania', 'Kenya', 'Uganda', 'Rwanda', 'Burundi', 'Nigeria', 'South Africa',
  'Ethiopia', 'Ghana', 'United States', 'United Kingdom', 'Germany', 'Other',
];

export function Checkout() {
  usePageMeta({ title: 'Checkout', noindex: true });
  const { bookId } = useParams<{ bookId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [book, setBook] = useState<Awaited<ReturnType<typeof getBookById>>>(null);
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<'summary' | 'paying' | 'verifying'>('summary');

  // Form fields
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState(user?.country ?? 'Tanzania');
  const [region, setRegion] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [method, setMethod] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState<{ id: string; code: string; percentOff: number } | null>(null);
  const [couponError, setCouponError] = useState('');

  const editionType: EditionType = (searchParams.get('edition') as EditionType) || 'ebook';
  const quantity = Math.max(1, parseInt(searchParams.get('qty') ?? '1', 10) || 1);

  useEffect(() => {
    if (!bookId) return;
    getBookById(bookId).then(setBook);
    getProductByBookId(bookId).then(setProduct);
  }, [bookId]);

  const edition = useMemo(
    () => product?.editions.find((e) => e.type === editionType) ?? null,
    [product, editionType],
  );

  const author = book?.authorId ? getAuthor(book.authorId) : null;

  const options = useMemo(() => paymentOptionsFor('TZS'), []);

  // Redirect if already owned
  useEffect(() => {
    if (!user || !product) return;
    hasEntitlement(user.id, product.bookSlug).then((owned) => {
      if (owned) {
        toast('You already own this book.', 'info');
        navigate('/library', { replace: true });
      }
    });
  }, [user, product, navigate, toast]);

  const price = edition?.price ?? 0;
  const subtotal = price * quantity;
  const discount = coupon ? Math.round(subtotal * coupon.percentOff / 100) : 0;
  const total = subtotal - discount;
  const isPreorder = Boolean(edition?.preorder);
  const isPhysical = editionType === 'physical' || editionType === 'bundle';

  const applyCouponNow = async () => {
    setCouponError('');
    if (!couponCode.trim()) return;
    const found = await validateCoupon(couponCode.trim());
    if (found) {
      setCoupon(found);
      toast(`Coupon applied: ${found.percentOff}% off`, 'success');
    } else {
      setCoupon(null);
      setCouponError('That coupon code is not valid.');
    }
  };

  const pay = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !product || !edition || !method || busy) return;

    if (isPhysical && !phone.trim()) {
      toast('Phone number is required for delivery orders.', 'error');
      return;
    }
    if (isPhysical && !address.trim()) {
      toast('Delivery address is required for physical orders.', 'error');
      return;
    }
    if (edition.stock !== null && edition.stock < quantity) {
      toast(`Only ${edition.stock} copies available.`, 'error');
      return;
    }

    setBusy(true);
    setStage('paying');
    try {
      const items: StoreOrderItem[] = [{
        bookId: product.bookId,
        bookSlug: product.bookSlug,
        title: product.title,
        edition: editionType,
        editionLabel: edition.label,
        quantity,
        unitPrice: edition.price,
        currency: edition.currency,
        stockItem: isPhysical && edition.stock !== null,
      }];

      const { order } = await createOrder({
        email: email.trim().toLowerCase(),
        userId: user.id,
        items,
        total,
        currency: edition.currency,
        paymentMethod: method,
        provider: options[0]?.providerId ?? 'flutterwave',
        customerName: name.trim(),
        phone: phone.trim(),
        country,
        region: region.trim(),
        address: address.trim(),
        notes: notes.trim() || undefined,
        marketingConsent,
        couponCode: coupon?.code ?? null,
        discount,
        isPreorder,
      });

      setStage('verifying');
      const result = await initiatePayment({
        orderId: order.id,
        txRef: order.reference,
        amount: total,
        currency: edition.currency,
        method,
        customer: { name: name.trim(), email: email.trim().toLowerCase(), phone: phone.trim(), country },
        description: `${product.title} · ${edition.label}${quantity > 1 ? ` × ${quantity}` : ''}`,
        redirectBase: window.location.origin,
      });

      if (result.kind === 'link' && result.link) {
        window.location.assign(result.link);
        return;
      }

      // Demo path — complete locally and go to success
      const { completeDemoOrder } = await import('@/services/orders.service');
      const completed = completeDemoOrder(order.id);
      navigate('/payment/success', {
        state: {
          orderId: completed.id,
          reference: completed.reference,
          title: product.title,
          amount: { amount: completed.total, currency: completed.currency },
          bookId: product.bookId,
        },
        replace: true,
      });
    } catch (err) {
      setBusy(false);
      setStage('summary');
      toast(err instanceof Error ? err.message : 'Payment failed. Please try again.', 'error');
    }
  };

  if (!book || !product) {
    return (
      <div className="container section">
        <Skeleton style={{ height: 360 }} />
      </div>
    );
  }

  if (product.status === 'draft' || !edition) {
    return (
      <div className="container section">
        <EmptyState
          title="Not available"
          body="This edition is not currently available for purchase."
          action={<Link to="/books" className="btn btn-primary">Browse books</Link>}
        />
      </div>
    );
  }

  const payBlocked = busy || !method || !user;

  return (
    <div className="container">
      <section className="section" style={{ paddingTop: 'var(--space-7)' }}>
        <p className="eyebrow">Checkout</p>
        <h1 className="page-title mt-2">COMPLETE YOUR ORDER</h1>
      </section>

      <form onSubmit={pay}>
        <div className="checkout-grid">
          <div className="stack">
            {/* Book summary */}
            <div className="panel panel-pad">
              <div className="row">
                <div style={{ width: 64 }}><CoverArt book={book} /></div>
                <div>
                  <span className="library-entry-order">{product.title}</span>
                  <h2 style={{ fontSize: 'var(--fs-lg)', marginTop: 4 }}>{edition.label}</h2>
                  <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
                    {product.subtitle} · by {author?.name ?? 'Frederick Bundala'}
                    {quantity > 1 && <> · Qty: {quantity}</>}
                    {isPreorder && <> · <span style={{ color: 'var(--sns-orange)' }}>Pre-order</span></>}
                  </p>
                </div>
              </div>
            </div>

            {/* Delivery info (physical/bundle only) */}
            {isPhysical && (
              <div className="panel panel-pad">
                <h2 className="mb-4" style={{ fontSize: 'var(--fs-lg)' }}>
                  <span style={{ marginRight: 8 }}>🚚</span>
                  DELIVERY INFORMATION
                </h2>
                <div className="stack">
                  <div className="field-row">
                    <div className="field">
                      <label className="field-label" htmlFor="ck-name">Full name *</label>
                      <input id="ck-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" />
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="ck-phone">Phone *</label>
                      <input id="ck-phone" className="input" required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+255 7XX XXX XXX" />
                    </div>
                  </div>
                  <div className="field-row">
                    <div className="field">
                      <label className="field-label" htmlFor="ck-country">Country</label>
                      <select id="ck-country" className="select" value={country} onChange={(e) => setCountry(e.target.value)}>
                        {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="ck-region">Region / City</label>
                      <input id="ck-region" className="input" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="e.g. Dar es Salaam" />
                    </div>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="ck-address">Delivery address *</label>
                    <input id="ck-address" className="input" required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street address, area, building" />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="ck-notes">Order notes (optional)</label>
                    <textarea id="ck-notes" className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Special instructions for delivery" />
                  </div>
                </div>
              </div>
            )}

            {/* Contact (digital only) */}
            {!isPhysical && (
              <div className="panel panel-pad">
                <h2 className="mb-4" style={{ fontSize: 'var(--fs-lg)' }}>CONTACT DETAILS</h2>
                <div className="stack">
                  <div className="field-row">
                    <div className="field">
                      <label className="field-label" htmlFor="ck-name2">Full name *</label>
                      <input id="ck-name2" className="input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="ck-email">Email *</label>
                      <input id="ck-email" className="input" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" />
                    </div>
                  </div>
                  <p className="muted" style={{ fontSize: 'var(--fs-xs)' }}>
                    Your e-book will appear in My Library immediately after payment.
                  </p>
                </div>
              </div>
            )}

            {/* Payment method */}
            <div className="panel panel-pad">
              <h2 className="mb-4" style={{ fontSize: 'var(--fs-lg)' }}>PAYMENT METHOD</h2>
              <div className="stack-sm">
                {options.flatMap((opt) =>
                  opt.methods.map((m) => {
                    const active = method === m.id;
                    return (
                      <button
                        key={`${opt.providerId}-${m.id}`}
                        type="button"
                        className={`pay-method ${active ? 'pay-method-active' : ''}`}
                        onClick={() => setMethod(m.id)}
                        aria-pressed={active}
                      >
                        <span className="pay-method-radio" aria-hidden="true" />
                        <span className="stack-sm" style={{ gap: 2 }}>
                          <span className="pay-method-name">{m.label}</span>
                          <span className="pay-method-detail">{m.detail}</span>
                        </span>
                      </button>
                    );
                  }),
                )}
              </div>
            </div>
          </div>

          {/* Order summary */}
          <aside className="panel order-summary">
            <h2 className="mb-4" style={{ fontSize: 'var(--fs-lg)' }}>ORDER SUMMARY</h2>
            <div className="row">
              <div style={{ width: 52 }}><CoverArt book={book} /></div>
              <div>
                <strong>{product.title}</strong>
                <p className="muted" style={{ fontSize: 'var(--fs-xs)' }}>
                  {edition.label} · {product.category}{quantity > 1 ? ` · Qty: ${quantity}` : ''}
                </p>
              </div>
            </div>

            <div className="order-summary-row mt-4">
              <span className="muted">Subtotal ({edition.currency})</span>
              <span>{formatMoney(subtotal, edition.currency)}</span>
            </div>
            {coupon && (
              <div className="order-summary-row">
                <span className="muted">Coupon ({coupon.code})</span>
                <span className="orange">−{formatMoney(discount, edition.currency)}</span>
              </div>
            )}
            <div className="order-summary-total">
              <span>TOTAL</span>
              <span>{formatMoney(total, edition.currency)}</span>
            </div>

            <div className="mt-4">
              <label className="field-label" htmlFor="coupon">Coupon code</label>
              <div className="row mt-2">
                <input
                  id="coupon" className="input" style={{ minHeight: 40 }}
                  placeholder="e.g. SNS10"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                />
                <Button type="button" variant="outline" size="sm" onClick={applyCouponNow} disabled={!couponCode.trim()}>Apply</Button>
              </div>
              {couponError && <p className="form-error mt-2">{couponError}</p>}
            </div>

            {isPreorder && (
              <div className="mt-3 panel panel-pad" style={{ background: 'var(--sns-orange-soft)', borderColor: 'rgba(255,106,0,0.2)' }}>
                <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--sns-orange)', fontWeight: 600 }}>
                  Pre-order: you'll be charged now. The book ships/activates when ready.
                </p>
              </div>
            )}

            <Button type="submit" block className="mt-4" disabled={payBlocked} loading={busy}>
              {stage === 'paying' ? 'Awaiting approval…' : stage === 'verifying' ? 'Verifying payment…' : `Pay ${formatMoney(total, edition.currency)}`}
            </Button>

            <div className="row muted mt-3" style={{ fontSize: 'var(--fs-xs)', justifyContent: 'center', gap: 'var(--space-5)' }}>
              <span className="row" style={{ gap: 4 }}><IconShield size={14} /> Secure</span>
              <span className="row" style={{ gap: 4 }}><IconLock size={14} /> {isPhysical ? 'Track delivery' : 'Instant access'}</span>
            </div>

            <p className="form-note mt-3 text-center">
              Buyer: <strong>{user?.name}</strong> · {user?.email}
            </p>

            <label className="row mt-2" style={{ gap: 8, alignItems: 'flex-start', fontSize: 'var(--fs-xs)' }}>
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                style={{ marginTop: 2 }}
              />
              <span className="muted">
                Keep me updated on new releases and offers from SNS Books. (Optional)
              </span>
            </label>
          </aside>
        </div>
      </form>
    </div>
  );
}