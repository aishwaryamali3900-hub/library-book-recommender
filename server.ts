import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';
import type {
  Book,
  Category,
  RecommendationInput,
  RecommendationHistoryEntry,
  UserRole,
} from './src/types/library.ts';
import { DEFAULT_CATEGORIES, SEED_BOOKS } from './src/data/seedBooks.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '2mb' }));

// ---------------------------------------------------------------------------
// Gemini AI Client (Server-Side Only)
// ---------------------------------------------------------------------------
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// ---------------------------------------------------------------------------
// Input & URL Safety Helpers
// ---------------------------------------------------------------------------
function sanitizeSafeUrl(rawUrl: unknown, fallbackUrl: string): string {
  if (typeof rawUrl !== 'string') return fallbackUrl;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallbackUrl;
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return fallbackUrl;
  }
  return fallbackUrl;
}

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

// ---------------------------------------------------------------------------
// Preview / Local Persistence Store (Used when Supabase env vars are unset)
// ---------------------------------------------------------------------------
interface PreviewUserSession {
  id: string;
  full_name: string;
  email: string;
  department: string;
  role: UserRole;
  created_at: string;
}

interface PreviewStore {
  books: Book[];
  categories: Category[];
  readingLists: Record<string, string[]>;
  recommendations: RecommendationHistoryEntry[];
  users: PreviewUserSession[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'library-preview.json');

function readPreviewStore(): PreviewStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PreviewStore>;
      return {
        books: Array.isArray(parsed.books) && parsed.books.length > 0 ? parsed.books : SEED_BOOKS,
        categories:
          Array.isArray(parsed.categories) && parsed.categories.length > 0
            ? parsed.categories
            : DEFAULT_CATEGORIES,
        readingLists: parsed.readingLists ?? {},
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
        users: Array.isArray(parsed.users) ? parsed.users : [],
      };
    }
  } catch (err) {
    console.error('Failed to read preview store, using defaults:', err);
  }
  return {
    books: [...SEED_BOOKS],
    categories: [...DEFAULT_CATEGORIES],
    readingLists: {},
    recommendations: [],
    users: [],
  };
}

function writePreviewStore(store: PreviewStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist preview store:', err);
  }
}

