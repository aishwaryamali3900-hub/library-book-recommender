import { supabase, isSupabaseConfigured } from './supabase';
import type {
  Book,
  Category,
  RecommendationHistoryEntry,
  RecommendationInput,
  RecommendationResult,
  UserProfile,
} from '../types/library';
import { DEFAULT_CATEGORIES, SEED_BOOKS } from '../data/seedBooks';

export interface LibrarySnapshot {
  books: Book[];
  categories: Category[];
  savedBookIds: string[];
  history: RecommendationHistoryEntry[];
}

function sanitizeClientUrl(url: string, fallback: string): string {
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export async function fetchLibrarySnapshot(userId: string): Promise<LibrarySnapshot> {
  if (isSupabaseConfigured && supabase) {
    const [booksRes, catsRes, readingRes, histRes] = await Promise.all([
      supabase.from('books').select('*').order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('name', { ascending: true }),
      userId
        ? supabase.from('reading_lists').select('book_id').eq('user_id', userId)
        : Promise.resolve({ data: [], error: null }),
      userId
        ? supabase
            .from('recommendations')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(12)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (booksRes.error) {
      throw new Error(`Unable to load books from Supabase: ${booksRes.error.message}`);
    }

    const books = (booksRes.data as Book[]) ?? [];
    const categories =
      !catsRes.error && catsRes.data && catsRes.data.length > 0
        ? (catsRes.data as Category[])
        : DEFAULT_CATEGORIES;
    const savedBookIds = ((readingRes.data as Array<{ book_id: string }>) ?? []).map(
      (r) => r.book_id
    );
    const history = (histRes.data as RecommendationHistoryEntry[]) ?? [];

    return {
      books: books.length > 0 ? books : SEED_BOOKS,
      categories,
      savedBookIds,
      history,
    };
  }

  const res = await fetch(`/api/preview/state?userId=${encodeURIComponent(userId || 'preview-student')}`);
  if (!res.ok) {
    throw new Error('Failed to load library catalog from server.');
  }
  const data = (await res.json()) as {
    books: Book[];
    categories: Category[];
    savedBookIds: string[];
    recommendations: RecommendationHistoryEntry[];
  };
  return {
    books: data.books,
    categories: data.categories,
    savedBookIds: data.savedBookIds,
    history: data.recommendations,
  };
}

export async function generateBookRecommendations(
  input: RecommendationInput,
  catalog: Book[],
  userId?: string
): Promise<RecommendationResult> {
  const res = await fetch('/api/recommendations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input, catalog }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Unable to generate recommendations at this time.');
  }

  const result = (await res.json()) as RecommendationResult;

  if (userId && result.recommendations.length > 0) {
    if (isSupabaseConfigured && supabase) {
      const rows = result.recommendations.map((rec) => ({
        user_id: userId,
        book_id: rec.book.id,
        reason: rec.reason,
        suggested_topics: result.suggestedTopics,
      }));
      await supabase.from('recommendations').insert(rows);
    } else {
      await fetch('/api/preview/recommendations-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          entries: result.recommendations.map((rec) => ({
            bookId: rec.book.id,
            reason: rec.reason,
            suggestedTopics: result.suggestedTopics,
          })),
        }),
      }).catch(() => {});
    }
  }

  return result;
}

export async function toggleSavedBook(
  userId: string,
  bookId: string,
  isCurrentlySaved: boolean
): Promise<boolean> {
  if (isSupabaseConfigured && supabase) {
    if (isCurrentlySaved) {
      const { error } = await supabase
        .from('reading_lists')
        .delete()
        .eq('user_id', userId)
        .eq('book_id', bookId);
      if (error) throw new Error(error.message);
      return false;
    }
    const { error } = await supabase.from('reading_lists').insert({
      user_id: userId,
      book_id: bookId,
    });
    if (error) throw new Error(error.message);
    return true;
  }

  const res = await fetch('/api/preview/reading-list', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      bookId,
      action: isCurrentlySaved ? 'remove' : 'add',
    }),
  });
  if (!res.ok) {
    throw new Error('Could not update reading list.');
  }
  return !isCurrentlySaved;
}

export async function createBook(bookData: Omit<Book, 'id' | 'created_at'>): Promise<Book> {
  const safePayload = {
    ...bookData,
    cover_image_url: sanitizeClientUrl(
      bookData.cover_image_url,
      '/src/assets/images/cover_clean_code_1796640260224.jpg'
    ),
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.from('books').insert(safePayload).select('*').single();
    if (error) throw new Error(error.message);
    return data as Book;
  }

  const res = await fetch('/api/preview/books', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(safePayload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to add book.');
  }
  return (await res.json()) as Book;
}

export async function updateBook(id: string, updates: Partial<Book>): Promise<Book> {
  const safeUpdates = { ...updates };
  if (safeUpdates.cover_image_url !== undefined) {
    safeUpdates.cover_image_url = sanitizeClientUrl(
      safeUpdates.cover_image_url,
      '/src/assets/images/cover_clean_code_1796640260224.jpg'
    );
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('books')
      .update(safeUpdates)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as Book;
  }

  const res = await fetch(`/api/preview/books/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(safeUpdates),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to update book.');
  }
  return (await res.json()) as Book;
}

export async function deleteBook(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('books').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const res = await fetch(`/api/preview/books/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to delete book.');
  }
}

export async function createCategory(name: string, description: string): Promise<Category> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('categories')
      .insert({ name: name.trim(), description: description.trim() })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as Category;
  }

  const res = await fetch('/api/preview/categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to add category.');
  }
  return (await res.json()) as Category;
}

export async function deleteCategory(id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const res = await fetch(`/api/preview/categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to delete category.');
  }
}

export async function uploadBookCover(file: File): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase Storage is available once VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured. Select a library cover preset or paste a public HTTPS image URL instead.'
    );
  }

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP cover image.');
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Cover image must be smaller than 4 MB.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `cover-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error: uploadError } = await supabase.storage.from('book-covers').upload(fileName, file, {
    cacheControl: '3600',
    upsert: false,
  });

  if (uploadError) {
    throw new Error(`Cover upload failed: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from('book-covers').getPublicUrl(fileName);
  return data.publicUrl;
}

export async function fetchUserProfile(userId: string, fallbackEmail: string): Promise<UserProfile> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (!error && data) {
      return data as UserProfile;
    }
  }
  return {
    id: userId,
    full_name: fallbackEmail.split('@')[0] || 'Student Reader',
    email: fallbackEmail,
    department: 'Computer Science & Engineering',
    role: 'student',
  };
}
