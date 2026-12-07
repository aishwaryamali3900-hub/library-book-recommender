import { useState, type FormEvent } from 'react';
import { ArrowRight, BookOpen, Library, Loader2, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { DEPARTMENTS } from '../data/seedBooks';
import type { UserProfile, UserRole } from '../types/library';

interface AuthScreenProps {
  onAuthenticated: (profile: UserProfile) => void;
  onOpenSetupGuide: () => void;
}

export function AuthScreen({ onAuthenticated, onOpenSetupGuide }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [previewRole, setPreviewRole] = useState<UserRole>('student');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSupabaseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!supabase) return;
    setLoading(true);
    try {
      if (mode === 'register') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim() || email.split('@')[0],
              department,
            },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.user && !data.session) {
          setNotice(
            'Registration succeeded. Please check your college email to confirm your account, then sign in.'
          );
          setMode('login');
          return;
        }
        if (data.user) {
          onAuthenticated({
            id: data.user.id,
            full_name: fullName.trim() || email.split('@')[0],
            email: email.trim(),
            department,
            role: 'student',
          });
        }
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        if (data.user) {
          const { data: profileData } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .single();

          onAuthenticated(
            (profileData as UserProfile | null) ?? {
              id: data.user.id,
              full_name: data.user.email?.split('@')[0] ?? 'Reader',
              email: data.user.email ?? email.trim(),
              department,
              role: 'student',
            }
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePreviewEnter = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const chosenName =
      fullName.trim() || (previewRole === 'librarian' ? 'Dr. Clara Vance' : 'Aarav Sharma');
    const chosenEmail =
      email.trim() ||
      (previewRole === 'librarian' ? 'librarian@college.edu' : 'student@college.edu');

    onAuthenticated({
      id: previewRole === 'librarian' ? 'preview-librarian' : 'preview-student',
      full_name: chosenName,
      email: chosenEmail,
      department,
      role: previewRole,
    });
  };

  return (
    <div className="library-backdrop library-backdrop-fixed relative min-h-screen w-full">
      <div className="min-h-screen w-full bg-[#FFF8ED]/82 backdrop-blur-[1px]">
        <div className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-4 py-10 sm:px-8 lg:grid lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-12">
          {/* Editorial Welcome Column */}
          <div className="mb-8 lg:mb-0">
            <div className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#5C4033]">
              <Library className="h-5 w-5 text-[#967259]" />
              <span>College Academic Resource Portal</span>
            </div>

            <h1 className="mt-4 font-display text-4xl font-bold leading-tight text-[#3E2C23] sm:text-5xl">
              Smart Library Book Recommender
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5C4033]">
              Discover curated textbooks, research monographs, and foundational readings tailored to
              your academic department, coursework, and reading level—powered by live catalog
              intelligence.
            </p>

            <div className="mt-8 grid max-w-lg grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF]/95 p-4">
                <BookOpen className="h-5 w-5 text-[#967259]" />
                <h2 className="mt-2.5 font-display text-base font-semibold text-[#5C4033]">
                  Catalog-Grounded AI
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#806B5B]">
                  Recommendations match real volumes, availability, and difficulty in the library
                  collection.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF]/95 p-4">
                <ShieldCheck className="h-5 w-5 text-[#967259]" />
                <h2 className="mt-2.5 font-display text-base font-semibold text-[#5C4033]">
                  Personal & Staff Tools
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#806B5B]">
                  Save personal reading lists or manage books, covers, and categories as a librarian.
                </p>
              </div>
            </div>
          </div>

          {/* Auth Card */}
          <div className="rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-6 shadow-[0_18px_40px_-16px_rgba(92,64,51,0.22)] sm:p-8">
            {isSupabaseConfigured ? (
              <>
                <div className="flex items-center gap-2 rounded-xl bg-[#F1E3D3] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                      mode === 'login'
                        ? 'bg-[#5C4033] text-[#FFF8ED]'
                        : 'text-[#5C4033] hover:bg-[#FAF6EF]/60'
                    }`}
                  >
                    Student & Staff Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                      mode === 'register'
                        ? 'bg-[#5C4033] text-[#FFF8ED]'
                        : 'text-[#5C4033] hover:bg-[#FAF6EF]/60'
                    }`}
                  >
                    Register
                  </button>
                </div>

                <form onSubmit={handleSupabaseSubmit} className="mt-6 space-y-4">
                  {mode === 'register' && (
                    <>
                      <div>
                        <label
                          htmlFor="auth-fullname"
                          className="block text-xs font-semibold text-[#5C4033]"
                        >
                          Full Name
                        </label>
                        <input
                          id="auth-fullname"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g., Maya Deshmukh"
                          className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="auth-dept"
                          className="block text-xs font-semibold text-[#5C4033]"
                        >
                          Department / Branch
                        </label>
                        <select
                          id="auth-dept"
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
                    </>
                  )}

                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-semibold text-[#5C4033]">
                      College Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@college.edu"
                      className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-[#5C4033]"
                    >
                      Password
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
                    />
                  </div>

                  {error && (
                    <p className="rounded-xl border border-[#967259]/40 bg-[#F1E3D3] px-3.5 py-2.5 text-xs font-medium text-[#5C4033]">
                      {error}
                    </p>
                  )}

                  {notice && (
                    <p className="rounded-xl border border-[#C8A27A] bg-[#FFF8ED] px-3.5 py-2.5 text-xs font-medium text-[#3E2C23]">
                      {notice}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5C4033] px-5 py-3 text-sm font-semibold text-[#FFF8ED] transition-colors hover:bg-[#4A3329] disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Authenticating...</span>
                      </>
                    ) : (
                      <>
                        <span>{mode === 'login' ? 'Sign In to Library' : 'Create Student Account'}</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              </>
            ) : (
              <div>
                <h2 className="font-display text-2xl font-bold text-[#5C4033]">
                  Library Workspace Entry
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#806B5B]">
                  Enter as a Student or Librarian to explore live Gemini book recommendations, reading
                  lists, and catalog management. Connect your Supabase project anytime via environment
                  variables.
                </p>

                <form onSubmit={handlePreviewEnter} className="mt-5 space-y-4">
                  <div>
                    <span className="block text-xs font-semibold text-[#5C4033]">Select Role</span>
                    <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-xl bg-[#F1E3D3] p-1">
                      <button
                        type="button"
                        onClick={() => setPreviewRole('student')}
                        className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                          previewRole === 'student'
                            ? 'bg-[#5C4033] text-[#FFF8ED]'
                            : 'text-[#5C4033] hover:bg-[#FAF6EF]/70'
                        }`}
                      >
                        Student Reader
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewRole('librarian')}
                        className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                          previewRole === 'librarian'
                            ? 'bg-[#5C4033] text-[#FFF8ED]'
                            : 'text-[#5C4033] hover:bg-[#FAF6EF]/70'
                        }`}
                      >
                        Librarian Staff
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="preview-name"
                      className="block text-xs font-semibold text-[#5C4033]"
                    >
                      Your Name (Optional)
                    </label>
                    <input
                      id="preview-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={
                        previewRole === 'librarian' ? 'Dr. Clara Vance' : 'Aarav Sharma'
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#E5D5C3] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#3E2C23] outline-none transition-colors focus:border-[#967259]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="preview-dept"
                      className="block text-xs font-semibold text-[#5C4033]"
                    >
                      Academic Department / Branch
                    </label>
                    <select
                      id="preview-dept"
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

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5C4033] px-5 py-3 text-sm font-semibold text-[#FFF8ED] transition-colors hover:bg-[#4A3329]"
                  >
                    <span>Enter Smart Library</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <div className="mt-5 border-t border-[#E5D5C3] pt-4 text-center">
                  <button
                    type="button"
                    onClick={onOpenSetupGuide}
                    className="text-xs font-semibold text-[#967259] underline-offset-4 hover:text-[#5C4033] hover:underline"
                  >
                    View Supabase Schema, RLS & Storage Setup Guide
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
