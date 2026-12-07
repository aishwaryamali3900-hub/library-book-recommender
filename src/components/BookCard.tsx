import { useState } from 'react';
import { Bookmark, BookmarkCheck, BookOpen, CheckCircle2, Clock, Star } from 'lucide-react';
import type { Book } from '../types/library';

interface BookCardProps {
  book: Book;
  isSaved: boolean;
  reason?: string;
  onToggleSave: (bookId: string) => void;
  onSelectBook: (book: Book, reason?: string) => void;
  savingId?: string | null;
}

export function BookCard({
  book,
  isSaved,
  reason,
  onToggleSave,
  onSelectBook,
  savingId,
}: BookCardProps) {
  const [imgError, setImgError] = useState(false);
  const isAvailable = book.availability_status === 'Available';
  const isBusy = savingId === book.id;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-4 shadow-[0_2px_12px_-4px_rgba(92,64,51,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(92,64,51,0.2)]">
      <div>
        {/* Book Cover Container */}
        <button
          type="button"
          onClick={() => onSelectBook(book, reason)}
          className="relative mb-4 block w-full overflow-hidden rounded-xl border border-[#E5D5C3] bg-[#F1E3D3] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5C4033]"
        >
          {!imgError && book.cover_image_url ? (
            <img
              src={book.cover_image_url}
              alt={`Cover of ${book.title}`}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex aspect-[4/5] w-full flex-col justify-between bg-gradient-to-br from-[#F1E3D3] via-[#FAF6EF] to-[#E5D5C3] p-5 text-[#3E2C23]">
              <span className="text-xs font-medium text-[#806B5B]">{book.category}</span>
              <div>
                <BookOpen className="mb-3 h-7 w-7 text-[#5C4033]" />
                <p className="font-display text-lg font-semibold leading-snug text-[#5C4033] line-clamp-3">
                  {book.title}
                </p>
              </div>
              <span className="text-xs text-[#967259]">{book.author}</span>
            </div>
          )}
        </button>

        {/* Unboxed Clean Typographic Metadata */}
        <div className="mb-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#806B5B]">
          <span className="font-medium text-[#967259]">{book.category}</span>
          <span aria-hidden="true">·</span>
          <span>{book.reading_level}</span>
        </div>

        {/* Title & Author */}
        <h3 className="font-display text-lg font-semibold leading-snug text-[#5C4033] line-clamp-2">
          <button
            type="button"
            onClick={() => onSelectBook(book, reason)}
            className="text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5C4033]"
          >
            {book.title}
          </button>
        </h3>
        <p className="mt-1 text-sm font-medium text-[#967259] line-clamp-1">{book.author}</p>
        <p className="mt-1 text-xs text-[#806B5B] line-clamp-1">Subject: {book.subject}</p>

        {/* Rating & Availability Row */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5D5C3]/80 pt-3 text-xs">
          <div className="flex items-center gap-1" aria-label={`Rated ${book.rating} out of 5`}>
            <Star className="h-3.5 w-3.5 fill-[#C8A27A] text-[#C8A27A]" />
            <span className="font-mono-tabular font-medium text-[#3E2C23]">
              {book.rating.toFixed(1)}
            </span>
          </div>

          <div
            className={`flex items-center gap-1 font-medium ${
              isAvailable ? 'text-[#5C4033]' : 'text-[#967259]'
            }`}
          >
            {isAvailable ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-[#5C4033]" />
            ) : (
              <Clock className="h-3.5 w-3.5 text-[#967259]" />
            )}
            <span className="whitespace-nowrap">{book.availability_status}</span>
          </div>
        </div>

        {/* Description or Recommendation Reason */}
        {reason ? (
          <div className="mt-3 rounded-xl border border-[#E5D5C3] bg-[#F1E3D3]/60 p-3 text-xs leading-relaxed text-[#3E2C23]">
            <span className="block font-semibold text-[#5C4033]">Why it fits your request</span>
            <p className="mt-1 text-[#3E2C23] line-clamp-3">{reason}</p>
          </div>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-[#806B5B] line-clamp-2">
            {book.description}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="mt-4 flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onSelectBook(book, reason)}
          className="flex-1 rounded-xl bg-[#5C4033] px-3.5 py-2.5 text-xs font-semibold text-[#FFF8ED] transition-colors duration-150 hover:bg-[#4A3329] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5C4033] whitespace-nowrap"
        >
          View Details
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onToggleSave(book.id)}
          aria-label={isSaved ? `Remove ${book.title} from reading list` : `Save ${book.title} to reading list`}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5C4033] whitespace-nowrap ${
            isSaved
              ? 'border-[#C8A27A] bg-[#C8A27A]/25 text-[#3E2C23] hover:bg-[#C8A27A]/40'
              : 'border-[#E5D5C3] bg-[#FFF8ED] text-[#5C4033] hover:bg-[#F1E3D3]'
          }`}
        >
          {isSaved ? (
            <>
              <BookmarkCheck className="h-4 w-4 text-[#5C4033]" />
              <span>Saved</span>
            </>
          ) : (
            <>
              <Bookmark className="h-4 w-4 text-[#967259]" />
              <span>Save</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
