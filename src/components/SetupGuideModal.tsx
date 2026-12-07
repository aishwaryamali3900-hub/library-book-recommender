import { useEffect } from 'react';
import { CheckCircle2, Database, Shield, X } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

interface SetupGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SetupGuideModal({ isOpen, onClose }: SetupGuideModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2C23]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-guide-title"
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5D5C3] bg-[#FAF6EF] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5D5C3] pb-4">
          <div>
            <h2 id="setup-guide-title" className="font-display text-2xl font-bold text-[#5C4033]">
              Supabase Backend & Storage Setup
            </h2>
            <p className="mt-1 text-xs text-[#806B5B]">
              {isSupabaseConfigured
                ? 'Your environment is currently connected to a live Supabase project.'
                : 'Currently running with local server persistence. Connect your Supabase project using the steps below.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup guide"
            className="rounded-xl border border-[#E5D5C3] bg-[#FFF8ED] p-2 text-[#5C4033] hover:bg-[#F1E3D3]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-[#3E2C23]">
          <div className="rounded-xl border border-[#E5D5C3] bg-[#FFF8ED] p-4">
            <div className="flex items-center gap-2 font-semibold text-[#5C4033]">
              <Database className="h-4 w-4 text-[#967259]" />
              <span>1. Run SQL Schema & RLS Policies</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#806B5B]">
              Open your Supabase Dashboard SQL Editor and execute{' '}
              <code className="font-mono-tabular rounded bg-[#F1E3D3] px-1.5 py-0.5 text-[#5C4033]">
                supabase/schema.sql
              </code>
              . It creates the <code className="font-mono-tabular">books</code>,{' '}
              <code className="font-mono-tabular">profiles</code>,{' '}
              <code className="font-mono-tabular">reading_lists</code>,{' '}
              <code className="font-mono-tabular">recommendations</code>, and{' '}
              <code className="font-mono-tabular">categories</code> tables, RLS policies, Realtime
              publication, and the <code className="font-mono-tabular">book-covers</code> bucket.
            </p>
          </div>

          <div className="rounded-xl border border-[#E5D5C3] bg-[#FFF8ED] p-4">
            <div className="flex items-center gap-2 font-semibold text-[#5C4033]">
              <Shield className="h-4 w-4 text-[#967259]" />
              <span>2. Set Client Environment Variables</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#806B5B]">
              Add your Supabase Project URL and Publishable/Anon key (never your service role key)
              to your environment configuration:
            </p>
            <pre className="mt-2 overflow-x-auto rounded-xl bg-[#5C4033] p-3 font-mono-tabular text-xs text-[#FFF8ED]">
{`VITE_SUPABASE_URL="https://your-project-id.supabase.co"
VITE_SUPABASE_ANON_KEY="your-supabase-publishable-anon-key"`}
            </pre>
          </div>

          <div className="rounded-xl border border-[#E5D5C3] bg-[#FFF8ED] p-4">
            <div className="flex items-center gap-2 font-semibold text-[#5C4033]">
              <CheckCircle2 className="h-4 w-4 text-[#967259]" />
              <span>3. Promote a Librarian Account</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#806B5B]">
              All new signups default to the student role for security. Promote a staff account in
              Supabase SQL Editor:
            </p>
            <pre className="mt-2 overflow-x-auto rounded-xl bg-[#5C4033] p-3 font-mono-tabular text-xs text-[#FFF8ED]">
{`UPDATE public.profiles
SET role = 'librarian'
WHERE email = 'librarian@college.edu';`}
            </pre>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#5C4033] px-5 py-2.5 text-sm font-semibold text-[#FFF8ED] hover:bg-[#4A3329]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
