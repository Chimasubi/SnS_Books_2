import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '@/hooks/usePageMeta';
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase';
import type { FaqRow } from '@/types';
import { IconChevronDown } from '@/components/icons';
import { Skeleton } from '@/components/ui';

const FALLBACK_FAQS: FaqRow[] = [
  { id: 'f1', section: 'Payments', question: 'Which payment methods do you accept?', answer: 'We accept Tanzanian mobile money (M-Pesa, Tigo Pesa, Airtel Money), Visa/Mastercard, and international cards for diaspora customers — processed securely through Flutterwave.', sort: 1, active: true },
  { id: 'f2', section: 'Pre-orders', question: 'How does pre-order work?', answer: 'You pay in full at checkout. Your order is marked "Pre-order confirmed" and reserves your copy. As soon as fulfilment starts we move it to Processing and you are notified.', sort: 2, active: true },
  { id: 'f3', section: 'Delivery', question: 'How long does delivery take?', answer: 'Dar es Salaam: 1-3 working days. Rest of Tanzania: 3-7 working days. International delivery is arranged by quote — contact us after ordering.', sort: 3, active: true },
  { id: 'f4', section: 'E-books', question: 'How do I read my e-book?', answer: 'After payment, the title appears in My Library instantly. You read in the secure in-browser reader on any device — no unprotected PDF downloads.', sort: 4, active: true },
  { id: 'f5', section: 'Refunds', question: 'What is your refund policy?', answer: 'Physical books can be refunded within 7 days if damaged or not as described. E-books are non-refundable once delivered, except where required by law.', sort: 5, active: true },
  { id: 'f6', section: 'Account', question: 'What if I lose access to my account?', answer: 'Use the "Forgot password" link to reset your password. Orders remain linked to your email address for support to help you recover access.', sort: 6, active: true },
];

async function fetchFaqs(): Promise<FaqRow[]> {
  if (!isSupabaseConfigured()) return FALLBACK_FAQS;
  const { data, error } = await requireSupabase()
    .from('faqs')
    .select('*')
    .eq('active', true)
    .order('sort', { ascending: true });
  if (error || !data || data.length === 0) return FALLBACK_FAQS;
  return data.map((r) => ({
    id: String(r.id),
    section: String(r.section),
    question: String(r.question),
    answer: String(r.answer),
    sort: Number(r.sort),
    active: Boolean(r.active),
  }));
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="panel panel-pad" style={{ padding: 'var(--space-4)' }}>
      <button className="row-between" style={{ width: '100%', background: 'none', border: 0, cursor: 'pointer' }} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span style={{ fontWeight: 600, textAlign: 'left' }}>{q}</span>
        <span style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform var(--duration-fast)' }}>
          <IconChevronDown size={18} />
        </span>
      </button>
      {open && (
        <p className="muted mt-3" style={{ lineHeight: 'var(--lh-relaxed)' }}>{a}</p>
      )}
    </div>
  );
}

export function FaqPage() {
  usePageMeta({ title: 'FAQ', description: 'Frequently asked questions about SNS Books payments, delivery, e-books and more.' });
  const [groups, setGroups] = useState<Record<string, FaqRow[]> | null>(null);

  useEffect(() => {
    fetchFaqs().then((faqs) => {
      const g: Record<string, FaqRow[]> = {};
      for (const f of faqs) (g[f.section] ??= []).push(f);
      setGroups(g);
    });
  }, []);

  return (
    <div className="container">
      <section className="section" style={{ paddingTop: 'var(--space-7)' }}>
        <p className="eyebrow">Help</p>
        <h1 className="page-title mt-2">FREQUENTLY ASKED QUESTIONS</h1>
        <p className="muted mt-2" style={{ maxWidth: 600 }}>
          Answers on payments, pre-orders, delivery, e-books, refunds and your account.
        </p>
      </section>

      <section className="section-block container-narrow">
        {groups === null ? (
          <Skeleton style={{ height: 260 }} />
        ) : (
          <div className="stack">
            {Object.entries(groups).map(([section, items]) => (
              <div key={section}>
                <h2 className="mb-3" style={{ fontSize: 'var(--fs-lg)', textTransform: 'uppercase' }}>{section}</h2>
                <div className="stack-sm">
                  {items.map((f) => <FaqItem key={f.id} q={f.question} a={f.answer} />)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="cta-banner mb-6">
        <div>
          <h2>Still have questions?</h2>
          <p className="collection-note">Our team is happy to help with orders, payments and reading.</p>
        </div>
        <Link to="/contact" className="btn btn-primary">Contact Support</Link>
      </section>
    </div>
  );
}