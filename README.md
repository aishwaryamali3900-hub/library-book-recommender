# Smart Library Book Recommender

A full-stack college library management and AI-powered book discovery platform built with **React**, **TypeScript**, **Tailwind CSS**, **Express**, **Supabase** (PostgreSQL, Auth, Storage, Realtime, RLS), and the **Google Gemini API**.

---

## Key Capabilities

- **Student Dashboard**: Personalized welcome banner, AI-recommended picks, category quick-browse, popular titles, and recently added library volumes.
- **AI Book Recommender (Google Gemini)**: Accepts student name, department/branch, academic subject, personal interests, preferred category, and reading level (`Beginner`, `Intermediate`, `Advanced`). Strictly grounds recommendations in the live library catalog using structured JSON (`gemini-4-hydrogen`), explains why each book fits, and suggests next topics to explore. Includes an automatic catalog-matching fallback if Gemini is unreachable.
- **Search & Catalog Discovery**: Search by title or author, filter by category, subject, reading level, and availability, and sort alphabetically, by rating, or by date added.
- **My Reading List**: Save and remove favourite titles persisted per student in Supabase `reading_lists` with Row Level Security.
- **Librarian Dashboard**: Add, edit, and delete books, toggle availability (`Available` / `Currently Borrowed`) with Supabase Realtime sync, upload cover art to Supabase Storage (`book-covers`), and manage book categories.

---

## Project Structure

```text
├── server.ts                  # Express server + /api/recommendations (Gemini) + preview persistence
├── supabase/
│   └── schema.sql             # PostgreSQL tables, indexes, RLS policies, Storage bucket & seed data
├── src/
│   ├── App.tsx                # Application shell, Cream & Mocha layout, routing & state orchestration
│   ├── index.css              # Tailwind CSS theme tokens & typography
│   ├── lib/
│   │   ├── supabase.ts        # Supabase browser client & configuration detector
│   │   └── libraryService.ts  # Unified Supabase + local preview data access layer
│   ├── types/
│   │   └── library.ts         # Shared TypeScript interfaces for books, profiles, recommendations
│   ├── data/
│   │   └── seedBooks.ts       # Default catalog and categories for initial/preview mode
│   └── components/
│       ├── Sidebar.tsx
│       ├── AuthScreen.tsx
│       ├── StudentDashboard.tsx
│       ├── RecommenderView.tsx
│       ├── CatalogView.tsx
│       ├── ReadingListView.tsx
│       ├── LibrarianDashboard.tsx
│       ├── BookCard.tsx
│       └── BookDetailModal.tsx
└── .env.example
```

---

## Supabase Setup Instructions

### 1. Create a Supabase Project
1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Copy your **Project URL** and **Publishable / Anon Key** (`Settings > API`). Never expose your `service_role` key in frontend code.

### 2. Run the SQL Schema & RLS Policies
1. Open the **SQL Editor** in your Supabase project.
2. Paste the full contents of `supabase/schema.sql` and click **Run**.
3. This creates:
   - `categories`, `books`, `profiles`, `reading_lists`, and `recommendations` tables
   - Foreign keys, unique constraints, and performance indexes
   - `handle_new_user()` trigger to auto-create student profiles on registration
   - Row Level Security (RLS) policies ensuring students only access their own reading lists/recommendations and only librarians can modify books/categories
   - The public `book-covers` Storage bucket with librarian-only upload/delete policies
   - 14 sample college library books across 7 academic categories

### 3. Promote a Librarian Account
For security, all newly registered accounts default to the `student` role. To grant a staff member librarian privileges, run in the Supabase SQL Editor:

```sql
UPDATE public.profiles
SET role = 'librarian'
WHERE email = 'librarian@college.edu';
```

### 4. Supabase Storage Setup (`book-covers`)
`supabase/schema.sql` automatically creates the `book-covers` bucket as public for reading and restricts uploads/updates/deletes to authenticated librarians via `public.is_librarian()`.
If creating manually in **Storage > Buckets**:
- Bucket name: `book-covers`
- Public bucket: **Enabled** (for displaying book cover images in the catalog)
- Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`

---

## Environment Variables

Configure these variables in your environment (or AI Studio Secrets):

```env
GEMINI_API_KEY="your-gemini-api-key"
APP_URL="http://localhost:3000"
VITE_SUPABASE_URL="https://your-project-id.supabase.co"
VITE_SUPABASE_ANON_KEY="your-supabase-publishable-anon-key"
```

---

## Running Locally

```bash
npm install
npm run dev
```

Build and start for production:

```bash
npm run build
npm start
```
