import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { usePageMeta } from '@/hooks/usePageMeta';

const LEGAL_LINKS = [
  { to: 'privacy', label: 'Privacy Policy' },
  { to: 'terms', label: 'Terms & Conditions' },
  { to: 'refunds', label: 'Refund Policy' },
  { to: 'delivery', label: 'Delivery Policy' },
  { to: 'ebooks-usage', label: 'E-book Usage Terms' },
];

function LegalShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="container">
      <section className="section" style={{ paddingTop: 'var(--space-7)' }}>
        <p className="eyebrow">Legal</p>
        <h1 className="page-title mt-2">LEGAL &amp; POLICIES</h1>
      </section>
      <div className="legal-grid">
        <aside className="legal-side">
          <nav className="legal-nav" aria-label="Legal pages">
            {LEGAL_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={`/legal/${l.to}`}
                className={({ isActive }) => `legal-link ${isActive ? 'legal-link-active' : ''}`}
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <div className="legal-content">{children}</div>
      </div>
    </div>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-5 mb-2" style={{ fontSize: 'var(--fs-lg)' }}>{children}</h2>;
}
function P({ children }: { children: React.ReactNode }) {
  return <p className="muted mt-3" style={{ lineHeight: 'var(--lh-relaxed)' }}>{children}</p>;
}
function Updated({ date = '1 September 2026' }: { date?: string }) {
  return <p className="form-note">Last updated: {date}.</p>;
}

function Privacy() {
  usePageMeta({ title: 'Privacy Policy', noindex: true });
  return (
    <div>
      <h1 className="page-title">PRIVACY POLICY</h1>
      <Updated />
      <P>This Privacy Policy explains how SNS Books (part of Simulizi na Sauti, "SNS", "we", "our") collects, uses and protects your personal information when you use our website and services at snsbooks.co.tz.</P>
      <H>Information We Collect</H>
      <P>We collect information you provide when you create an account or place an order: your name, email address, phone number, country, region, delivery address, order details and your marketing preferences. This is the minimum needed to process orders, deliver books and provide access to purchased e-books.</P>
      <H>How We Use Your Information</H>
      <P>We use your information to process and fulfil orders, manage your account and library, provide customer support, send transactional notifications about your orders, and — only if you have consented — marketing communications about new releases and offers. We never sell your personal information.</P>
      <H>Payment Information</H>
      <P>Payments are processed by our payment provider (Flutterwave). Card and mobile-money details are handled by the provider under its own security and privacy terms; we do not store full payment credentials on our servers.</P>
      <H>Data Retention & Rights</H>
      <P>We retain order records and account data for as long as needed to provide our services and meet legal obligations. You may request access to, correction of, or deletion of your personal data by contacting us at <Link to="/contact" className="orange">books@simulizinasauti.com</Link>.</P>
      <H>Contact</H>
      <P>For any privacy questions, email <span className="orange">books@simulizinasauti.com</span>.</P>
    </div>
  );
}

function Terms() {
  usePageMeta({ title: 'Terms & Conditions', noindex: true });
  return (
    <div>
      <h1 className="page-title">TERMS &amp; CONDITIONS</h1>
      <Updated />
      <P>These Terms &amp; Conditions govern your use of the SNS Books website and the purchase of physical books, e-books and other products. By creating an account or placing an order you agree to these terms.</P>
      <H>Orders & Contract</H>
      <P>An order is placed when you complete checkout and submit payment. A contract is formed only after we confirm your order with a unique order reference. We may cancel orders that are in error, out of stock or suspected of fraud, and we will refund any amount paid in such cases.</P>
      <H>Prices & Payment</H>
      <P>Prices are shown in Tanzanian Shillings (TZS) and other supported currencies at checkout. Payment must be received in full before fulfilment. For pre-orders you pay in full at the time of order and your copy is reserved.</P>
      <H>Accounts</H>
      <P>You are responsible for keeping your account credentials secure. Purchased e-books are tied to your account and must not be redistributed.</P>
      <H>Intellectual Property</H>
      <P>All content on this site, including book text, covers and branding, is the property of SNS Books. E-book content is licensed for your personal, non-commercial use and may not be copied, shared or resold.</P>
    </div>
  );
}

