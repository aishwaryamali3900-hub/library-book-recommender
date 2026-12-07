import { useState, type FormEvent } from 'react';
import { BookOpen, Compass, Loader2, Sparkles } from 'lucide-react';
import { DEPARTMENTS } from '../data/seedBooks';
import type {
  Book,
  Category,
  ReadingLevel,
  RecommendationHistoryEntry,
  RecommendationInput,
  RecommendationResult,
  UserProfile,
} from '../types/library';
import { BookCard } from './BookCard';

interface RecommenderViewProps {
  user: UserProfile;
  books: Book[];
  categories: Category[];
  savedBookIds: string[];
  latestResult: RecommendationResult | null;
  history: RecommendationHistoryEntry[];
  isLoading: boolean;
  error: string | null;
  onGenerate: (input: RecommendationInput) => void;
  onToggleSave: (bookId: string) => void;
  onSelectBook: (book: Book, reason?: string) => void;
  onExploreTopic: (topic: string) => void;
  savingId?: string | null;
}

const READING_LEVELS: ReadingLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

const SUBJECT_SUGGESTIONS = [
  'Machine Learning',
  'Data Structures & Algorithms',
  'Distributed Systems',
  'Linear Algebra',
  'Quantum Physics',
  'Behavioral Economics',
  'Comparative Literature',
];

