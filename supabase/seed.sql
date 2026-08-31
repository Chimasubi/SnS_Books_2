-- =====================================================================
-- SNS Books 2 — Seed data (run AFTER schema.sql)
-- =====================================================================

insert into public.coupons (code, percent_off, active)
values ('SNS10', 10, true)
on conflict (code) do nothing;

insert into public.site_settings (key, value) values
  ('announcement', '{"text": null}'::jsonb),
  ('shipping', '{"note": "Tanzania: Dar es Salaam 1-3 days, upcountry 3-7 days. International shipping quoted on request."}'::jsonb),
  ('contact', '{"email": "books@simulizinasauti.com", "phone": "+255 700 000 000"}'::jsonb),
  ('admin_email', '{"email": "books@simulizinasauti.com"}'::jsonb)
on conflict (key) do nothing;

insert into public.faqs (section, question, answer, sort) values
  ('Payments', 'Which payment methods do you accept?',
   'We accept Tanzanian mobile money (M-Pesa, Tigo Pesa, Airtel Money), Visa/Mastercard, and international cards for diaspora customers — processed securely through Flutterwave.', 1),
  ('Pre-orders', 'How does pre-order work?',
   'You pay in full at checkout. Your order is marked "Pre-order confirmed" and reserves your copy. As soon as fulfilment starts we move it to Processing and you are notified.', 2),
  ('Delivery', 'How long does delivery take?',
   'Dar es Salaam: 1-3 working days. Rest of Tanzania: 3-7 working days. International delivery is arranged by quote — contact us after ordering.', 3),
  ('E-books', 'How do I read my e-book?',
   'After payment, the title appears in My Library instantly. You read in the secure in-browser reader on any device — no unprotected PDF downloads.', 4),
  ('Refunds', 'What is your refund policy?',
   'Physical books can be refunded within 7 days if damaged or not as described. E-books are non-refundable once delivered, except where required by law.', 5),
  ('Account', 'What if I lose access to my account?',
   'Use the "Forgot password" link to reset your password. Orders remain linked to your email address for support to help you recover access.', 6)
on conflict do nothing;

insert into public.book_products
  (book_slug, book_id, title, subtitle, cover, category, status, sample_count, editions)
values
  (
    'the-first-fire', 'book-01', 'The First Fire', 'A novel of beginnings', null, 'Fiction', 'live', 1,
    '[{"type":"physical","label":"Paperback","price":15000,"currency":"TZS","stock":60,"preorder":false},
      {"type":"ebook","label":"E-book","price":8000,"currency":"TZS","stock":null,"preorder":false},
      {"type":"bundle","label":"Paperback + E-book","price":20000,"currency":"TZS","stock":60,"preorder":false}]'::jsonb
  ),
  (
    'letters-to-the-horizon', 'book-02', 'Letters to the Horizon', 'Essays on distance, belonging and dawn', null, 'Essays', 'live', 1,
    '[{"type":"physical","label":"Paperback","price":12500,"currency":"TZS","stock":40,"preorder":false},
      {"type":"ebook","label":"E-book","price":7000,"currency":"TZS","stock":null,"preorder":false},
      {"type":"bundle","label":"Paperback + E-book","price":17000,"currency":"TZS","stock":40,"preorder":false}]'::jsonb
  ),
  (
    'the-river-that-remembers', 'book-03', 'The River That Remembers', 'A story of water, memory and return', null, 'Fiction', 'live', 1,
    '[{"type":"physical","label":"Paperback","price":15000,"currency":"TZS","stock":45,"preorder":false},
      {"type":"ebook","label":"E-book","price":8000,"currency":"TZS","stock":null,"preorder":false},
      {"type":"bundle","label":"Paperback + E-book","price":20000,"currency":"TZS","stock":45,"preorder":false}]'::jsonb
  ),
  (
    'when-the-generations-sing', 'book-04', 'When the Generations Sing', 'Music, memory and the voices we inherit', null, 'Non-fiction', 'preorder', 1,
    '[{"type":"physical","label":"Paperback","price":12500,"currency":"TZS","stock":50,"preorder":true},
      {"type":"ebook","label":"E-book","price":7000,"currency":"TZS","stock":null,"preorder":false},
      {"type":"bundle","label":"Paperback + E-book","price":17000,"currency":"TZS","stock":50,"preorder":true}]'::jsonb
  ),
  (
    'the-weight-of-a-continent', 'book-05', 'The Weight of a Continent', 'Reflections from an African century', null, 'Non-fiction', 'preorder', 1,
    '[{"type":"physical","label":"Paperback","price":15000,"currency":"TZS","stock":60,"preorder":true},
      {"type":"ebook","label":"E-book","price":8000,"currency":"TZS","stock":null,"preorder":false},
      {"type":"bundle","label":"Paperback + E-book","price":20000,"currency":"TZS","stock":60,"preorder":true}]'::jsonb
  )
on conflict (book_slug) do nothing;