// ---------------------------------------------------------------------------
// Catalog-Grounded Fallback Recommender (when Gemini is unavailable)
// ---------------------------------------------------------------------------
function buildFallbackRecommendations(input: RecommendationInput, catalog: Book[]) {
  const queryTerms = [input.subject, input.interests, input.department, input.category]
    .join(' ')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);

  const scored = catalog.map((book) => {
    let score = 0;
    const haystack = `${book.title} ${book.subject} ${book.category} ${book.description}`.toLowerCase();

    if (input.category && input.category !== 'All' && book.category.toLowerCase() === input.category.toLowerCase()) {
      score += 5;
    }
    if (book.reading_level === input.readingLevel) {
      score += 4;
    }
    if (book.availability_status === 'Available') {
      score += 1.5;
    }
    for (const term of queryTerms) {
      if (haystack.includes(term)) {
        score += 2;
      }
    }
    score += book.rating * 0.4;
    return { book, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 4);

  const recommendations = top.map(({ book }) => {
    const levelMatch =
      book.reading_level === input.readingLevel
        ? `matches your ${input.readingLevel.toLowerCase()} reading level`
        : `offers valuable ${book.reading_level.toLowerCase()}-level depth`;
    const subjectFocus = input.subject ? `for ${input.subject}` : `in ${book.category}`;
    const interestNote = input.interests
      ? ` and aligns closely with your focus on ${input.interests.slice(0, 70)}`
      : '';
    const availabilityNote =
      book.availability_status === 'Available'
        ? 'Currently available in the library collection.'
        : 'Currently borrowed — consider adding to your reading list to track its return.';

    return {
      book,
      reason: `Recommended ${subjectFocus}: "${book.title}" covers ${book.subject}, ${levelMatch}${interestNote}. ${availabilityNote}`,
    };
  });

  const topicCandidates = [
    input.subject || '',
    `${input.category !== 'All' ? input.category : 'Interdisciplinary'} Research Methods`,
    'Applied Case Studies & Problem Sets',
    'Foundational Theory & Peer-Reviewed Texts',
    'Cross-Disciplinary Seminar Readings',
  ]
    .map((t) => t.trim())
    .filter(Boolean);

  return {
    summary: `Curated ${recommendations.length} volumes from the college library catalog tailored to ${
      input.department || 'your studies'
    } at the ${input.readingLevel} level.`,
    recommendations,
    suggestedTopics: Array.from(new Set(topicCandidates)).slice(0, 4),
  };
}

// ---------------------------------------------------------------------------
// API Route: AI Book Recommendations (Google Gemini API)
// ---------------------------------------------------------------------------
app.post('/api/recommendations', async (req, res) => {
  try {
    const body = req.body as {
      input?: Partial<RecommendationInput>;
      catalog?: Book[];
    };

    const rawInput = body?.input ?? {};
    const input: RecommendationInput = {
      studentName: cleanText(rawInput.studentName, 80),
      department: cleanText(rawInput.department, 120) || 'Computer Science & Engineering',
      subject: cleanText(rawInput.subject, 120),
      interests: cleanText(rawInput.interests, 500),
      category: cleanText(rawInput.category, 80) || 'All',
      readingLevel:
        rawInput.readingLevel === 'Beginner' ||
        rawInput.readingLevel === 'Intermediate' ||
        rawInput.readingLevel === 'Advanced'
          ? rawInput.readingLevel
          : 'Intermediate',
    };

    const store = readPreviewStore();
    const catalog = Array.isArray(body?.catalog) && body.catalog.length > 0 ? body.catalog : store.books;

    if (catalog.length === 0) {
      res.status(400).json({ error: 'The library catalog has no books available to recommend.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      const fallback = buildFallbackRecommendations(input, catalog);
      res.json({
        source: 'fallback',
        notice:
          'Gemini API key is not configured on the server; recommendations were matched directly from the library catalog.',
        ...fallback,
        createdAt: new Date().toISOString(),
      });
      return;
    }

    const compactCatalog = catalog.map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      subject: b.subject,
      category: b.category,
      reading_level: b.reading_level,
      rating: b.rating,
      availability_status: b.availability_status,
      description: b.description.slice(0, 220),
    }));

    const prompt = [
      'You are an expert college research librarian.',
      'Select 3 to 5 books ONLY from the provided library_catalog JSON list below that best help this student.',
      'CRITICAL RULES:',
      '1. Never invent, rename, or fabricate book IDs, titles, authors, or availability statuses. Every recommendedBook.bookId MUST exactly match an "id" in library_catalog.',
      '2. Prefer books matching the student reading level, academic subject, department, preferred category, and personal interests, while keeping a balanced scholarly mix.',
      '3. For each book, write a concise 2-sentence explanation of why it suits the student, referencing their subject/interests and noting whether it is currently Available or Borrowed.',
      '4. Suggest 4 related academic topics to explore next.',
      '',
      `Student Profile: ${JSON.stringify(input)}`,
      `library_catalog: ${JSON.stringify(compactCatalog)}`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an academic librarian assistant. Return strictly valid JSON matching the schema and only reference exact bookId values from library_catalog.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'A 1-2 sentence personalized overview for the student.',
            },
            recommendedBooks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  bookId: {
                    type: Type.STRING,
                    description: 'Exact UUID or ID of a book from library_catalog.',
                  },
                  reason: {
                    type: Type.STRING,
                    description: 'Why this book is recommended for this student.',
                  },
                },
                required: ['bookId', 'reason'],
              },
            },
            suggestedTopics: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 5 related academic topics the student can explore next.',
            },
          },
          required: ['summary', 'recommendedBooks', 'suggestedTopics'],
        },
      },
    });

    const parsedText = (response.text ?? '').trim();
    const parsed = JSON.parse(parsedText) as {
      summary?: string;
      recommendedBooks?: Array<{ bookId: string; reason: string }>;
      suggestedTopics?: string[];
    };

    const catalogMap = new Map(catalog.map((b) => [b.id, b]));
    const seenIds = new Set<string>();
    const verifiedRecommendations: Array<{ book: Book; reason: string }> = [];

    for (const item of parsed.recommendedBooks ?? []) {
      const matchedBook = catalogMap.get(item.bookId);
      if (matchedBook && !seenIds.has(matchedBook.id)) {
        seenIds.add(matchedBook.id);
        verifiedRecommendations.push({
          book: matchedBook,
          reason: cleanText(item.reason, 420) || `Matched to your interest in ${matchedBook.subject}.`,
        });
      }
    }

    if (verifiedRecommendations.length === 0) {
      const fallback = buildFallbackRecommendations(input, catalog);
      res.json({
        source: 'fallback',
        notice: 'Catalog-matched fallback was used because the AI response did not match catalog entries.',
        ...fallback,
        createdAt: new Date().toISOString(),
      });
      return;
    }

    res.json({
      source: 'gemini',
      summary:
        cleanText(parsed.summary, 320) ||
        `Personalized recommendations for ${input.studentName || input.department}.`,
      recommendations: verifiedRecommendations,
      suggestedTopics: (parsed.suggestedTopics ?? []).slice(0, 5).map((t) => cleanText(t, 80)).filter(Boolean),
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Gemini recommendation error:', err);
    const body = req.body as { input?: Partial<RecommendationInput>; catalog?: Book[] };
    const store = readPreviewStore();
    const catalog = Array.isArray(body?.catalog) && body.catalog.length > 0 ? body.catalog : store.books;
    const rawInput = body?.input ?? {};
    const fallbackInput: RecommendationInput = {
      studentName: cleanText(rawInput.studentName, 80),
      department: cleanText(rawInput.department, 120) || 'General Studies',
      subject: cleanText(rawInput.subject, 120),
      interests: cleanText(rawInput.interests, 500),
      category: cleanText(rawInput.category, 80) || 'All',
      readingLevel:
        rawInput.readingLevel === 'Beginner' ||
        rawInput.readingLevel === 'Intermediate' ||
        rawInput.readingLevel === 'Advanced'
          ? rawInput.readingLevel
          : 'Intermediate',
    };
    const fallback = buildFallbackRecommendations(fallbackInput, catalog);
    res.json({
      source: 'fallback',
      notice:
        'Gemini AI service encountered a temporary error; showing catalog-matched recommendations instead.',
      ...fallback,
      createdAt: new Date().toISOString(),
    });
  }
});

