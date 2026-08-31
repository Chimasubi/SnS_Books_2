import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { BookWithAuthor } from '@/types';
import { listBooks } from '@/services/books.service';
import { usePageMeta } from '@/hooks/usePageMeta';
import { BookCard } from '@/components/BookCard';
import { Reveal } from '@/components/Reveal';
import { SkeletonBookGrid, EmptyState } from '@/components/ui';
import { IconArrowRight, IconBook, IconBookOpen, IconDownload, IconLock, IconPlay } from '@/components/icons';
import { AUTHOR_NAME, BRAND_NAME } from '@/config/site';

const FEATURES = [
  {
    icon: IconBook,
    title: '5 Powerful Books',
    body: 'The complete launch collection, with more to come.',
  },
  {
    icon: IconBookOpen,
    title: 'Digital Reading',
    body: 'A calm, comfortable reading experience on any screen.',
  },
  {
    icon: IconLock,
    title: 'Secure Library',
    body: 'Your purchases, protected and synced to your account.',
  },
  {
    icon: IconDownload,
    title: 'Offline Access',
    body: 'Download chapters and read anywhere, even offline.',
  },
];

export function Home() {
  usePageMeta({
    title: 'SNS Books — Stories. Lives. Legacies.',
    description: `Discover the books, stories and experiences of ${AUTHOR_NAME} through SNS Books.`,
  });
  const [books, setBooks] = useState<BookWithAuthor[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listBooks()
      .then(setBooks)
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="home-hero">
        <div className="container home-hero-inner">
          <div className="home-hero-copy">
            <p className="home-hero-kicker">
              <IconStar accent /> Welcome to SNS Books
            </p>
            <h1>
              Stories that inspire&nbsp;
              <span className="home-hero-em">generations.</span>
            </h1>
            <p className="home-hero-sub">
              Step into the book world of {AUTHOR_NAME} — Journalist, Entrepreneur,
              Storyteller and Author — and discover the collection from{' '}
              <span className="nowrap">{BRAND_NAME} (SNS)</span>.
            </p>
            <div className="home-hero-ctas">
              <Link to="/books" className="btn btn-primary btn-lg">
                Explore the Collection <IconArrowRight size={17} />
              </Link>
              <Link to="/about" className="btn btn-outline btn-lg">
                <span className="home-play" aria-hidden="true">
                  <IconPlay size={14} />
                </span>
                Watch Introduction
              </Link>
            </div>
          </div>

          <div className="home-hero-visual">
            <div className="portrait-wrap">
              <div className="portrait-waves" aria-hidden="true">
                <svg width="340" height="360" viewBox="0 0 340 360" fill="none">
                  <g stroke="#FF6A00" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.4">
                    <path d="M10 40 Q30 28 50 40 Q70 52 90 40" />
                    <path d="M4 74 Q26 60 48 74 Q70 88 92 74" />
                    <path d="M16 108 Q36 96 56 108 Q76 120 96 108" />
                    <path d="M270 24 Q288 14 306 24 Q324 34 342 24" />
                    <path d="M288 58 Q304 48 320 58 Q336 68 352 58" />
                  </g>
                </svg>
              </div>
              <div className="portrait">
                <img
                  src="/walker/portrait.jpg"
                  alt={`${AUTHOR_NAME} — author portrait`}
                  width={1440}
                  height={1920}
                  loading="eager"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/walker/portrait.svg';
                  }}
                />
              </div>
            </div>
            <p className="portrait-caption">
              <span className="portrait-caption-name">{AUTHOR_NAME} —</span>{' '}
              <span className="portrait-caption-role">Author &amp; Founder of {BRAND_NAME} (SNS)</span>
            </p>
          </div>
        </div>

        <div className="container">
          <Reveal>
            <div className="hero-features">
              {FEATURES.map((f) => (
                <div className="feature-item" key={f.title}>
                  <span className="feature-icon" aria-hidden="true">
                    <f.icon size={20} />
                  </span>
                  <div>
                    <p className="feature-title">{f.title}</p>
                    <p className="feature-body">{f.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section collection-section">
        <div className="container">
          <Reveal>
            <div className="collection-head">
              <div>
                <p className="eyebrow">The Collection</p>
                <h2 className="mt-2">Five Books. One Remarkable Journey.</h2>
              </div>
              <Link to="/books" className="collection-view-all">
                View all books <IconArrowRight size={16} />
              </Link>
            </div>
          </Reveal>

          {loading ? (
            <SkeletonBookGrid />
          ) : !books || books.length === 0 ? (
            <EmptyState
              title="The collection is being prepared"
              body="New titles are on their way. Check back soon."
            />
          ) : (
            <CollectionRow books={books.slice(0, 5)} />
          )}
        </div>
      </section>
    </>
  );
}

function CollectionRow({ books }: { books: BookWithAuthor[] }) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollByCard = (dir: 1 | -1) => {
    trackRef.current?.scrollBy({ left: dir * 288, behavior: 'smooth' });
  };

  return (
    <div className="collection-row-wrap">
      <div className="collection-row" ref={trackRef} role="list" aria-label="The Collection">
        {books.map((book, i) => (
          <BookCard
            key={book.id}
            book={book}
            variant="collection"
            number={String(i + 1).padStart(2, '0')}
          />
        ))}
      </div>
      <div className="collection-arrows">
        <button
          type="button"
          className="collection-arrow"
          onClick={() => scrollByCard(-1)}
          aria-label="Scroll collection left"
        >
          <IconArrowLeftIcon />
        </button>
        <button
          type="button"
          className="collection-arrow"
          onClick={() => scrollByCard(1)}
          aria-label="Scroll collection right"
        >
          <IconArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}

function IconArrowLeftIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </svg>
  );
}

function IconStar({ accent = false }: { accent?: boolean }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill={accent ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 18l-5.8 2.9 1.1-6.5L2.6 9.8l6.5-.9z" />
    </svg>
  );
}