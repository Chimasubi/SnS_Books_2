import type { LibraryEntry, ReadingProgress } from '@/types';
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase';
import { myEntitlements } from '@/services/orders.service';
import { getBookDetail } from '@/services/books.service';

export async function getMyLibrary(userId: string): Promise<LibraryEntry[]> {
  const entitlements = await myEntitlements(userId);
  const entries: LibraryEntry[] = [];

  for (const ent of entitlements) {
    const detail = await getBookDetail(ent.bookSlug);
    if (!detail) continue;
    const progress = await getProgressForUserBook(userId, ent.bookSlug);
    entries.push({
      entitlementId: ent.id,
      book: detail.book,
      progress,
      orderId: ent.orderId ?? '',
      grantedAt: ent.grantedAt,
    });
  }

  return entries.sort((a, b) => b.grantedAt.localeCompare(a.grantedAt));
}

export interface HistoryEntry {
  bookId: string;
  chapterId: string;
  chapterTitle: string;
  bookTitle: string;
  authorName: string;
  percentage: number;
  lastReadAt: string;
}

export async function getReadingHistory(userId: string): Promise<HistoryEntry[]> {
  const progress = await getProgressForUser(userId);
  const history: HistoryEntry[] = [];
  for (const p of progress) {
    const slug = p.bookSlug ?? p.bookId;
    const detail = await getBookDetail(slug);
    if (!detail) continue;
    history.push({
      bookId: detail.book.id,
      chapterId: p.chapterSlug ?? p.chapterId,
      chapterTitle: p.chapterSlug ?? p.chapterId,
      bookTitle: detail.book.title,
      authorName: detail.book.author?.name ?? '',
      percentage: p.percentage,
      lastReadAt: p.lastReadAt,
    });
  }
  return history;
}

async function getProgressForUserBook(userId: string, bookSlug: string): Promise<ReadingProgress | null> {
  if (isSupabaseConfigured()) {
    const { data, error } = await requireSupabase()
      .from('reading_progress')
      .select('*')
      .eq('user_id', userId)
      .eq('book_slug', bookSlug)
      .maybeSingle();
    if (error || !data) return null;
    return {
      userId,
      bookId: bookSlug,
      chapterId: String(data.chapter_slug),
      position: Number(data.position),
      percentage: Number(data.percentage),
      lastReadAt: String(data.last_read_at),
      bookSlug,
      chapterSlug: String(data.chapter_slug),
    };
  }
  try {
    const raw = localStorage.getItem('sns.books.reading.' + userId);
    const cached = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    if (!cached) return null;
    const cachedBookSlug = String(cached.bookSlug ?? cached.bookId ?? '');
    if (cachedBookSlug === bookSlug) {
      return {
        userId,
        bookId: bookSlug,
        chapterId: String(cached.chapterSlug ?? cached.chapterId ?? ''),
        position: Number(cached.position ?? 0),
        percentage: Number(cached.percentage ?? 0),
        lastReadAt: String(cached.lastReadAt ?? new Date().toISOString()),
        bookSlug,
        chapterSlug: String(cached.chapterSlug ?? cached.chapterId ?? ''),
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function getProgressForUser(userId: string): Promise<ReadingProgress[]> {
  if (isSupabaseConfigured()) {
    const { data, error } = await requireSupabase()
      .from('reading_progress')
      .select('*')
      .eq('user_id', userId)
      .order('last_read_at', { ascending: false });
    if (error) return [];
    return (data ?? []).map((r) => ({
      userId,
      bookId: String(r.book_slug),
      chapterId: String(r.chapter_slug),
      position: Number(r.position),
      percentage: Number(r.percentage),
      lastReadAt: String(r.last_read_at),
      bookSlug: String(r.book_slug),
      chapterSlug: String(r.chapter_slug),
    }));
  }
  // Demo: single-cache implementation retains the current behavior.
  try {
    const raw = localStorage.getItem('sns.books.reading.' + userId);
    const cached = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    if (!cached) return [];
    const bookSlug = String(cached.bookSlug ?? cached.bookId ?? '');
    return [{
      userId,
      bookId: bookSlug,
      chapterId: String(cached.chapterSlug ?? cached.chapterId ?? ''),
      position: Number(cached.position ?? 0),
      percentage: Number(cached.percentage ?? 0),
      lastReadAt: String(cached.lastReadAt ?? new Date().toISOString()),
      bookSlug,
      chapterSlug: String(cached.chapterSlug ?? cached.chapterId ?? ''),
    }];
  } catch {
    return [];
  }
}

export async function saveReadingProgress(data: Omit<ReadingProgress, 'lastReadAt'>): Promise<void> {
  if (isSupabaseConfigured()) {
    const sb = requireSupabase();
    await sb.from('reading_progress').upsert(
      {
        user_id: data.userId,
        book_slug: data.bookSlug ?? data.bookId,
        chapter_slug: data.chapterSlug ?? data.chapterId,
        position: data.position,
        percentage: data.percentage,
        last_read_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,book_slug' },
    );
    return;
  }
  const ref = {
    userId: data.userId,
    bookId: data.bookId,
    bookSlug: data.bookSlug ?? data.bookId,
    chapterId: data.chapterId,
    chapterSlug: data.chapterSlug ?? data.chapterId,
    position: data.position,
    percentage: data.percentage,
    lastReadAt: new Date().toISOString(),
  };
  localStorage.setItem('sns.books.reading.' + data.userId, JSON.stringify(ref));
}