// ---------------------------------------------------------------------------
// API Routes: Local Preview Persistence (used when Supabase is not configured)
// ---------------------------------------------------------------------------
app.get('/api/preview/state', (req, res) => {
  const userId = cleanText(req.query.userId, 80) || 'preview-student';
  const store = readPreviewStore();
  const savedBookIds = store.readingLists[userId] ?? [];
  const history = store.recommendations.filter((r) => r.user_id === userId).slice(0, 12);
  res.json({
    books: store.books,
    categories: store.categories,
    savedBookIds,
    recommendations: history,
  });
});

app.post('/api/preview/books', (req, res) => {
  const store = readPreviewStore();
  const body = req.body as Partial<Book>;
  const title = cleanText(body.title, 180);
  const author = cleanText(body.author, 140);
  const subject = cleanText(body.subject, 120);
  const category = cleanText(body.category, 80);
  const description = cleanText(body.description, 1000);

  if (!title || !author || !subject || !category) {
    res.status(400).json({ error: 'Title, author, subject, and category are required.' });
    return;
  }

  const readingLevel =
    body.reading_level === 'Beginner' ||
    body.reading_level === 'Intermediate' ||
    body.reading_level === 'Advanced'
      ? body.reading_level
      : 'Intermediate';

  const availabilityStatus =
    body.availability_status === 'Currently Borrowed' ? 'Currently Borrowed' : 'Available';

  const parsedRating = Number(body.rating);
  const rating = Number.isFinite(parsedRating) ? Math.min(5, Math.max(1, Math.round(parsedRating * 10) / 10)) : 4.5;

  const newBook: Book = {
    id: crypto.randomUUID(),
    title,
    author,
    description: description || `Academic volume on ${subject} in ${category}.`,
    subject,
    category,
    reading_level: readingLevel,
    cover_image_url: sanitizeSafeUrl(
      body.cover_image_url,
      '/src/assets/images/cover_clean_code_1796640260224.jpg'
    ),
    rating,
    availability_status: availabilityStatus,
    created_at: new Date().toISOString(),
  };

  store.books = [newBook, ...store.books];
  writePreviewStore(store);
  res.status(201).json(newBook);
});

