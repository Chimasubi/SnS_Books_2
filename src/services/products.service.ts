import type { CatalogProduct, CouponRow, ProductEdition } from '@/types';
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase';
import { db } from '@/lib/store';
import type { Book, Coupon } from '@/types';

/* ------------------------------------------------------------------ */
/* Products (catalogue commerce data)                                  */
/* ------------------------------------------------------------------ */

function mapRow(row: Record<string, unknown>): CatalogProduct {
  return {
    id: String(row.id),
    bookSlug: String(row.book_slug),
    bookId: String(row.book_id),
    title: String(row.title),
    subtitle: String(row.subtitle ?? ''),
    cover: (row.cover as string | null) ?? null,
    category: String(row.category ?? 'Fiction'),
    status: (row.status as CatalogProduct['status']) ?? 'live',
    sampleCount: Number(row.sample_count ?? 1),
    editions: (row.editions as ProductEdition[] | null) ?? [],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function demoEditionFromBook(book: Book): ProductEdition[] {
  const preorder = book.status === 'coming_soon';
  const physical: ProductEdition = {
    type: 'physical',
    label: 'Paperback',
    price: book.price.amount,
    currency: book.price.currency,
    stock: null,
    preorder,
  };
  const ebook: ProductEdition = {
    type: 'ebook',
    label: 'E-book',
    price: Math.round((book.price.amount * 3) / 5),
    currency: book.price.currency,
    stock: null,
    preorder: false,
  };
  const bundle: ProductEdition = {
    type: 'bundle',
    label: 'Paperback + E-book',
    price: book.price.amount + Math.round((book.price.amount * 3) / 5),
    currency: book.price.currency,
    stock: null,
    preorder,
  };
  return [physical, ebook, bundle];
}

function demoProductFromBook(book: Book): CatalogProduct {
  return {
    id: book.id,
    bookSlug: book.slug,
    bookId: book.id,
    title: book.title,
    subtitle: book.subtitle,
    cover: book.cover,
    category: book.category,
    status: book.status === 'draft' ? 'draft' : book.status === 'coming_soon' ? 'preorder' : 'live',
    sampleCount: book.sampleCount,
    editions: demoEditionFromBook(book),
    createdAt: book.createdAt,
    updatedAt: book.createdAt,
  };
}

export async function listProducts(): Promise<CatalogProduct[]> {
  if (isSupabaseConfigured()) {
    const { data, error } = await requireSupabase()
      .from('book_products')
      .select('*')
      .neq('status', 'draft')
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((r) => mapRow(r as Record<string, unknown>));
  }
  const books = db.read<Book>('books').filter((b) => b.status !== 'draft');
  return books.map((b) => demoProductFromBook(b));
}

export async function getProductBySlug(slug: string): Promise<CatalogProduct | null> {
  if (isSupabaseConfigured()) {
    const { data, error } = await requireSupabase()
      .from('book_products')
      .select('*')
      .eq('book_slug', slug)
      .maybeSingle();
    if (error || !data) return null;
    return mapRow(data as Record<string, unknown>);
  }
  const book = db.read<Book>('books').find((b) => b.slug === slug);
  return book ? demoProductFromBook(book) : null;
}

export async function getProductByBookId(bookId: string): Promise<CatalogProduct | null> {
  if (isSupabaseConfigured()) {
    const { data, error } = await requireSupabase()
      .from('book_products')
      .select('*')
      .eq('book_id', bookId)
      .maybeSingle();
    if (error || !data) return null;
    return mapRow(data as Record<string, unknown>);
  }
  const book = db.read<Book>('books').find((b) => b.id === bookId);
  return book ? demoProductFromBook(book) : null;
}

/** Admin: list all products including drafts. */
export async function listAllProducts(): Promise<CatalogProduct[]> {
  if (isSupabaseConfigured()) {
    const { data, error } = await requireSupabase()
      .from('book_products')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((r) => mapRow(r as Record<string, unknown>));
  }
  return db.read<Book>('books').map((b) => demoProductFromBook(b));
}

/** Admin: persist a product's commerce fields (editions, status, sample count). */
export async function updateProduct(input: {
  bookSlug: string;
  editions: ProductEdition[];
  status?: CatalogProduct['status'];
  sampleCount?: number;
}): Promise<void> {
  if (isSupabaseConfigured()) {
    const payload: Record<string, unknown> = { editions: input.editions };
    if (input.status !== undefined) payload.status = input.status;
    if (input.sampleCount !== undefined) payload.sample_count = input.sampleCount;
    const { error } = await requireSupabase()
      .from('book_products')
      .update(payload)
      .eq('book_slug', input.bookSlug);
    if (error) throw error;
    return;
  }
  // Demo store has no standalone product row; nothing to persist.
}

/* ------------------------------------------------------------------ */
/* Coupons                                                             */
/* ------------------------------------------------------------------ */

export async function validateCoupon(code: string): Promise<CouponRow | null> {
  if (isSupabaseConfigured()) {
    const { data, error } = await requireSupabase()
      .from('coupons')
      .select('*')
      .eq('code', code.trim().toUpperCase())
      .eq('active', true)
      .maybeSingle();
    if (error) return null;
    if (!data) return null;
    return {
      id: String(data.id),
      code: String(data.code),
      percentOff: Number(data.percent_off),
      active: Boolean(data.active),
    };
  }
  const coupon = db
    .read<Coupon>('coupons')
    .find((c) => c.code.toLowerCase() === code.trim().toLowerCase() && c.active);
  return coupon
    ? { id: coupon.id, code: coupon.code, percentOff: coupon.percentOff, active: coupon.active }
    : null;
}

export { demoProductFromBook };