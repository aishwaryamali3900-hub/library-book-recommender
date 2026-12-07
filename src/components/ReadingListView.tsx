import { BookmarkX, BookMarked, Compass } from 'lucide-react';
import type { Book } from '../types/library';
import { BookCard } from './BookCard';

interface ReadingListViewProps {
  books: Book[];
  savedBookIds: string[];
  onToggleSave: (bookId: string) => void;
  onSelectBook: (book: Book, reason?: string) => void;
  onExploreCatalog: () => void;
  savingId?: string | null;
}

export function ReadingListView({
  books,
  savedBookIds,
  onToggleSave,
  onSelectBook,
  onExploreCatalog,
  savingId,
}: ReadingListViewProps) {
  const savedBooks = books.filter((b) => savedBookIds.includes(b.id));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#5C4033]">My Reading List</h1>
          <p className="mt-1 text-sm text-[#806B5B]">
            Your personal shelf of saved library textbooks, reference guides, and study picks.
          </p>
        </div>
        <span className="font-mono-tabular text-sm font-medium text-[#967259]">
          {savedBooks.length} saved {savedBooks.length === 1 ? 'book' : 'books'}
        </span>
      </header>

      {savedBooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F1E3D3] text-[#5C4033]">
            <BookMarked className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-[#5C4033]">
            Your Reading List Is Empty
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#806B5B]">
            Save books from the catalog or AI recommender to build your personal academic reading
            shelf across sessions.
          </p>
          <button
            type="button"
            onClick={onExploreCatalog}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#5C4033] px-5 py-2.5 text-sm font-semibold text-[#FFF8ED] transition-colors hover:bg-[#4A3329]"
          >
            <Compass className="h-4 w-4 text-[#C8A27A]" />
            <span>Explore Catalog</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {savedBooks.map((book) => (
              <div key={book.id} className="flex flex-col">
                <BookCard
                  book={book}
                  isSaved={true}
                  onToggleSave={onToggleSave}
                  onSelectBook={onSelectBook}
                  savingId={savingId}
                />
                <button
                  type="button"
                  disabled={savingId === book.id}
                  onClick={() => onToggleSave(book.id)}
                  className="mt-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#806B5B] hover:text-[#5C4033]"
                >
                  <BookmarkX className="h-3.5 w-3.5" />
                  <span>Remove from Reading List</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
