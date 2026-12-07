import { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import type { Book, Category, ReadingLevel } from '../types/library';
import { BookCard } from './BookCard';

interface CatalogViewProps {
  books: Book[];
  categories: Category[];
  savedBookIds: string[];
  initialSearch?: string;
  initialCategory?: string;
  onToggleSave: (bookId: string) => void;
  onSelectBook: (book: Book, reason?: string) => void;
  savingId?: string | null;
}

type SortMode = 'rating' | 'alpha-asc' | 'alpha-desc' | 'recent';

export function CatalogView({
  books,
  categories,
  savedBookIds,
  initialSearch = '',
  initialCategory = 'All',
  onToggleSave,
  onSelectBook,
  savingId,
}: CatalogViewProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [selectedLevel, setSelectedLevel] = useState<'All' | ReadingLevel>('All');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortBy, setSortBy] = useState<SortMode>('rating');

  const subjects = useMemo(() => {
    const unique = new Set(books.map((b) => b.subject).filter(Boolean));
    return ['All', ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = books.filter((book) => {
      if (q) {
        const match =
          book.title.toLowerCase().includes(q) ||
          book.author.toLowerCase().includes(q) ||
          book.subject.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (
        selectedCategory !== 'All' &&
        book.category.toLowerCase() !== selectedCategory.toLowerCase()
      ) {
        return false;
      }
      if (selectedSubject !== 'All' && book.subject !== selectedSubject) {
        return false;
      }
      if (selectedLevel !== 'All' && book.reading_level !== selectedLevel) {
        return false;
      }
      if (onlyAvailable && book.availability_status !== 'Available') {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'rating') {
      sorted.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === 'alpha-asc') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'alpha-desc') {
      sorted.sort((a, b) => b.title.localeCompare(a.title));
    } else {
      sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    return sorted;
  }, [books, searchQuery, selectedCategory, selectedSubject, selectedLevel, onlyAvailable, sortBy]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedSubject('All');
    setSelectedLevel('All');
    setOnlyAvailable(false);
    setSortBy('rating');
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#5C4033]">Browse Library Catalog</h1>
          <p className="mt-1 text-sm text-[#806B5B]">
            Search by title or author, filter across academic subjects and reading levels, and sort
            the collection.
          </p>
        </div>
        <span className="font-mono-tabular text-sm font-medium text-[#967259]">
          {filteredBooks.length} of {books.length} books
        </span>
      </header>

      {/* Search & Filter Controls */}
      <section className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-5">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {/* Search Input */}
          <div className="lg:col-span-2">
            <label htmlFor="catalog-search" className="block text-xs font-semibold text-[#5C4033]">
              Search Title, Author, or Subject
            </label>
            <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#967259]" />
              <input
                id="catalog-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search e.g. Kleppmann, Algorithms, Linear Algebra..."
                className="w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] py-2.5 pl-10 pr-9 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#806B5B] hover:text-[#5C4033]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Subject Filter */}
          <div>
            <label htmlFor="catalog-subject" className="block text-xs font-semibold text-[#5C4033]">
              Academic Subject
            </label>
            <select
              id="catalog-subject"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
            >
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub === 'All' ? 'All Subjects' : sub}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Order */}
          <div>
            <label htmlFor="catalog-sort" className="block text-xs font-semibold text-[#5C4033]">
              Sort Collection
            </label>
            <select
              id="catalog-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
            >
              <option value="rating">Highest Rated</option>
              <option value="alpha-asc">Title (A to Z)</option>
              <option value="alpha-desc">Title (Z to A)</option>
              <option value="recent">Recently Added</option>
            </select>
          </div>
        </div>

        {/* Category Filter Buttons */}
        <div className="mt-4 border-t border-[#E5D5C3] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedCategory === 'All'
                  ? 'bg-[#5C4033] text-[#FFF8ED]'
                  : 'border border-[#E5D5C3] bg-[#FFF8ED] text-[#5C4033] hover:bg-[#F1E3D3]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.name)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedCategory.toLowerCase() === cat.name.toLowerCase()
                    ? 'bg-[#5C4033] text-[#FFF8ED]'
                    : 'border border-[#E5D5C3] bg-[#FFF8ED] text-[#5C4033] hover:bg-[#F1E3D3]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            {/* Reading Level Segmented Control */}
            <div className="flex items-center gap-1 rounded-xl bg-[#F1E3D3] p-1">
              {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedLevel === lvl
                      ? 'bg-[#5C4033] text-[#FFF8ED]'
                      : 'text-[#5C4033] hover:bg-[#FAF6EF]/60'
                  }`}
                >
                  {lvl === 'All' ? 'All Levels' : lvl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#5C4033]">
                <input
                  type="checkbox"
                  checked={onlyAvailable}
                  onChange={(e) => setOnlyAvailable(e.target.checked)}
                  className="h-4 w-4 rounded border-[#E5D5C3] accent-[#5C4033]"
                />
                <span>Available Now Only</span>
              </label>

              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#967259] hover:text-[#5C4033]"
              >
                Reset Filters
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Grid or Empty State */}
      {filteredBooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-12 text-center">
          <BookOpen className="h-8 w-8 text-[#967259]" />
          <h2 className="mt-3 font-display text-xl font-bold text-[#5C4033]">
            No Matching Books Found
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[#806B5B]">
            Try broadening your search terms or clearing the active category and reading level
            filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 rounded-xl bg-[#5C4033] px-5 py-2.5 text-sm font-semibold text-[#FFF8ED] hover:bg-[#4A3329]"
          >
            Show Full Collection
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredBooks.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              isSaved={savedBookIds.includes(book.id)}
              onToggleSave={onToggleSave}
              onSelectBook={onSelectBook}
              savingId={savingId}
            />
          ))}
        </div>
      )}
    </div>
  );
}
