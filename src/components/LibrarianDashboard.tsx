import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  FolderPlus,
  Loader2,
  Pencil,
  Plus,
  ShieldAlert,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { COVER_PRESETS } from '../data/seedBooks';
import { isSupabaseConfigured } from '../lib/supabase';
import { uploadBookCover } from '../lib/libraryService';
import type {
  AvailabilityStatus,
  Book,
  Category,
  ReadingLevel,
  UserProfile,
} from '../types/library';

interface LibrarianDashboardProps {
  user: UserProfile;
  books: Book[];
  categories: Category[];
  onCreateBook: (data: Omit<Book, 'id' | 'created_at'>) => Promise<void>;
  onUpdateBook: (id: string, updates: Partial<Book>) => Promise<void>;
  onDeleteBook: (id: string) => Promise<void>;
  onCreateCategory: (name: string, description: string) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onSwitchToLibrarianPreview?: () => void;
}

interface BookFormState {
  title: string;
  author: string;
  subject: string;
  category: string;
  reading_level: ReadingLevel;
  rating: string;
  availability_status: AvailabilityStatus;
  cover_image_url: string;
  description: string;
}

const EMPTY_FORM: BookFormState = {
  title: '',
  author: '',
  subject: '',
  category: 'Programming',
  reading_level: 'Intermediate',
  rating: '4.6',
  availability_status: 'Available',
  cover_image_url: COVER_PRESETS[1].url,
  description: '',
};

