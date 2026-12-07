import { ArrowRight, BookOpen, Compass, Sparkles } from 'lucide-react';
import type { Book, Category, RecommendationResult, UserProfile } from '../types/library';
import { BookCard } from './BookCard';

interface StudentDashboardProps {
  user: UserProfile;
  books: Book[];
  categories: Category[];
  savedBookIds: string[];
  latestRecommendation: RecommendationResult | null;
  onToggleSave: (bookId: string) => void;
  onSelectBook: (book: Book, reason?: string) => void;
  onNavigateRecommender: () => void;
  onNavigateCategory: (categoryName: string) => void;
  onNavigateCatalog: () => void;
  savingId?: string | null;
}

export function StudentDashboard({
  user,
  books,
  categories,
  savedBookIds,
  latestRecommendation,
  onToggleSave,
  onSelectBook,
  onNavigateRecommender,
  onNavigateCategory,
  onNavigateCatalog,
  savingId,
}: StudentDashboardProps) {
  const availableCount = books.filter((b) => b.availability_status === 'Available').length;
  const popularBooks = [...books].sort((a, b) => b.rating - a.rating).slice(0, 4);
  const recentBooks = [...books]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 4);

  const aiBooks =
    latestRecommendation && latestRecommendation.recommendations.length > 0
      ? latestRecommendation.recommendations.slice(0, 4)
      : books.slice(0, 4).map((book) => ({
          book,
          reason: `Strong ${book.reading_level.toLowerCase()} resource in ${book.subject} tailored for ${user.department} coursework.`,
        }));

  return (
    <div className="space-y-8">
      {/* Welcome Hero Banner with Sunlit Library Backdrop */}
      <section className="library-backdrop relative overflow-hidden rounded-2xl border border-[#E5D5C3]">
        <div className="bg-gradient-to-r from-[#FFF8ED]/95 via-[#FFF8ED]/88 to-[#F1E3D3]/80 p-6 sm:p-8 lg:p-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#967259]">
              {user.department} · Academic Reading Portal
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-[#3E2C23] sm:text-4xl">
              Welcome back, {user.full_name}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#5C4033] sm:text-base">
              Explore curated academic books, discover personalized AI recommendations grounded in our
              library collection, and organize your semester reading list.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onNavigateRecommender}
                className="inline-flex items-center gap-2 rounded-xl bg-[#5C4033] px-5 py-2.5 text-sm font-semibold text-[#FFF8ED] transition-colors hover:bg-[#4A3329] whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4 text-[#C8A27A]" />
                <span>Get AI Recommendations</span>
              </button>
              <button
                type="button"
                onClick={onNavigateCatalog}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5D5C3] bg-[#FAF6EF] px-4 py-2.5 text-sm font-semibold text-[#5C4033] transition-colors hover:bg-[#F1E3D3] whitespace-nowrap"
              >
                <span>Browse Full Catalog</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Library Metric Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Library Overview">
        <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-5">
          <span className="text-xs font-medium text-[#806B5B]">Catalog Volumes</span>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#5C4033]">
            {books.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-5">
          <span className="text-xs font-medium text-[#806B5B]">Available Now</span>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#5C4033]">
            {availableCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-5">
          <span className="text-xs font-medium text-[#806B5B]">Saved Reading List</span>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#C8A27A]">
            {savedBookIds.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-5">
          <span className="text-xs font-medium text-[#806B5B]">Subject Categories</span>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#5C4033]">
            {categories.length}
          </p>
        </div>
      </section>

      {/* AI-Recommended Books */}
      <section aria-labelledby="ai-picks-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="ai-picks-heading" className="font-display text-2xl font-bold text-[#5C4033]">
              {latestRecommendation ? 'Your Latest AI Recommendations' : 'AI-Curated Starter Picks'}
            </h2>
            <p className="mt-1 text-sm text-[#806B5B]">
              {latestRecommendation
                ? latestRecommendation.summary
                : 'Representative selections across core college disciplines. Customize with your exact coursework.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateRecommender}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#967259] hover:text-[#5C4033] whitespace-nowrap"
          >
            <span>Customize Preferences</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {aiBooks.map(({ book, reason }) => (
            <BookCard
              key={`ai-${book.id}`}
              book={book}
              reason={reason}
              isSaved={savedBookIds.includes(book.id)}
              onToggleSave={onToggleSave}
              onSelectBook={onSelectBook}
              savingId={savingId}
            />
          ))}
        </div>
      </section>

      {/* Book Categories Quick-Browse */}
      <section aria-labelledby="categories-heading">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 id="categories-heading" className="font-display text-2xl font-bold text-[#5C4033]">
              Academic Categories
            </h2>
            <p className="mt-1 text-sm text-[#806B5B]">
              Jump directly to curated shelves across university disciplines.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {categories.map((cat) => {
            const count = books.filter(
              (b) => b.category.toLowerCase() === cat.name.toLowerCase()
            ).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onNavigateCategory(cat.name)}
                className="group flex items-start justify-between gap-3 rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-4 text-left transition-all duration-150 hover:border-[#C8A27A] hover:bg-[#F1E3D3]/60"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Compass className="h-4 w-4 shrink-0 text-[#967259]" />
                    <h3 className="font-display text-base font-semibold text-[#5C4033] truncate">
                      {cat.name}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#806B5B] line-clamp-2">
                    {cat.description}
                  </p>
                </div>
                <span className="font-mono-tabular shrink-0 text-xs font-semibold text-[#967259]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Popular Books */}
      <section aria-labelledby="popular-books-heading">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 id="popular-books-heading" className="font-display text-2xl font-bold text-[#5C4033]">
              Popular Books
            </h2>
            <p className="mt-1 text-sm text-[#806B5B]">
              Highest-rated titles trusted by students and faculty across departments.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateCatalog}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#967259] hover:text-[#5C4033] whitespace-nowrap"
          >
            <span>View All</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {popularBooks.map((book) => (
            <BookCard
              key={`pop-${book.id}`}
              book={book}
              isSaved={savedBookIds.includes(book.id)}
              onToggleSave={onToggleSave}
              onSelectBook={onSelectBook}
              savingId={savingId}
            />
          ))}
        </div>
      </section>

      {/* Recently Added Books */}
      <section aria-labelledby="recent-books-heading">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 id="recent-books-heading" className="font-display text-2xl font-bold text-[#5C4033]">
              Recently Added Volumes
            </h2>
            <p className="mt-1 text-sm text-[#806B5B]">
              Newest acquisitions cataloged by the college library staff.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#806B5B]">
            <BookOpen className="h-4 w-4 text-[#967259]" />
            <span>Updated from catalog</span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {recentBooks.map((book) => (
            <BookCard
              key={`rec-${book.id}`}
              book={book}
              isSaved={savedBookIds.includes(book.id)}
              onToggleSave={onToggleSave}
              onSelectBook={onSelectBook}
              savingId={savingId}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