app.put('/api/preview/books/:id', (req, res) => {
  const store = readPreviewStore();
  const id = cleanText(req.params.id, 80);
  const idx = store.books.findIndex((b) => b.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }

  const current = store.books[idx];
  const body = req.body as Partial<Book>;
  const parsedRating = body.rating !== undefined ? Number(body.rating) : current.rating;

  const updated: Book = {
    ...current,
    title: cleanText(body.title, 180) || current.title,
    author: cleanText(body.author, 140) || current.author,
    description: body.description !== undefined ? cleanText(body.description, 1000) : current.description,
    subject: cleanText(body.subject, 120) || current.subject,
    category: cleanText(body.category, 80) || current.category,
    reading_level:
      body.reading_level === 'Beginner' ||
      body.reading_level === 'Intermediate' ||
      body.reading_level === 'Advanced'
        ? body.reading_level
        : current.reading_level,
    cover_image_url:
      body.cover_image_url !== undefined
        ? sanitizeSafeUrl(body.cover_image_url, current.cover_image_url)
        : current.cover_image_url,
    rating: Number.isFinite(parsedRating)
      ? Math.min(5, Math.max(1, Math.round(parsedRating * 10) / 10))
      : current.rating,
    availability_status:
      body.availability_status === 'Available' || body.availability_status === 'Currently Borrowed'
        ? body.availability_status
        : current.availability_status,
  };

  store.books[idx] = updated;
  writePreviewStore(store);
  res.json(updated);
});

app.delete('/api/preview/books/:id', (req, res) => {
  const store = readPreviewStore();
  const id = cleanText(req.params.id, 80);
  const before = store.books.length;
  store.books = store.books.filter((b) => b.id !== id);
  if (store.books.length === before) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }
  for (const uid of Object.keys(store.readingLists)) {
    store.readingLists[uid] = store.readingLists[uid].filter((bookId) => bookId !== id);
  }
  store.recommendations = store.recommendations.filter((r) => r.book_id !== id);
  writePreviewStore(store);
  res.json({ deleted: true, id });
});

app.post('/api/preview/categories', (req, res) => {
  const store = readPreviewStore();
  const name = cleanText((req.body as { name?: string })?.name, 60);
  const description = cleanText((req.body as { description?: string })?.description, 240);
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  if (store.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    res.status(409).json({ error: 'This category already exists.' });
    return;
  }
  const newCategory: Category = {
    id: crypto.randomUUID(),
    name,
    description: description || `Academic books and resources in ${name}.`,
    created_at: new Date().toISOString(),
  };
  store.categories.push(newCategory);
  writePreviewStore(store);
  res.status(201).json(newCategory);
});

app.delete('/api/preview/categories/:id', (req, res) => {
  const store = readPreviewStore();
  const id = cleanText(req.params.id, 80);
  const target = store.categories.find((c) => c.id === id);
  if (!target) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  store.categories = store.categories.filter((c) => c.id !== id);
  writePreviewStore(store);
  res.json({ deleted: true, id });
});

app.post('/api/preview/reading-list', (req, res) => {
  const store = readPreviewStore();
  const body = req.body as { userId?: string; bookId?: string; action?: 'add' | 'remove' };
  const userId = cleanText(body.userId, 80) || 'preview-student';
  const bookId = cleanText(body.bookId, 80);
  if (!bookId) {
    res.status(400).json({ error: 'Book ID is required.' });
    return;
  }
  const current = new Set(store.readingLists[userId] ?? []);
  if (body.action === 'remove') {
    current.delete(bookId);
  } else {
    current.add(bookId);
  }
  store.readingLists[userId] = Array.from(current);
  writePreviewStore(store);
  res.json({ savedBookIds: store.readingLists[userId] });
});

app.post('/api/preview/recommendations-history', (req, res) => {
  const store = readPreviewStore();
  const body = req.body as {
    userId?: string;
    entries?: Array<{ bookId: string; reason: string; suggestedTopics: string[] }>;
  };
  const userId = cleanText(body.userId, 80) || 'preview-student';
  const entries = Array.isArray(body.entries) ? body.entries : [];

  const created: RecommendationHistoryEntry[] = entries.slice(0, 6).map((entry) => ({
    id: crypto.randomUUID(),
    user_id: userId,
    book_id: cleanText(entry.bookId, 80),
    reason: cleanText(entry.reason, 420),
    suggested_topics: Array.isArray(entry.suggestedTopics)
      ? entry.suggestedTopics.slice(0, 5).map((t) => cleanText(t, 80))
      : [],
    created_at: new Date().toISOString(),
  }));

  store.recommendations = [...created, ...store.recommendations].slice(0, 40);
  writePreviewStore(store);
  res.status(201).json({ saved: created.length });
});

// ---------------------------------------------------------------------------
// Vite Dev Middleware / Production Static Serving
// ---------------------------------------------------------------------------
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Library Book Recommender server listening on http://localhost:${PORT}`);
  });
}

startServer();
