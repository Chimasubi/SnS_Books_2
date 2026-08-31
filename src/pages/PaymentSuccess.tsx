import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { usePageMeta } from '@/hooks/usePageMeta';
import { formatMoney } from '@/lib/format';
import { verifyPayment } from '@/services/payments.service';
import { IconCheckCircle, IconBookOpen, IconLibrary, IconShield, IconRefresh, IconAlert } from '@/components/icons';
import type { Money } from '@/types';

interface SuccessState {
  orderId?: string;
  reference?: string;
  title?: string;
  amount?: Money;
  bookId?: string;
}

export function PaymentSuccess() {
  usePageMeta({ title: 'Purchase Complete', noindex: true });
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const state = (location.state ?? {}) as SuccessState;

  const txRefFromUrl = searchParams.get('tx_ref');

  const [verifying, setVerifying] = useState(Boolean(txRefFromUrl));
  const [verifyError, setVerifyError] = useState('');
  const [result, setResult] = useState<{
    status: string;
    orderId?: string;
    reference?: string;
  } | null>(state.orderId ? { status: 'paid', orderId: state.orderId, reference: state.reference } : null);

  useEffect(() => {
    if (!txRefFromUrl || result) return;
    let cancelled = false;
    const run = async () => {
      try {
        const r = await verifyPayment(txRefFromUrl);
        if (cancelled) return;
        setResult(r);
        if (r.status === 'pending') {
          // Retry once after a delay in case verification needs time
          setTimeout(async () => {
            if (cancelled) return;
            const r2 = await verifyPayment(txRefFromUrl);
            if (!cancelled) setResult(r2);
          }, 3000);
        }
      } catch (err) {
        if (!cancelled) setVerifyError(err instanceof Error ? err.message : 'Verification failed.');
      } finally {
        if (!cancelled) setVerifying(false);
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [txRefFromUrl]);

  const status = result?.status ?? (verifying ? 'verifying' : 'unknown');
  const isPaid = status === 'paid' || status === 'demo';
  const isPending = status === 'pending' || verifying;
  const isFailed = status === 'failed' || status === 'not_found';
  const reference = result?.reference ?? state.reference ?? txRefFromUrl ?? '';
  const title = state.title;
  const amount = state.amount;
  const bookId = state.bookId;

  usePageMeta({
    title: isPaid ? 'Purchase Complete' : isPending ? 'Verifying Payment…' : 'Payment Status',
    noindex: true,
  });

  if (isPending && !verifyError) {
    return (
      <main className="success-wrap page">
        <div className="stack-lg text-center" style={{ alignItems: 'center' }}>
          <div className="spinner" style={{ width: 48, height: 48 }} />
          <div>
            <p className="eyebrow">Verifying payment</p>
            <h1 className="page-title mt-2">CONFIRMING YOUR PAYMENT</h1>
          </div>
          <p className="auth-sub" style={{ maxWidth: 440 }}>
            We're confirming your payment with the gateway. This usually takes just a moment.
          </p>
          {reference && (
            <p className="form-note">Reference: <code>{reference}</code></p>
          )}
        </div>
      </main>
    );
  }

  if (isFailed || verifyError) {
    return (
      <main className="success-wrap page">
        <div className="stack-lg text-center" style={{ alignItems: 'center' }}>
          <span className="success-mark" style={{ color: 'var(--sns-danger)', background: 'rgba(255,77,79,0.12)' }}>
            <IconAlert size={44} />
          </span>
          <div>
            <p className="eyebrow" style={{ color: 'var(--sns-danger)' }}>Payment not confirmed</p>
            <h1 className="page-title mt-2">{verifyError ? 'VERIFICATION FAILED' : 'PAYMENT FAILED'}</h1>
          </div>
          <p className="auth-sub" style={{ maxWidth: 440 }}>
            Your payment was not confirmed. No money was charged or an automatic reversal has been initiated.
          </p>
          {reference && (
            <p className="form-note">Reference: <code>{reference}</code></p>
          )}
          <div className="row flex-wrap" style={{ justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={() => navigate(-1)}>
              <IconRefresh size={16} /> Try Again
            </button>
            <Link to="/books" className="btn btn-outline">Browse Books</Link>
          </div>
        </div>
      </main>
    );
  }

  // Paid / demo success
  return (
    <main className="success-wrap page">
      <div className="stack-lg text-center" style={{ alignItems: 'center' }}>
        <span className="success-mark"><IconCheckCircle size={44} /></span>
        <div>
          <p className="eyebrow">Order confirmed</p>
          <h1 className="page-title mt-2">PURCHASE COMPLETE</h1>
        </div>
        <p className="auth-sub" style={{ maxWidth: 460 }}>
          {title ? (
            <><strong>{title}</strong> has been added to your library.</>
          ) : (
            <>Your book has been added to your library.</>
          )}
        </p>

        {reference && (
          <div className="panel panel-pad">
            <div className="order-summary-row">
              <span className="muted">Order reference</span>
              <span>{reference}</span>
            </div>
            {amount && (
              <div className="order-summary-row">
                <span className="muted">Amount paid</span>
                <span className="orange" style={{ fontWeight: 'var(--fw-bold)' }}>
                  {formatMoney(amount.amount, amount.currency)}
                </span>
              </div>
            )}
            <div className="order-summary-row" style={{ borderBottom: 0 }}>
              <span className="muted">Status</span>
              <span><IconShield size={14} className="orange" /> Entitlement active</span>
            </div>
          </div>
        )}

        <div className="row flex-wrap" style={{ justifyContent: 'center' }}>
          <Link to="/library" className="btn btn-primary">
            <IconLibrary size={16} /> Go to My Library
          </Link>
          {bookId ? (
            <Link to={`/read/${bookId}`} className="btn btn-outline">
              <IconBookOpen size={16} /> Read Now
            </Link>
          ) : (
            <Link to="/account" className="btn btn-outline">
              View My Orders
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}