export function RecommenderView({
  user,
  books,
  categories,
  savedBookIds,
  latestResult,
  history,
  isLoading,
  error,
  onGenerate,
  onToggleSave,
  onSelectBook,
  onExploreTopic,
  savingId,
}: RecommenderViewProps) {
  const [studentName, setStudentName] = useState(user.full_name || '');
  const [department, setDepartment] = useState(user.department || DEPARTMENTS[0]);
  const [subject, setSubject] = useState('Machine Learning');
  const [interests, setInterests] = useState(
    'Neural architectures, real-world distributed systems, and rigorous mathematical foundations.'
  );
  const [category, setCategory] = useState('All');
  const [readingLevel, setReadingLevel] = useState<ReadingLevel>('Intermediate');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onGenerate({
      studentName: studentName.trim(),
      department,
      subject: subject.trim(),
      interests: interests.trim(),
      category,
      readingLevel,
    });
  };

  const bookMap = new Map(books.map((b) => [b.id, b]));

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-3xl font-bold text-[#5C4033]">
          AI Book Recommendation Studio
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#806B5B]">
          Describe your academic coursework, subject focus, and reading level. Recommendations are
          generated exclusively from verified books in the college library collection.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[400px_1fr] lg:items-start">
        {/* Recommendation Preferences Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-6 shadow-[0_2px_12px_-4px_rgba(92,64,51,0.08)]"
        >
          <h2 className="font-display text-xl font-semibold text-[#5C4033]">
            Reader Preferences
          </h2>

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="rec-name" className="block text-xs font-semibold text-[#5C4033]">
                Student Name <span className="font-normal text-[#806B5B]">(Optional)</span>
              </label>
              <input
                id="rec-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g., Priya Nair"
                className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
              />
            </div>

            <div>
              <label htmlFor="rec-dept" className="block text-xs font-semibold text-[#5C4033]">
                Department / Branch
              </label>
              <select
                id="rec-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rec-subject" className="block text-xs font-semibold text-[#5C4033]">
                Academic Subject
              </label>
              <input
                id="rec-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Distributed Systems, Linear Algebra"
                className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SUBJECT_SUGGESTIONS.slice(0, 4).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setSubject(item)}
                    className="rounded-lg border border-[#E5D5C3] bg-[#FFF8ED] px-2.5 py-1 text-[11px] font-medium text-[#806B5B] transition-colors hover:border-[#967259] hover:text-[#5C4033]"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="rec-category" className="block text-xs font-semibold text-[#5C4033]">
                Preferred Book Category
              </label>
              <select
                id="rec-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
              >
                <option value="All">All Academic Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#5C4033]">Reading Level</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl bg-[#F1E3D3] p-1">
                {READING_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setReadingLevel(lvl)}
                    className={`rounded-lg py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      readingLevel === lvl
                        ? 'bg-[#5C4033] text-[#FFF8ED]'
                        : 'text-[#5C4033] hover:bg-[#FAF6EF]/60'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="rec-interests" className="block text-xs font-semibold text-[#5C4033]">
                Personal Interests & Study Goals
              </label>
              <textarea
                id="rec-interests"
                rows={3}
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
                placeholder="Mention topics, thesis ideas, exam preparation, or practical skills you want to build..."
                className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5C4033] px-5 py-3 text-sm font-semibold text-[#FFF8ED] transition-colors hover:bg-[#4A3329] disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing Library Catalog...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-[#C8A27A]" />
                  <span>Recommend Books</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Recommendations Results Column */}
        <div className="space-y-6">
          {error && (
            <div className="rounded-2xl border border-[#967259]/40 bg-[#F1E3D3] p-4 text-sm text-[#5C4033]">
              {error}
            </div>
          )}

          {isLoading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {[1, 2, 3, 4].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-96 animate-pulse rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-4"
                >
                  <div className="h-52 rounded-xl bg-[#F1E3D3]" />
                  <div className="mt-4 h-4 w-2/3 rounded bg-[#F1E3D3]" />
                  <div className="mt-2 h-3 w-1/2 rounded bg-[#F1E3D3]" />
                  <div className="mt-4 h-14 rounded bg-[#F1E3D3]" />
                </div>
              ))}
            </div>
          ) : latestResult ? (
            <div className="space-y-6">
              {/* Summary & Suggested Topics */}
              <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-[#5C4033]">
                    Recommended Library Volumes
                  </h2>
                  <span className="text-xs font-medium text-[#806B5B]">
                    {latestResult.source === 'gemini'
                      ? 'Generated with Google Gemini'
                      : 'Catalog-Matched Fallback'}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#3E2C23]">
                  {latestResult.summary}
                </p>

                {latestResult.notice && (
                  <p className="mt-3 rounded-xl border border-[#E5D5C3] bg-[#F1E3D3]/60 px-3.5 py-2 text-xs text-[#5C4033]">
                    {latestResult.notice}
                  </p>
                )}

                {latestResult.suggestedTopics.length > 0 && (
                  <div className="mt-5 border-t border-[#E5D5C3] pt-4">
                    <span className="block text-xs font-semibold text-[#806B5B]">
                      Additional Topics to Explore Next
                    </span>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {latestResult.suggestedTopics.map((topic) => (
                        <button
                          key={topic}
                          type="button"
                          onClick={() => onExploreTopic(topic)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8A27A]/60 bg-[#FFF8ED] px-3 py-1.5 text-xs font-medium text-[#5C4033] transition-colors hover:bg-[#C8A27A]/20"
                        >
                          <Compass className="h-3.5 w-3.5 text-[#967259]" />
                          <span>{topic}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Recommended Books Grid */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {latestResult.recommendations.map(({ book, reason }) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    reason={reason}
                    isSaved={savedBookIds.includes(book.id)}
                    onToggleSave={onToggleSave}
                    onSelectBook={onSelectBook}
                    savingId={savingId}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F1E3D3] text-[#5C4033]">
                <BookOpen className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-[#5C4033]">
                Ready for Your Reading Profile
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-[#806B5B]">
                Fill in your academic subject, preferred category, and reading level on the left,
                then click <strong className="text-[#5C4033]">Recommend Books</strong> to discover
                tailored titles from our collection.
              </p>
            </div>
          )}

          {/* Recent Saved History */}
          {history.length > 0 && (
            <section className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-6">
              <h3 className="font-display text-lg font-semibold text-[#5C4033]">
                Recent Recommendation History
              </h3>
              <div className="mt-4 divide-y divide-[#E5D5C3]">
                {history.slice(0, 5).map((entry) => {
                  const matched = entry.book ?? bookMap.get(entry.book_id);
                  if (!matched) return null;
                  return (
                    <div
                      key={entry.id}
                      className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectBook(matched, entry.reason)}
                          className="font-display text-sm font-semibold text-[#5C4033] hover:underline text-left"
                        >
                          {matched.title}
                        </button>
                        <p className="mt-0.5 text-xs text-[#806B5B] line-clamp-1">{entry.reason}</p>
                      </div>
                      <span className="shrink-0 text-xs text-[#967259]">{matched.category}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
