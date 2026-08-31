import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { CatalogProduct, EditionType } from '@/types';
import { getBookDetail, type BookDetail } from '@/services/books.service';
import { useAuth } from '@/context/AuthContext';
import { usePageMeta } from '@/hooks/usePageMeta';
import { CoverArt } from '@/components/CoverArt';
import { BookGrid } from '@/components/BookCard';
import { Skeleton, EmptyState, Button } from '@/components/ui';
import {
  IconBookOpen,
  IconArrowRight,
  IconClock,
  IconCheck,
  IconLock,
  IconShield,
  IconDownload,
  IconMinus,
  IconPlus,
} from '@/components/icons';
import { formatMoney } from '@/lib/format';
import { estimateReadMinutes } from '@/services/reader.service';
import { getProductByBookId } from '@/services/products.service';
import { hasEntitlement } from '@/services/orders.service';
import { getAuthor } from '@/lib/store';

export function BookDetails() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [detail, setDetail] = useState<BookDetail | null>(null);
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [editionType, setEditionType] = useState<EditionType>(() => (searchParams.get('edition') as EditionType) || 'ebook');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!slug) return;
    setDetail(null);
    setProduct(null);
    setNotFound(false);
    getBookDetail(slug).then((d) => {
      if (!d) { setNotFound(true); return; }
      setDetail(d);
      return getProductByBookId(d.book.id).then(setProduct);
    });
  }, [slug]);

  usePageMeta({
    title: detail ? `${detail.book.title} · ${detail.book.eduNumber}` : undefined,
    description: detail?.book.description,
  });

  const book = detail?.book;
  const chapters = detail?.chapters ?? [];
  const author = book?.authorId ? getAuthor(book.authorId) : null;
  const edition = product?.editions.find((e) => e.type === editionType);
  const liveEditions = product?.editions.filter((e) => e.preorder || e.stock === null || (e.stock ?? 0) > 0) ?? [];

  const [owned, setOwned] = useState(false);
  useEffect(() => {
    if (!user || !book) return;
    hasEntitlement(user.id, book.slug).then(setOwned);
  }, [user, book]);

  const firstChapter = chapters[0] ?? null;
  const hasSample = book ? book.sampleCount > 0 && chapters.length > 0 : false;
  const readMinutes = chapters.reduce((sum, c) => sum + estimateReadMinutes(c.content), 0);

  const isPreorder = Boolean(edition?.preorder);
  const stockLabel = (() => {
    if (!edition) return '';
    if (edition.stock === null) return '';
    if (edition.stock === 0) return 'Out of stock';
    if (edition.stock <= 5) return `Only ${edition.stock} left`;
    return '';
  })();
  const canAddToCart = Boolean(edition) && !owned && (product?.status !== 'draft') &&
    (edition?.stock === null || (edition?.stock ?? 0) > 0);

  const qtyPlus = () => {
    if (!edition) return;
    const max = edition.stock ?? 99;
    setQuantity((q) => Math.min(q + 1, max));
  };
  const qtyMinus = () => setQuantity((q) => Math.max(1, q - 1));

  const goToCheckout = () => {
    if (!book || !edition) return;
    navigate(`/checkout/${book.id}?edition=${editionType}&qty=${quantity}`);
  };

  if (notFound) {
    return (
      <div className="container">
        <EmptyState
          title="Book not found"
          body="We couldn't find that book. It may have been unpublished or moved."
          action={<Link to="/books" className="btn btn-primary">Browse all books</Link>}
        />
      </div>
    );
  }

  if (!detail || !book) {
    return (
      <div className="container section">
        <div className="book-detail">
          <Skeleton style={{ aspectRatio: '2 / 3', borderRadius: 'var(--radius-lg)' }} />
          <div className="stack">
            <Skeleton style={{ height: 16, width: 120 }} />
            <Skeleton style={{ height: 44, width: '80%' }} />
            <Skeleton style={{ height: 20, width: '50%' }} />
            <Skeleton style={{ height: 90, width: '100%' }} />
          </div>
        </div>
      </div>
    );
  }

  const goFirstReadable = () => {
    if (owned) navigate(`/read/${book.id}`);
    else if (hasSample && firstChapter) navigate(`/read/${book.id}/${firstChapter.id}`);
  };

  return (
    <div className="container">
      <section className="section" style={{ paddingTop: 'var(--space-7)' }}>
        <div className="book-detail">
          <div className="book-detail-cover">
            <CoverArt book={book} />
            {product?.status === 'preorder' && (
              <span className="chip chip-highlight" style={{ position: 'absolute', top: 12, right: 12 }}>
                <IconClock size={12} /> Pre-order
              </span>
            )}
          </div>

          <div className="book-detail-info">
            <div className="book-detail-edition">
              {book.eduNumber}
              <span className="chip chip-highlight">
                {product?.status === 'preorder' ? 'Pre-order' : owned ? 'In Your Library' : 'Available'}
              </span>
            </div>
            <h1 className="book-detail-title">{book.title}</h1>
            <p className="book-detail-subtitle">{book.subtitle}</p>
            <p className="book-detail-author">
              by <Link to="/author">{author?.name ?? 'Frederick Bundala'}</Link>
            </p>
            <p className="book-detail-desc">{book.description}</p>

            <div className="book-detail-meta">
              <span className="chip"><IconBookOpen size={13} /> {chapters.length} chapters</span>
              <span className="chip"><IconClock size={13} /> ~{Math.max(1, Math.round(readMinutes / 5)) * 5} min</span>
              <span className="chip">{book.category}</span>
            </div>

            {/* Edition selector */}
            {liveEditions.length > 1 && (
              <div className="field mt-4">
                <label className="field-label">Choose edition</label>
                <div className="row mt-2" style={{ gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                  {liveEditions.map((e) => (
                    <button
                      key={e.type}
                      className={`chip ${e.type === editionType ? 'chip-active' : ''}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => { setEditionType(e.type); setQuantity(1); }}
                      aria-pressed={e.type === editionType}
                    >
                      {e.label} — {formatMoney(e.price, e.currency)}
                      {e.preorder && <span className="ml-1" style={{ fontSize: '0.7em' }}>pre-order</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Price + stock */}
            <div className="book-detail-price mt-4">
              {edition && (
                <>
                  <span className="book-detail-price-main">{formatMoney(edition.price, edition.currency)}</span>
                  <span className="book-detail-price-usd muted" style={{ fontSize: 'var(--fs-xs)', marginLeft: 'var(--space-2)' }}>
                    per {edition.label}
                  </span>
                </>
              )}
            </div>
            {stockLabel && (
              <p className="mt-2" style={{ fontSize: 'var(--fs-sm)', color: 'var(--sns-orange)' }}>{stockLabel}</p>
            )}
            {isPreorder && (
              <p className="mt-2 muted" style={{ fontSize: 'var(--fs-xs)' }}>
                Pre-order now. You'll be charged immediately and the book ships/activates when ready.
              </p>
            )}

            {/* Quantity for physical/bundle */}
            {edition && (edition.type === 'physical' || edition.type === 'bundle') && (
              <div className="field mt-4" style={{ maxWidth: 160 }}>
                <label className="field-label">Quantity</label>
                <div className="row mt-2" style={{ gap: 'var(--space-2)', alignItems: 'center' }}>
                  <button className="btn btn-ghost btn-sm" onClick={qtyMinus} disabled={quantity <= 1}><IconMinus size={14} /></button>
                  <span style={{ minWidth: 32, textAlign: 'center', fontWeight: 600 }}>{quantity}</span>
                  <button className="btn btn-ghost btn-sm" onClick={qtyPlus} disabled={(edition?.stock ?? 99) <= quantity}><IconPlus size={14} /></button>
                </div>
              </div>
            )}

            <div className="book-detail-actions mt-4">
              {owned ? (
                <>
                  <Button onClick={() => goFirstReadable()}>
                    <IconBookOpen size={16} /> {firstChapter ? 'Start Reading' : 'Open Book'}
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/library')}>In Your Library</Button>
                </>
              ) : canAddToCart ? (
                <>
                  <Button onClick={goToCheckout}>
                    {isPreorder ? 'Pre-order' : 'Buy'} {edition?.label} <IconArrowRight size={16} />
                  </Button>
                  {hasSample && firstChapter && (
                    <Button variant="outline" onClick={() => navigate(`/read/${book.id}/${firstChapter.id}`)}>
                      <IconBookOpen size={16} /> Read Sample
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Button disabled>{product?.status === 'preorder' ? 'Pre-order Coming Soon' : 'Unavailable'}</Button>
                  {hasSample && firstChapter && (
                    <Button variant="outline" onClick={() => navigate(`/read/${book.id}/${firstChapter.id}`)}>
                      <IconBookOpen size={16} /> Read Sample
                    </Button>
                  )}
                </>
              )}
            </div>

            {(edition?.type === 'physical' || edition?.type === 'bundle') && (
              <div className="row mt-3 muted" style={{ fontSize: 'var(--fs-xs)', gap: 'var(--space-3)' }}>
                <span className="row" style={{ gap: 4 }}>🚚 Delivery: Dar 1-3 days, upcountry 3-7 days</span>
              </div>
            )}
            <div className="row mt-2 muted" style={{ fontSize: 'var(--fs-xs)', gap: 'var(--space-3)' }}>
              <span className="row" style={{ gap: 4 }}><IconShield size={14} /> Secure payment</span>
              <span className="row" style={{ gap: 4 }}><IconLock size={14} /> {owned ? 'Entitled' : 'Instant access'}</span>
              <span className="row" style={{ gap: 4 }}><IconDownload size={14} /> Read on any device</span>
            </div>
          </div>
        </div>
      </section>

      {book.demo && (
        <section className="section-block container-narrow text-center">
          <p className="eyebrow">Demo content</p>
          <p className="mt-2 muted">
            This listing uses realistic placeholder content so the platform can be fully
            demonstrated. Final titles, covers and copy are managed through the admin.
          </p>
        </section>
      )}

      <section className="section-block" id="about">
        <h2>ABOUT THE BOOK</h2>
        {book.about.split(/\n{2,}/).map((p, i) => (
          <p key={i} className="mt-3">{p}</p>
        ))}
      </section>

      {book.whatsInside.length > 0 && (
        <section className="section-block" id="inside">
          <h2>WHAT YOU'LL DISCOVER</h2>
          <ul className="whats-inside">
            {book.whatsInside.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </section>
      )}

      <section className="section-block" id="chapters">
        <div className="row-between mb-4">
          <h2 style={{ marginBottom: 0 }}>CHAPTERS</h2>
          <span className="chip">{chapters.length} chapters</span>
        </div>
        {chapters.length === 0 ? (
          <EmptyState title="Chapters coming soon" body="The full chapter list for this book is being prepared." />
        ) : (
          <div className="chapter-list">
            {chapters.map((ch, i) => {
              const free = i < book.sampleCount;
              return (
                <button
                  key={ch.id}
                  className="chapter-row"
                  style={{ width: '100%', background: 'transparent', borderBottom: '1px solid var(--sns-border)', textAlign: 'left' }}
                  onClick={() => navigate(`/read/${book.id}/${ch.id}`)}
                >
                  <span className="chapter-row-num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="chapter-row-title">{ch.title}</span>
                  <span className="chapter-row-meta">
                    {free ? (
                      <span className="row" style={{ gap: 4 }}><IconCheck size={13} /> Free sample</span>
                    ) : (
                      <span className="row" style={{ gap: 4 }}><IconLock size={13} /> Full book</span>
                    )}
                    <IconArrowRight size={14} />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="section-block" id="author">
        <div className="row-between mb-4">
          <h2 style={{ marginBottom: 0 }}>THE AUTHOR</h2>
          <Link to="/author" className="btn btn-ghost btn-sm">Full profile <IconArrowRight size={14} /></Link>
        </div>
        <p className="muted" style={{ lineHeight: 'var(--lh-relaxed)', maxWidth: 640 }}>
          {author?.tagline ?? book.author?.tagline} · {author?.badge ?? book.author?.badge}. Explore the story behind the
          launch collection.
        </p>
      </section>

      {detail.related.length > 0 && (
        <section className="section-block" id="related">
          <div className="section-head">
            <div>
              <p className="eyebrow">Continue exploring</p>
              <h2 className="mt-2">RELATED BOOKS</h2>
            </div>
            <Link to="/books" className="btn btn-ghost">All Books <IconArrowRight size={16} /></Link>
          </div>
          <BookGrid books={detail.related} />
        </section>
      )}

      <section className="cta-banner mt-6 mb-6">
        <div>
          {owned ? (
            <>
              <h2>Pick up where you left off.</h2>
              <p className="collection-note">Continue reading {book.title} in your library.</p>
            </>
          ) : (
            <>
              <h2>Ready to read {book.title}?</h2>
              <p className="collection-note">
                {isPreorder
                  ? 'Pre-order now to reserve your copy.'
                  : 'Start with the free sample chapter, then unlock the complete book.'}
              </p>
            </>
          )}
        </div>
        {owned ? (
          <Button onClick={() => goFirstReadable()}><IconBookOpen size={16} /> Resume Reading</Button>
        ) : (
          <Button onClick={goToCheckout} disabled={!canAddToCart}>
            {isPreorder ? 'Pre-order' : 'Get'} the Complete Book <IconArrowRight size={16} />
          </Button>
        )}
      </section>
    </div>
  );
}