export function LibrarianDashboard({
  user,
  books,
  categories,
  onCreateBook,
  onUpdateBook,
  onDeleteBook,
  onCreateCategory,
  onDeleteCategory,
  onSwitchToLibrarianPreview,
}: LibrarianDashboardProps) {
  const [showBookModal, setShowBookModal] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [form, setForm] = useState<BookFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState('');

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [catSubmitting, setCatSubmitting] = useState(false);
  const [catMessage, setCatMessage] = useState<string | null>(null);

  const [busyBookId, setBusyBookId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isLibrarian = user.role === 'librarian';

  if (!isLibrarian) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F1E3D3] text-[#5C4033]">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-[#5C4033]">
          Librarian Access Required
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#806B5B]">
          Catalog management, book availability updates, and category administration are restricted to
          authenticated librarians via Row Level Security.
        </p>
        {!isSupabaseConfigured && onSwitchToLibrarianPreview ? (
          <button
            type="button"
            onClick={onSwitchToLibrarianPreview}
            className="mt-6 rounded-xl bg-[#5C4033] px-5 py-2.5 text-sm font-semibold text-[#FFF8ED] transition-colors hover:bg-[#4A3329]"
          >
            Switch to Librarian Preview Profile
          </button>
        ) : (
          <p className="mt-4 text-xs text-[#967259]">
            Ask your database administrator to assign role = &apos;librarian&apos; to your profile
            in Supabase.
          </p>
        )}
      </div>
    );
  }

  const openAddModal = () => {
    setEditingBook(null);
    setForm({
      ...EMPTY_FORM,
      category: categories[0]?.name || 'Programming',
    });
    setFormError(null);
    setShowBookModal(true);
  };

  const openEditModal = (book: Book) => {
    setEditingBook(book);
    setForm({
      title: book.title,
      author: book.author,
      subject: book.subject,
      category: book.category,
      reading_level: book.reading_level,
      rating: String(book.rating),
      availability_status: book.availability_status,
      cover_image_url: book.cover_image_url,
      description: book.description,
    });
    setFormError(null);
    setShowBookModal(true);
  };

  const handleCoverFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploadingCover(true);
    try {
      const publicUrl = await uploadBookCover(file);
      setForm((prev) => ({ ...prev, cover_image_url: publicUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Cover upload failed.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleBookSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const parsedRating = Math.min(5, Math.max(1, Number(form.rating) || 4.5));
      const payload = {
        title: form.title.trim(),
        author: form.author.trim(),
        subject: form.subject.trim(),
        category: form.category.trim(),
        reading_level: form.reading_level,
        rating: Math.round(parsedRating * 10) / 10,
        availability_status: form.availability_status,
        cover_image_url: form.cover_image_url.trim() || COVER_PRESETS[0].url,
        description: form.description.trim(),
      };

      if (editingBook) {
        await onUpdateBook(editingBook.id, payload);
      } else {
        await onCreateBook(payload);
      }
      setShowBookModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save book.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAvailability = async (book: Book) => {
    setBusyBookId(book.id);
    try {
      const nextStatus: AvailabilityStatus =
        book.availability_status === 'Available' ? 'Currently Borrowed' : 'Available';
      await onUpdateBook(book.id, { availability_status: nextStatus });
    } finally {
      setBusyBookId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyBookId(id);
    try {
      await onDeleteBook(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyBookId(null);
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCatSubmitting(true);
    setCatMessage(null);
    try {
      await onCreateCategory(newCatName.trim(), newCatDesc.trim());
      setNewCatName('');
      setNewCatDesc('');
      setCatMessage('Category added to the library catalog.');
    } catch (err) {
      setCatMessage(err instanceof Error ? err.message : 'Failed to create category.');
    } finally {
      setCatSubmitting(false);
    }
  };

  const visibleBooks = books.filter((b) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q)
    );
  });

  const availableCount = books.filter((b) => b.availability_status === 'Available').length;
  const borrowedCount = books.length - availableCount;

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#5C4033]">
            Librarian Collection Studio
          </h1>
          <p className="mt-1 text-sm text-[#806B5B]">
            Add new books, edit catalog details, toggle live circulation availability, and organize
            academic categories.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-xl bg-[#5C4033] px-5 py-2.5 text-sm font-semibold text-[#FFF8ED] transition-colors hover:bg-[#4A3329] whitespace-nowrap"
        >
          <Plus className="h-4 w-4 text-[#C8A27A]" />
          <span>Add New Book</span>
        </button>
      </header>

      {/* Summary Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-5">
          <span className="text-xs font-medium text-[#806B5B]">Total Collection</span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#5C4033]">
            {books.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-5">
          <span className="text-xs font-medium text-[#806B5B]">Available on Shelves</span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#5C4033]">
            {availableCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-5">
          <span className="text-xs font-medium text-[#806B5B]">Currently Borrowed</span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#967259]">
            {borrowedCount}
          </p>
        </div>
      </section>

      {/* Complete Book Collection Table */}
      <section className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-[#5C4033]">
            Complete Book Collection
          </h2>
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Filter catalog table..."
            aria-label="Filter catalog table"
            className="w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#3E2C23] outline-none focus:border-[#967259] sm:w-72"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5D5C3] text-xs font-semibold text-[#806B5B]">
                <th className="py-3 pr-4">Book & Author</th>
                <th className="py-3 pr-4">Category & Subject</th>
                <th className="py-3 pr-4">Level</th>
                <th className="py-3 pr-4">Rating</th>
                <th className="py-3 pr-4">Availability</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5D5C3]/70">
              {visibleBooks.map((book) => {
                const isAvailable = book.availability_status === 'Available';
                const isBusy = busyBookId === book.id;
                return (
                  <tr key={book.id} className="transition-colors hover:bg-[#F1E3D3]/45">
                    <td className="py-3.5 pr-4">
                      <p className="font-display font-semibold text-[#5C4033]">{book.title}</p>
                      <p className="text-xs text-[#967259]">{book.author}</p>
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-medium text-[#3E2C23]">{book.category}</p>
                      <p className="text-xs text-[#806B5B]">{book.subject}</p>
                    </td>
                    <td className="py-3.5 pr-4 text-xs font-medium text-[#5C4033]">
                      {book.reading_level}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-[#3E2C23]">
                        <Star className="h-3.5 w-3.5 fill-[#C8A27A] text-[#C8A27A]" />
                        {book.rating.toFixed(1)}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleAvailability(book)}
                        title="Click to toggle availability status"
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          isAvailable
                            ? 'border-[#C8A27A] bg-[#FFF8ED] text-[#5C4033] hover:bg-[#F1E3D3]'
                            : 'border-[#E5D5C3] bg-[#F1E3D3] text-[#967259] hover:bg-[#E5D5C3]/70'
                        }`}
                      >
                        {isAvailable ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#5C4033]" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-[#967259]" />
                        )}
                        <span>{book.availability_status}</span>
                      </button>
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(book)}
                          aria-label={`Edit ${book.title}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5D5C3] bg-[#FFF8ED] px-2.5 py-1.5 text-xs font-medium text-[#5C4033] hover:bg-[#F1E3D3]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>

                        {confirmDeleteId === book.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(book.id)}
                              className="rounded-lg bg-[#5C4033] px-2.5 py-1.5 text-xs font-semibold text-[#FFF8ED] hover:bg-[#4A3329]"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-[#E5D5C3] px-2 py-1.5 text-xs text-[#806B5B]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(book.id)}
                            aria-label={`Delete ${book.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5D5C3] bg-[#FFF8ED] px-2.5 py-1.5 text-xs font-medium text-[#967259] hover:bg-[#F1E3D3] hover:text-[#5C4033]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Manage Book Categories */}
      <section className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-6">
          <h2 className="font-display text-xl font-bold text-[#5C4033]">
            Manage Book Categories
          </h2>
          <p className="mt-1 text-xs text-[#806B5B]">
            Categories organize shelf browsing and guide Gemini AI recommendations.
          </p>

          <div className="mt-4 divide-y divide-[#E5D5C3]">
            {categories.map((cat) => {
              const count = books.filter(
                (b) => b.category.toLowerCase() === cat.name.toLowerCase()
              ).length;
              return (
                <div key={cat.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#5C4033]">{cat.name}</p>
                    <p className="text-xs text-[#806B5B] line-clamp-1">{cat.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono-tabular text-xs text-[#967259]">
                      {count} {count === 1 ? 'book' : 'books'}
                    </span>
                    <button
                      type="button"
                      disabled={count > 0}
                      title={
                        count > 0
                          ? 'Reassign books in this category before removing it'
                          : 'Delete empty category'
                      }
                      onClick={() => onDeleteCategory(cat.id)}
                      className="rounded-lg border border-[#E5D5C3] bg-[#FFF8ED] p-1.5 text-[#967259] hover:text-[#5C4033] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleAddCategory}
          className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-6"
        >
          <div className="flex items-center gap-2">
            <FolderPlus className="h-5 w-5 text-[#967259]" />
            <h3 className="font-display text-lg font-bold text-[#5C4033]">Add Category</h3>
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="cat-name" className="block text-xs font-semibold text-[#5C4033]">
                Category Name
              </label>
              <input
                id="cat-name"
                type="text"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g., Data Engineering"
                className="mt-1 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#3E2C23] outline-none focus:border-[#967259]"
              />
            </div>
            <div>
              <label htmlFor="cat-desc" className="block text-xs font-semibold text-[#5C4033]">
                Short Description
              </label>
              <textarea
                id="cat-desc"
                rows={2}
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Topics covered in this shelf..."
                className="mt-1 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#3E2C23] outline-none focus:border-[#967259]"
              />
            </div>
            {catMessage && <p className="text-xs font-medium text-[#5C4033]">{catMessage}</p>}
            <button
              type="submit"
              disabled={catSubmitting}
              className="w-full rounded-xl bg-[#967259] px-4 py-2.5 text-sm font-semibold text-[#FFF8ED] transition-colors hover:bg-[#5C4033] disabled:opacity-60"
            >
              {catSubmitting ? 'Saving...' : 'Create Category'}
            </button>
          </div>
        </form>
      </section>

      {/* Add / Edit Book Modal */}
      {showBookModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2C23]/45 p-4 backdrop-blur-[2px]"
          onClick={() => setShowBookModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="librarian-book-modal-title"
        >
          <div
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5D5C3] pb-4">
              <h2
                id="librarian-book-modal-title"
                className="font-display text-2xl font-bold text-[#5C4033]"
              >
                {editingBook ? 'Edit Library Book' : 'Add Book to Collection'}
              </h2>
              <button
                type="button"
                onClick={() => setShowBookModal(false)}
                aria-label="Close book form"
                className="rounded-xl border border-[#E5D5C3] bg-[#FFF8ED] p-2 text-[#5C4033] hover:bg-[#F1E3D3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleBookSubmit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="book-title" className="block text-xs font-semibold text-[#5C4033]">
                    Book Title
                  </label>
                  <input
                    id="book-title"
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#3E2C23] outline-none focus:border-[#967259]"
                  />
                </div>
                <div>
                  <label htmlFor="book-author" className="block text-xs font-semibold text-[#5C4033]">
                    Author Name
                  </label>
                  <input
                    id="book-author"
                    type="text"
                    required
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#3E2C23] outline-none focus:border-[#967259]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="book-cat" className="block text-xs font-semibold text-[#5C4033]">
                    Category
                  </label>
                  <select
                    id="book-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3 py-2 text-sm text-[#3E2C23] outline-none focus:border-[#967259]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="book-sub" className="block text-xs font-semibold text-[#5C4033]">
                    Academic Subject
                  </label>
                  <input
                    id="book-sub"
                    type="text"
                    required
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="e.g., Operating Systems"
                    className="mt-1 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3 py-2 text-sm text-[#3E2C23] outline-none focus:border-[#967259]"
                  />
                </div>

                <div>
                  <label htmlFor="book-lvl" className="block text-xs font-semibold text-[#5C4033]">
                    Reading Level
                  </label>
                  <select
                    id="book-lvl"
                    value={form.reading_level}
                    onChange={(e) =>
                      setForm({ ...form, reading_level: e.target.value as ReadingLevel })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3 py-2 text-sm text-[#3E2C23] outline-none focus:border-[#967259]"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="book-rating" className="block text-xs font-semibold text-[#5C4033]">
                    Rating (1.0 - 5.0)
                  </label>
                  <input
                    id="book-rating"
                    type="number"
                    min="1"
                    max="5"
                    step="0.1"
                    value={form.rating}
                    onChange={(e) => setForm({ ...form, rating: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2 font-mono-tabular text-sm text-[#3E2C23] outline-none focus:border-[#967259]"
                  />
                </div>
                <div>
                  <label htmlFor="book-avail" className="block text-xs font-semibold text-[#5C4033]">
                    Availability Status
                  </label>
                  <select
                    id="book-avail"
                    value={form.availability_status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        availability_status: e.target.value as AvailabilityStatus,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3 py-2 text-sm text-[#3E2C23] outline-none focus:border-[#967259]"
                  >
                    <option value="Available">Available</option>
                    <option value="Currently Borrowed">Currently Borrowed</option>
                  </select>
                </div>
              </div>

              {/* Cover Art & Supabase Storage Upload */}
              <div className="rounded-xl border border-[#E5D5C3] bg-[#FFF8ED] p-4">
                <span className="block text-xs font-semibold text-[#5C4033]">
                  Book Cover Image (Supabase Storage or Preset)
                </span>
                <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_auto]">
                  <input
                    type="text"
                    value={form.cover_image_url}
                    onChange={(e) => setForm({ ...form, cover_image_url: e.target.value })}
                    placeholder="Cover image URL or select preset below"
                    aria-label="Book cover image URL"
                    className="w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3 py-2 text-xs text-[#3E2C23] outline-none focus:border-[#967259]"
                  />
                  <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#967259] bg-[#FAF6EF] px-3.5 py-2 text-xs font-semibold text-[#5C4033] hover:bg-[#F1E3D3]">
                    {uploadingCover ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>{uploadingCover ? 'Uploading...' : 'Upload to Storage'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleCoverFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {COVER_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setForm({ ...form, cover_image_url: preset.url })}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        form.cover_image_url === preset.url
                          ? 'border-[#5C4033] bg-[#5C4033] text-[#FFF8ED]'
                          : 'border-[#E5D5C3] bg-[#FAF6EF] text-[#5C4033] hover:bg-[#F1E3D3]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="book-desc" className="block text-xs font-semibold text-[#5C4033]">
                  Book Description
                </label>
                <textarea
                  id="book-desc"
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Summarize key chapters, learning outcomes, and target audience..."
                  className="mt-1 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#3E2C23] outline-none focus:border-[#967259]"
                />
              </div>

              {formError && (
                <p className="rounded-xl border border-[#967259]/40 bg-[#F1E3D3] px-3.5 py-2 text-xs font-medium text-[#5C4033]">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBookModal(false)}
                  className="rounded-xl border border-[#E5D5C3] bg-[#FFF8ED] px-4 py-2.5 text-sm font-medium text-[#5C4033] hover:bg-[#F1E3D3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5C4033] px-5 py-2.5 text-sm font-semibold text-[#FFF8ED] hover:bg-[#4A3329] disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{editingBook ? 'Save Changes' : 'Add to Catalog'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
