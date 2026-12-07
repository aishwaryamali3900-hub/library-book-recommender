import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Menu, Sparkles, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  createBook,
  createCategory,
  deleteBook,
  deleteCategory,
  fetchLibrarySnapshot,
  fetchUserProfile,
  generateBookRecommendations,
  toggleSavedBook,
  updateBook,
} from './lib/libraryService';
import type {
  Book,
  Category,
  RecommendationHistoryEntry,
  RecommendationInput,
  RecommendationResult,
  UserProfile,
  UserRole,
} from './types/library';
import { Sidebar, type NavTab } from './components/Sidebar';
import { AuthScreen } from './components/AuthScreen';
import { StudentDashboard } from './components/StudentDashboard';
import { RecommenderView } from './components/RecommenderView';
import { CatalogView } from './components/CatalogView';
import { ReadingListView } from './components/ReadingListView';
import { LibrarianDashboard } from './components/LibrarianDashboard';
import { BookDetailModal } from './components/BookDetailModal';
import { SetupGuideModal } from './components/SetupGuideModal';

export default function App() {
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [savedBookIds, setSavedBookIds] = useState<string[]>([]);
  const [history, setHistory] = useState<RecommendationHistoryEntry[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [latestRecommendation, setLatestRecommendation] = useState<RecommendationResult | null>(
    null
  );
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);

  const [catalogInitSearch, setCatalogInitSearch] = useState('');
  const [catalogInitCategory, setCatalogInitCategory] = useState('All');

  const [selectedBookState, setSelectedBookState] = useState<{
    book: Book;
    reason?: string;
  } | null>(null);
  const [savingBookId, setSavingBookId] = useState<string | null>(null);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Initialize Supabase session listener when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const sessionUser = data.session?.user;
      if (sessionUser) {
        const profile = await fetchUserProfile(sessionUser.id, sessionUser.email ?? '');
        if (active) setUser(profile);
      }
      if (active) setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return;
      if (session?.user) {
        const profile = await fetchUserProfile(session.user.id, session.user.email ?? '');
        if (active) setUser(profile);
      } else {
        setUser(null);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const loadSnapshot = useCallback(async (userId: string) => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const snap = await fetchLibrarySnapshot(userId);
      setBooks(snap.books);
      setCategories(snap.categories);
      setSavedBookIds(snap.savedBookIds);
      setHistory(snap.history);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load library catalog.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadSnapshot(user.id);
    }
  }, [user, loadSnapshot]);

  // Real-time book availability updates when Supabase is connected
  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || !user) return;
    const channel = client
      .channel('books-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'books' }, () => {
        loadSnapshot(user.id);
      })
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [user, loadSnapshot]);

  const handleToggleSave = async (bookId: string) => {
    if (!user) return;
    const isCurrentlySaved = savedBookIds.includes(bookId);
    setSavingBookId(bookId);
    try {
      const nowSaved = await toggleSavedBook(user.id, bookId, isCurrentlySaved);
      setSavedBookIds((prev) =>
        nowSaved ? Array.from(new Set([...prev, bookId])) : prev.filter((id) => id !== bookId)
      );
      showToast(nowSaved ? 'Added to My Reading List.' : 'Removed from My Reading List.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update reading list.');
    } finally {
      setSavingBookId(null);
    }
  };

  const handleGenerateRecommendations = async (input: RecommendationInput) => {
    if (!user) return;
    setRecLoading(true);
    setRecError(null);
    try {
      const result = await generateBookRecommendations(input, books, user.id);
      setLatestRecommendation(result);
      showToast('Personalized recommendations are ready.');
      // Refresh history silently
      fetchLibrarySnapshot(user.id)
        .then((snap) => setHistory(snap.history))
        .catch(() => {});
    } catch (err) {
      setRecError(err instanceof Error ? err.message : 'Failed to generate recommendations.');
    } finally {
      setRecLoading(false);
    }
  };

  const handleCreateBook = async (data: Omit<Book, 'id' | 'created_at'>) => {
    const created = await createBook(data);
    setBooks((prev) => [created, ...prev]);
    showToast(`Added "${created.title}" to the library catalog.`);
  };

  const handleUpdateBook = async (id: string, updates: Partial<Book>) => {
    const updated = await updateBook(id, updates);
    setBooks((prev) => prev.map((b) => (b.id === id ? updated : b)));
    setLatestRecommendation((prev) =>
      prev
        ? {
            ...prev,
            recommendations: prev.recommendations.map((item) =>
              item.book.id === id ? { ...item, book: updated } : item
            ),
          }
        : prev
    );
    showToast(`Updated "${updated.title}".`);
  };

  const handleDeleteBook = async (id: string) => {
    await deleteBook(id);
    setBooks((prev) => prev.filter((b) => b.id !== id));
    setSavedBookIds((prev) => prev.filter((bid) => bid !== id));
    showToast('Removed book from the catalog.');
  };

  const handleCreateCategory = async (name: string, description: string) => {
    const created = await createCategory(name, description);
    setCategories((prev) => [...prev, created]);
    showToast(`Created category "${created.name}".`);
  };

  const handleDeleteCategory = async (id: string) => {
    await deleteCategory(id);
    setCategories((prev) => prev.filter((c) => c.id !== id));
    showToast('Category removed.');
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setLatestRecommendation(null);
    setActiveTab('dashboard');
  };

  const handleSwitchPreviewRole = (role: UserRole) => {
    if (isSupabaseConfigured || !user) return;
    setUser({
      ...user,
      id: role === 'librarian' ? 'preview-librarian' : 'preview-student',
      full_name:
        user.full_name === 'Aarav Sharma' || user.full_name === 'Dr. Clara Vance'
          ? role === 'librarian'
            ? 'Dr. Clara Vance'
            : 'Aarav Sharma'
          : user.full_name,
      role,
    });
    showToast(`Switched preview profile to ${role}.`);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFF8ED] text-[#5C4033]">
        <div className="flex items-center gap-3 text-sm font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-[#967259]" />
          <span>Loading Smart Library...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen
          onAuthenticated={(profile) => setUser(profile)}
          onOpenSetupGuide={() => setSetupModalOpen(true)}
        />
        <SetupGuideModal isOpen={setupModalOpen} onClose={() => setSetupModalOpen(false)} />
      </>
    );
  }

  return (
    <div className="library-backdrop library-backdrop-fixed min-h-screen w-full">
      <div className="flex min-h-screen w-full bg-[#FFF8ED]/94">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (tab === 'catalog') {
              setCatalogInitSearch('');
              setCatalogInitCategory('All');
            }
            setActiveTab(tab);
          }}
          user={user}
          readingListCount={savedBookIds.length}
          isOpenMobile={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSignOut={handleSignOut}
          onSwitchPreviewRole={handleSwitchPreviewRole}
          onOpenSetupGuide={() => setSetupModalOpen(true)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact Mobile Header (hidden on desktop) */}
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E5D5C3] bg-[#FAF6EF]/95 px-4 py-3 backdrop-blur-sm lg:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5D5C3] bg-[#FFF8ED] text-[#5C4033]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-display text-base font-bold text-[#5C4033] whitespace-nowrap">
              Smart Library
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('recommender')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5C4033] px-3 py-2 text-xs font-semibold text-[#FFF8ED] whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#C8A27A]" />
              <span>Recommend</span>
            </button>
          </header>

          {/* Main Workspace Content */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
            {catalogError && (
              <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-[#967259]/40 bg-[#F1E3D3] p-4 text-sm text-[#5C4033]">
                <span>{catalogError}</span>
                <button
                  type="button"
                  onClick={() => loadSnapshot(user.id)}
                  className="shrink-0 rounded-lg bg-[#5C4033] px-3 py-1.5 text-xs font-semibold text-[#FFF8ED]"
                >
                  Retry
                </button>
              </div>
            )}

            {loadingCatalog && books.length === 0 ? (
              <div className="flex min-h-[340px] items-center justify-center rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF]">
                <div className="flex items-center gap-3 text-sm font-medium text-[#5C4033]">
                  <Loader2 className="h-5 w-5 animate-spin text-[#967259]" />
                  <span>Loading library collection...</span>
                </div>
              </div>
            ) : (
              <>
                {activeTab === 'dashboard' && (
                  <StudentDashboard
                    user={user}
                    books={books}
                    categories={categories}
                    savedBookIds={savedBookIds}
                    latestRecommendation={latestRecommendation}
                    onToggleSave={handleToggleSave}
                    onSelectBook={(book, reason) => setSelectedBookState({ book, reason })}
                    onNavigateRecommender={() => setActiveTab('recommender')}
                    onNavigateCategory={(categoryName) => {
                      setCatalogInitCategory(categoryName);
                      setCatalogInitSearch('');
                      setActiveTab('catalog');
                    }}
                    onNavigateCatalog={() => {
                      setCatalogInitCategory('All');
                      setCatalogInitSearch('');
                      setActiveTab('catalog');
                    }}
                    savingId={savingBookId}
                  />
                )}

                {activeTab === 'recommender' && (
                  <RecommenderView
                    user={user}
                    books={books}
                    categories={categories}
                    savedBookIds={savedBookIds}
                    latestResult={latestRecommendation}
                    history={history}
                    isLoading={recLoading}
                    error={recError}
                    onGenerate={handleGenerateRecommendations}
                    onToggleSave={handleToggleSave}
                    onSelectBook={(book, reason) => setSelectedBookState({ book, reason })}
                    onExploreTopic={(topic) => {
                      setCatalogInitSearch(topic);
                      setCatalogInitCategory('All');
                      setActiveTab('catalog');
                    }}
                    savingId={savingBookId}
                  />
                )}

                {activeTab === 'catalog' && (
                  <CatalogView
                    key={`${catalogInitCategory}-${catalogInitSearch}`}
                    books={books}
                    categories={categories}
                    savedBookIds={savedBookIds}
                    initialSearch={catalogInitSearch}
                    initialCategory={catalogInitCategory}
                    onToggleSave={handleToggleSave}
                    onSelectBook={(book, reason) => setSelectedBookState({ book, reason })}
                    savingId={savingBookId}
                  />
                )}

                {activeTab === 'reading-list' && (
                  <ReadingListView
                    books={books}
                    savedBookIds={savedBookIds}
                    onToggleSave={handleToggleSave}
                    onSelectBook={(book, reason) => setSelectedBookState({ book, reason })}
                    onExploreCatalog={() => setActiveTab('catalog')}
                    savingId={savingBookId}
                  />
                )}

                {activeTab === 'librarian' && (
                  <LibrarianDashboard
                    user={user}
                    books={books}
                    categories={categories}
                    onCreateBook={handleCreateBook}
                    onUpdateBook={handleUpdateBook}
                    onDeleteBook={handleDeleteBook}
                    onCreateCategory={handleCreateCategory}
                    onDeleteCategory={handleDeleteCategory}
                    onSwitchToLibrarianPreview={() => handleSwitchPreviewRole('librarian')}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Modals */}
      <BookDetailModal
        book={selectedBookState?.book ?? null}
        reason={selectedBookState?.reason}
        isSaved={
          selectedBookState ? savedBookIds.includes(selectedBookState.book.id) : false
        }
        onClose={() => setSelectedBookState(null)}
        onToggleSave={handleToggleSave}
      />

      <SetupGuideModal isOpen={setupModalOpen} onClose={() => setSetupModalOpen(false)} />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-[#C8A27A] bg-[#5C4033] px-4 py-3 text-xs font-medium text-[#FFF8ED] shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C8A27A]" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="ml-1 text-[#F1E3D3]/80 hover:text-[#FFF8ED]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
