import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '@/hooks/usePageMeta';
import { listProducts } from '@/services/products.service';
import { Skeleton, EmptyState } from '@/components/ui';
import { CoverArt } from '@/components/CoverArt';
import { formatMoney } from '@/lib/format';
import type { CatalogProduct } from '@/types';
import { getBookDetail } from '@/services/books.service';
import type { Book } from '@/types';

export function EBooks() {
  usePageMeta({ title: 'E-books', description: 'Browse and buy secure e-books from SNS Books.' });
  const [rows, setRows] = useState<{ product: CatalogProduct; book: Book | null }[] | null>(null);

  useEffect(() => {
    (async () => {
      const products = await listProducts();
      const resolved = [];
      for (const p of products) {
        const ebook = p.editions.find((e) => e.type === 'ebook');
        if (!ebook) continue;
        const detail = await getBookDetail(p.bookSlug).catch(() => null);
        resolved.push({ product: p, book: detail?.book ?? null });
      }
      setRows(resolved);
    })();
  }, []);

  return (
    <div className="container">
      <section className="section" style={{ paddingTop: 'var(--space-7)' }}>
        <p className="eyebrow">Digital titles</p>
        <h1 className="page-title mt-2">E-BOOKS</h1>
        <p className="muted mt-2" style={{ maxWidth: 600 }}>
          Secure, DRM-aware e-books delivered instantly to your My Library — read in the
          in-browser reader on any device, no unprotected downloads.
        </p>
      </section>

      <section className="section-block">
        {rows === null ? (
          <div className="book-grid">
            {[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 340 }} />)}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="No e-books yet" body="E-book editions will appear here as they're published." />
        ) : (
          <div className="book-grid">
            {rows.map(({ product, book }) => {
              const ebook = product.editions.find((e) => e.type === 'ebook')!;
              return (
                <Link
                  key={product.bookSlug}
                  to={`/books/${product.bookSlug}?edition=ebook`}
                  className="book-card"
                >
                  <div className="book-card-cover">
                    {book ? <CoverArt book={book} /> : (
                      <div className="book-cover"><span className="book-cover-empty">SNS</span></div>
                    )}
                    <span className="book-card-badge">E-BOOK</span>
                  </div>
                  <div className="book-card-body">
                    <p className="book-card-index">{product.title}</p>
                    <h3 className="book-card-title">{book?.title ?? product.title}</h3>
                    <p className="book-card-meta">{product.category}</p>
                    <p className="book-card-price">{formatMoney(ebook.price, ebook.currency)}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="cta-banner mb-6">
        <div>
          <h2>How e-books work</h2>
          <p className="collection-note">
            Sign in, pay with mobile money or card, and the title appears in My Library instantly.
          </p>
        </div>
        <Link to="/books" className="btn btn-primary">Browse All Books</Link>
      </section>
    </div>
  );
}