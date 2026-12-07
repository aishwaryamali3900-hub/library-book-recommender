import { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, BookOpen, CheckCircle2, Clock, Star, X } from 'lucide-react';
import type { Book } from '../types/library';

interface BookDetailModalProps {
  book: Book | null;
  reason?: string;
  isSaved: boolean;
  onClose: () => void;
  onToggleSave: (bookId: string) => void;
}

export function BookDetailModal({
  book,
  reason,
  isSaved,
  onClose,
  onToggleSave,
}: BookDetailModalProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [book?.id]);

  useEffect(() => {
    if (!book) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [book, onClose]);

  if (!book) return null;
  const isAvailable = book.availability_status === 'Available';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2C23]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-6 shadow-2xl md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close book details"
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5D5C3] bg-[#FFF8ED] text-[#5C4033] transition-colors hover:bg-[#F1E3D3]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid gap-6 md:grid-cols-[200px_1fr]">
          <div className="overflow-hidden rounded-xl border border-[#E5D5C3] bg-[#F1E3D3]">
            {!imgError && book.cover_image_url ? (
              <img
                src={book.cover_image_url}
                alt={`Cover of ${book.title}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="aspect-[3/4] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[3/4] w-full flex-col justify-between bg-gradient-to-br from-[#F1E3D3] to-[#E5D5C3] p-4">
                <BookOpen className="h-7 w-7 text-[#5C4033]" />
                <p className="font-display text-base font-semibold text-[#5C4033]">{book.title}</p>
              </div>
            )}
          </div>

          <div className="pr-8">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#806B5B]">
              <span className="font-semibold text-[#967259]">{book.category}</span>
              <span aria-hidden="true">·</span>
              <span>{book.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{book.reading_level} Level</span>
            </div>

            <h2
              id="book-modal-title"
              className="mt-2 font-display text-2xl font-bold leading-tight text-[#5C4033]"
            >
              {book.title}
            </h2>
            <p className="mt-1 text-base font-medium text-[#967259]">by {book.author}</p>

            <div className="mt-4 flex flex-wrap items-center gap-6 border-y border-[#E5D5C3] py-3 text-sm">
              <div className="flex items-center gap-1.5">
                <Star className="h-4 w-4 fill-[#C8A27A] text-[#C8A27A]" />
                <span className="font-mono-tabular font-semibold text-[#3E2C23]">
                  {book.rating.toFixed(1)}
                </span>
                <span className="text-xs text-[#806B5B]">/ 5.0</span>
              </div>

              <div className="flex items-center gap-1.5 font-medium text-[#3E2C23]">
                {isAvailable ? (
                  <CheckCircle2 className="h-4 w-4 text-[#5C4033]" />
                ) : (
                  <Clock className="h-4 w-4 text-[#967259]" />
                )}
                <span>{book.availability_status}</span>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-[#806B5B]">
                  Synopsis & Academic Scope
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#3E2C23]">{book.description}</p>
              </div>

              {reason && (
                <div className="rounded-xl border border-[#E5D5C3] bg-[#F1E3D3]/65 p-4">
                  <h3 className="text-xs font-semibold text-[#5C4033]">
                    Personalized Recommendation Rationale
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#3E2C23]">{reason}</p>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onToggleSave(book.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors ${
                  isSaved
                    ? 'border border-[#C8A27A] bg-[#C8A27A]/25 text-[#3E2C23] hover:bg-[#C8A27A]/40'
                    : 'bg-[#5C4033] text-[#FFF8ED] hover:bg-[#4A3329]'
                }`}
              >
                {isSaved ? (
                  <>
                    <BookmarkCheck className="h-4 w-4" />
                    <span>Remove from Reading List</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" />
                    <span>Add to My Reading List</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E5D5C3] bg-[#FFF8ED] px-4 py-2.5 text-sm font-medium text-[#5C4033] transition-colors hover:bg-[#F1E3D3]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
