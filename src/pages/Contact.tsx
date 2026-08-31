import { useState } from 'react';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Reveal } from '@/components/Reveal';
import { BRAND_NAME } from '@/config/site';
import { IconMail, IconPhone, IconCheckCircle, IconGlobe, IconArrowRight } from '@/components/icons';

const EMAIL = 'books@simulizinasauti.com';
const PHONE_DISPLAY = '+255 700 000 000';
const PHONE_TEL = '+255700000000';

const CHANNELS = [
  {
    icon: IconMail,
    label: 'Email',
    value: EMAIL,
    href: `mailto:${EMAIL}`,
    body: 'Reader support, author enquiries and publishing partnerships.',
  },
  {
    icon: IconPhone,
    label: 'Phone / WhatsApp',
    value: PHONE_DISPLAY,
    href: `tel:${PHONE_TEL}`,
    body: 'Call or message the SNS Books team directly.',
  },
  {
    icon: IconGlobe,
    label: 'Social',
    value: 'Facebook · X · Instagram · YouTube',
    href: '#',
    body: 'Follow Simulizi na Sauti across social platforms.',
  },
] as const;

const SOCIAL_MOCK = [
  { label: 'Facebook', href: '#' },
  { label: 'X (Twitter)', href: '#' },
  { label: 'Instagram', href: '#' },
  { label: 'YouTube', href: '#' },
];


export function Contact() {
  usePageMeta({
    title: 'Contact SNS Books',
    description: `Get in touch with the SNS Books team and the ${BRAND_NAME} publishing platform.`,
  });
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  const reset = () => {
    setForm({ name: '', email: '', subject: '', message: '' });
    setSent(false);
  };

  return (
    <div className="container">
      <section className="section" style={{ paddingTop: 'var(--space-7)' }}>
        <Reveal>
          <p className="eyebrow">Get in touch</p>
          <h1 className="page-title mt-2">Contact SNS Books</h1>
          <p className="page-sub" style={{ maxWidth: 640 }}>
            Questions about a book, your library or a purchase — or a partnership idea for{' '}
            {BRAND_NAME} (SNS)? We would love to hear from you.
          </p>
        </Reveal>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="contact-grid">
          <div className="contact-channels stack-sm">
            {CHANNELS.map((c, i) => (
              <Reveal key={c.label} delay={Math.min(i, 3) * 60}>
                <a className="contact-channel" href={c.href} target={c.href === '#' ? undefined : '_blank'} rel="noopener noreferrer">
                  <span className="contact-channel-icon" aria-hidden="true">
                    <c.icon size={20} />
                  </span>
                  <span className="contact-channel-body">
                    <span className="contact-channel-label">{c.label}</span>
                    <span className="contact-channel-value">{c.value}</span>
                    <span className="contact-channel-note">{c.body}</span>
                  </span>
                </a>
              </Reveal>
            ))}
            <Reveal delay={220}>
              <div className="contact-channel contact-channel--social">
                <span className="contact-channel-icon" aria-hidden="true">
                  <IconGlobe size={20} />
                </span>
                <span className="contact-channel-body">
                  <span className="contact-channel-label">Follow SNS</span>
                  <span className="contact-socials">
                    {SOCIAL_MOCK.map((s) => (
                      <a key={s.label} href={s.href} className="contact-social" aria-label={s.label}>
                        {s.label}
                      </a>
                    ))}
                  </span>
                </span>
              </div>
            </Reveal>
            <Reveal delay={280}>
              <p className="contact-note">
                Contact details are placeholders until official SNS channels are confirmed.
              </p>
            </Reveal>
          </div>

          <Reveal delay={120}>
            <div className="contact-form-card">
              {sent ? (
                <div className="contact-success">
                  <span className="contact-success-icon" aria-hidden="true">
                    <IconCheckCircle size={28} />
                  </span>
                  <h2 className="mt-4">Message sent</h2>
                  <p>
                    Thank you, {form.name.trim() || 'reader'}. Your message is on its way to the
                    SNS Books team.
                  </p>
                  <button type="button" className="btn btn-outline mt-5" onClick={reset}>
                    Send another message
                  </button>
                </div>
              ) : (
                <>
                  <h2>Send us a message</h2>
                  <p className="contact-form-sub">
                    We typically reply within one working day.
                  </p>
                  <form className="contact-form" onSubmit={onSubmit}>
                    <label className="contact-field">
                      <span>Your name</span>
                      <input
                        className="input"
                        type="text"
                        name="name"
                        required
                        autoComplete="name"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                      />
                    </label>
                    <label className="contact-field">
                      <span>Email address</span>
                      <input
                        className="input"
                        type="email"
                        name="email"
                        required
                        autoComplete="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </label>
                    <label className="contact-field">
                      <span>Subject</span>
                      <input
                        className="input"
                        type="text"
                        name="subject"
                        required
                        value={form.subject}
                        onChange={(e) => setForm({ ...form, subject: e.target.value })}
                      />
                    </label>
                    <label className="contact-field">
                      <span>Message</span>
                      <textarea
                        className="textarea"
                        name="message"
                        rows={5}
                        required
                        value={form.message}
                        onChange={(e) => setForm({ ...form, message: e.target.value })}
                      />
                    </label>
                    <button type="submit" className="btn btn-primary btn-lg contact-submit">
                      Send message <IconArrowRight size={16} />
                    </button>
                  </form>
                </>
              )}
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}