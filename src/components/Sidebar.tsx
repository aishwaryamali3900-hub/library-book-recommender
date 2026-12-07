import {
  BookMarked,
  BookOpen,
  Compass,
  Library,
  LogOut,
  Search,
  Settings2,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { UserProfile, UserRole } from '../types/library';
import { isSupabaseConfigured } from '../lib/supabase';

export type NavTab = 'dashboard' | 'recommender' | 'catalog' | 'reading-list' | 'librarian';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: UserProfile;
  readingListCount: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSignOut: () => void;
  onSwitchPreviewRole?: (role: UserRole) => void;
  onOpenSetupGuide: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  user,
  readingListCount,
  isOpenMobile,
  onCloseMobile,
  onSignOut,
  onSwitchPreviewRole,
  onOpenSetupGuide,
}: SidebarProps) {
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof Compass;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Student Dashboard', icon: Compass },
    { id: 'recommender', label: 'AI Recommender', icon: Sparkles },
    { id: 'catalog', label: 'Browse Catalog', icon: Search },
    { id: 'reading-list', label: 'My Reading List', icon: BookMarked, count: readingListCount },
    { id: 'librarian', label: 'Librarian Studio', icon: Settings2 },
  ];

  const handleNavClick = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  return (
    <>
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-[#3E2C23]/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[264px] shrink-0 flex-col justify-between bg-[#5C4033] text-[#FFF8ED] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Primary Library Navigation"
      >
        <div className="p-5">
          {/* Brand Header */}
          <div className="flex items-center justify-between border-b border-[#FFF8ED]/15 pb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C8A27A] text-[#3E2C23]">
                <Library className="h-5 w-5" />
              </div>
              <div>
                <span className="font-display block text-base font-bold leading-tight text-[#FFF8ED]">
                  Smart Library
                </span>
                <span className="block text-xs text-[#F1E3D3]/80">Book Recommender</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-[#FFF8ED]/80 hover:bg-[#FFF8ED]/10 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="mt-6 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                    isActive
                      ? 'bg-[#C8A27A] font-semibold text-[#3E2C23] shadow-sm'
                      : 'text-[#FFF8ED]/90 hover:bg-[#FFF8ED]/10 hover:text-[#FFF8ED]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#3E2C23]' : 'text-[#C8A27A]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`font-mono-tabular text-xs font-semibold ${
                        isActive ? 'text-[#3E2C23]' : 'text-[#F1E3D3]/85'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Supabase Connection & Setup Guide Link */}
          <div className="mt-6 border-t border-[#FFF8ED]/15 pt-4">
            <button
              type="button"
              onClick={onOpenSetupGuide}
              className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-xs font-medium text-[#F1E3D3]/85 transition-colors hover:bg-[#FFF8ED]/10 hover:text-[#FFF8ED]"
            >
              <BookOpen className="h-4 w-4 shrink-0 text-[#C8A27A]" />
              <span>
                {isSupabaseConfigured ? 'Supabase Connected' : 'Supabase Setup Guide'}
              </span>
            </button>
          </div>
        </div>

        {/* User Account Footer */}
        <div className="border-t border-[#FFF8ED]/15 p-4">
          <div className="rounded-xl bg-[#4A3329] p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#FFF8ED]">{user.full_name}</p>
                <p className="truncate text-xs text-[#F1E3D3]/75">{user.department}</p>
              </div>
              <span className="shrink-0 text-[11px] font-medium capitalize text-[#C8A27A]">
                {user.role}
              </span>
            </div>

            {!isSupabaseConfigured && onSwitchPreviewRole && (
              <div className="mt-3 flex items-center gap-1 rounded-lg bg-[#3E2C23]/60 p-1">
                <button
                  type="button"
                  onClick={() => onSwitchPreviewRole('student')}
                  className={`flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                    user.role === 'student'
                      ? 'bg-[#C8A27A] text-[#3E2C23]'
                      : 'text-[#F1E3D3]/80 hover:text-[#FFF8ED]'
                  }`}
                >
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchPreviewRole('librarian')}
                  className={`flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                    user.role === 'librarian'
                      ? 'bg-[#C8A27A] text-[#3E2C23]'
                      : 'text-[#F1E3D3]/80 hover:text-[#FFF8ED]'
                  }`}
                >
                  Librarian
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#FFF8ED]/15 px-3 py-1.5 text-xs font-medium text-[#FFF8ED] transition-colors hover:bg-[#FFF8ED]/10"
            >
              {isSupabaseConfigured ? (
                <>
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Switch Profile</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