function Refunds() {
  usePageMeta({ title: 'Refund Policy', noindex: true });
  return (
    <div>
      <h1 className="page-title">REFUND POLICY</h1>
      <Updated />
      <H>Physical Books</H>
      <P>If your physical book arrives damaged, defective or does not match the edition ordered, contact us within 7 days of delivery at <span className="orange">books@simulizinasauti.com</span> with your order reference and photos. We will arrange a replacement or refund.</P>
      <H>E-books</H>
      <P>Because digital delivery is immediate, e-book purchases are non-refundable once your library access has been granted, except where required by consumer law (for example, if the title is unavailable or access cannot be delivered).</P>
      <H>Pre-orders</H>
      <P>You may request a full refund on a pre-order at any time before fulfilment begins. Once your order moves to processing, the standard return policy above applies.</P>
      <H>How Refunds Are Paid</H>
      <P>Refunds are issued to the original payment method where supported, or by bank transfer/mobile money otherwise, usually within 5–10 business days.</P>
    </div>
  );
}

function Delivery() {
  usePageMeta({ title: 'Delivery Policy', noindex: true });
  return (
    <div>
      <h1 className="page-title">DELIVERY POLICY</h1>
      <Updated />
      <H>Delivery Timelines (Tanzania)</H>
      <P>Dar es Salaam: 1–3 working days after dispatch. Other regions of Tanzania: 3–7 working days. Deliveries are dispatched once payment is confirmed and the order has been packed.</P>
      <H>International</H>
      <P>International delivery is arranged individually. After placing an order, contact us at <span className="orange">books@simulizinasauti.com</span> to confirm shipping costs and timelines for your country.</P>
      <H>Order Tracking</H>
      <P>Track your order at any time from <Link to="/track" className="orange">Track Order</Link> using your order reference and email. When a courier reference is added it will appear there too.</P>
      <H>E-books</H>
      <P>E-book orders are delivered instantly to your <Link to="/library" className="orange">My Library</Link> once payment is confirmed — no physical shipping applies.</P>
    </div>
  );
}

function EbookUsage() {
  usePageMeta({ title: 'E-book Usage Terms', noindex: true });
  return (
    <div>
      <h1 className="page-title">E-BOOK USAGE TERMS</h1>
      <Updated />
      <P>Purchased e-books are provided through the secure SNS Books reader and are subject to the following usage terms.</P>
      <H>Personal License</H>
      <P>Your purchase grants you a non-exclusive, non-transferable, personal licence to read the e-book on devices associated with your SNS Books account. This is a licence to read, not a transfer of copyright.</P>
      <H>What You May Do</H>
      <P>You may read the e-book in the SNS Books reader on your devices, and keep your reading progress across devices.</P>
      <H>What You May Not Do</H>
      <P>You may not copy, download, redistribute, extract, share or sell the e-book content or access credentials. Attempting to bypass the protected reader is a breach of these terms and may result in suspension of your access.</P>
      <H>Account Suspension</H>
      <P>SNS Books may revoke access to an account or digital entitlement where these terms are breached or where an account is compromised. Legitimate purchased content can be restored upon reasonable confirmation of ownership.</P>
    </div>
  );
}

export function LegalPage() {
  return (
    <LegalShell>
      <Routes>
        <Route index element={<NavigateDefault />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="terms" element={<Terms />} />
        <Route path="refunds" element={<Refunds />} />
        <Route path="delivery" element={<Delivery />} />
        <Route path="ebooks-usage" element={<EbookUsage />} />
        <Route path="*" element={<Privacy />} />
      </Routes>
    </LegalShell>
  );
}

function NavigateDefault() {
  return <Navigate to="/legal/privacy" replace />;
}