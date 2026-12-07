-- ============================================================================
-- Smart Library Book Recommender - Supabase PostgreSQL Schema, RLS & Seed Data
-- ============================================================================
-- Run this script in the Supabase SQL Editor to provision tables, indexes,
-- Row Level Security (RLS) policies, Storage bucket policies, and sample books.

-- Enable pgcrypto for UUID generation if not already active
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

-- Book Categories (Librarian-managed)
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Books Catalog
CREATE TABLE IF NOT EXISTS public.books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  description TEXT NOT NULL,
  subject TEXT NOT NULL,
  category TEXT NOT NULL,
  reading_level TEXT NOT NULL CHECK (reading_level IN ('Beginner', 'Intermediate', 'Advanced')),
  cover_image_url TEXT NOT NULL DEFAULT '',
  rating NUMERIC(2, 1) NOT NULL DEFAULT 4.5 CHECK (rating >= 0 AND rating <= 5),
  availability_status TEXT NOT NULL DEFAULT 'Available' CHECK (availability_status IN ('Available', 'Currently Borrowed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User Profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'Student Reader',
  email TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'General Studies',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'librarian')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Student Personal Reading Lists
CREATE TABLE IF NOT EXISTS public.reading_lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, book_id)
);

-- AI Recommendation History
CREATE TABLE IF NOT EXISTS public.recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  suggested_topics TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. Indexes
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_books_category ON public.books(category);
CREATE INDEX IF NOT EXISTS idx_books_subject ON public.books(subject);
CREATE INDEX IF NOT EXISTS idx_books_reading_level ON public.books(reading_level);
CREATE INDEX IF NOT EXISTS idx_books_rating ON public.books(rating DESC);
CREATE INDEX IF NOT EXISTS idx_books_created_at ON public.books(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reading_lists_user_id ON public.reading_lists(user_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_user_id ON public.recommendations(user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Auth Profile Sync Trigger & Security Helper
-- ----------------------------------------------------------------------------

-- Helper function to safely check librarian role without RLS recursion
CREATE OR REPLACE FUNCTION public.is_librarian()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role = 'librarian'
  );
$$;

-- Automatically provision a student profile on auth.users signup.
-- Role always defaults to 'student' to prevent self-escalation; promote staff
-- via SQL: UPDATE public.profiles SET role = 'librarian' WHERE email = 'staff@college.edu';
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, department, role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'department'), ''), 'Computer Science & Engineering'),
    'student'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 4. Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reading_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;

-- Categories: public read, librarian write
DROP POLICY IF EXISTS "Categories are viewable by everyone" ON public.categories;
CREATE POLICY "Categories are viewable by everyone"
  ON public.categories FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Librarians can insert categories" ON public.categories;
CREATE POLICY "Librarians can insert categories"
  ON public.categories FOR INSERT
  TO authenticated
  WITH CHECK (public.is_librarian());

DROP POLICY IF EXISTS "Librarians can update categories" ON public.categories;
CREATE POLICY "Librarians can update categories"
  ON public.categories FOR UPDATE
  TO authenticated
  USING (public.is_librarian())
  WITH CHECK (public.is_librarian());

DROP POLICY IF EXISTS "Librarians can delete categories" ON public.categories;
CREATE POLICY "Librarians can delete categories"
  ON public.categories FOR DELETE
  TO authenticated
  USING (public.is_librarian());

-- Books: public read, librarian CRUD
DROP POLICY IF EXISTS "Books are viewable by everyone" ON public.books;
CREATE POLICY "Books are viewable by everyone"
  ON public.books FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Librarians can insert books" ON public.books;
CREATE POLICY "Librarians can insert books"
  ON public.books FOR INSERT
  TO authenticated
  WITH CHECK (public.is_librarian());

DROP POLICY IF EXISTS "Librarians can update books" ON public.books;
CREATE POLICY "Librarians can update books"
  ON public.books FOR UPDATE
  TO authenticated
  USING (public.is_librarian())
  WITH CHECK (public.is_librarian());

DROP POLICY IF EXISTS "Librarians can delete books" ON public.books;
CREATE POLICY "Librarians can delete books"
  ON public.books FOR DELETE
  TO authenticated
  USING (public.is_librarian());

-- Profiles: users read & update own non-role fields; librarians read all
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_librarian());

DROP POLICY IF EXISTS "Users can update own profile details" ON public.profiles;
CREATE POLICY "Users can update own profile details"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

-- Reading Lists: students strictly manage their own saved books
DROP POLICY IF EXISTS "Users can view own reading list" ON public.reading_lists;
CREATE POLICY "Users can view own reading list"
  ON public.reading_lists FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can add to own reading list" ON public.reading_lists;
CREATE POLICY "Users can add to own reading list"
  ON public.reading_lists FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can remove from own reading list" ON public.reading_lists;
CREATE POLICY "Users can remove from own reading list"
  ON public.reading_lists FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Recommendations: users manage their own recommendation history
DROP POLICY IF EXISTS "Users can view own recommendations" ON public.recommendations;
CREATE POLICY "Users can view own recommendations"
  ON public.recommendations FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can save own recommendations" ON public.recommendations;
CREATE POLICY "Users can save own recommendations"
  ON public.recommendations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own recommendations" ON public.recommendations;
CREATE POLICY "Users can delete own recommendations"
  ON public.recommendations FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. Realtime Replication for Live Book Availability
-- ----------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'books'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.books;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 6. Supabase Storage Bucket & Policies (Book Covers)
-- ----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('book-covers', 'book-covers', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read access for book covers" ON storage.objects;
CREATE POLICY "Public read access for book covers"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'book-covers');

DROP POLICY IF EXISTS "Librarians can upload book covers" ON storage.objects;
CREATE POLICY "Librarians can upload book covers"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'book-covers' AND public.is_librarian());

DROP POLICY IF EXISTS "Librarians can update book covers" ON storage.objects;
CREATE POLICY "Librarians can update book covers"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'book-covers' AND public.is_librarian());

DROP POLICY IF EXISTS "Librarians can delete book covers" ON storage.objects;
CREATE POLICY "Librarians can delete book covers"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'book-covers' AND public.is_librarian());

-- ----------------------------------------------------------------------------
-- 7. Seed Categories & Sample College Library Books
-- ----------------------------------------------------------------------------

INSERT INTO public.categories (name, description) VALUES
  ('Programming', 'Software design, algorithms, systems languages, and clean architecture.'),
  ('Artificial Intelligence', 'Machine learning, neural networks, natural language processing, and intelligent agents.'),
  ('Mathematics', 'Linear algebra, calculus, probability, discrete structures, and optimization.'),
  ('Science', 'Physics, molecular biology, chemistry, astrophysics, and empirical methodology.'),
  ('Technology', 'Distributed systems, cloud engineering, cybersecurity, and hardware design.'),
  ('Business', 'Strategy, microeconomics, organizational leadership, and product management.'),
  ('Literature', 'World classics, literary criticism, modern essays, and rhetoric.')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.books (title, author, description, subject, category, reading_level, cover_image_url, rating, availability_status)
SELECT * FROM (VALUES
  (
    'Designing Data-Intensive Applications',
    'Martin Kleppmann',
    'A comprehensive guide to the principles behind scalable, reliable, and maintainable distributed data systems, covering replication, partitioning, and stream processing.',
    'Distributed Systems',
    'Technology',
    'Advanced',
    '/src/assets/images/cover_clean_code_1796640260224.jpg',
    4.9,
    'Available'
  ),
  (
    'Deep Learning Foundations and Concepts',
    'Christopher M. Bishop & Hugh Bishop',
    'A rigorous mathematical and conceptual exploration of modern neural networks, transformers, diffusion models, and probabilistic machine learning.',
    'Machine Learning',
    'Artificial Intelligence',
    'Advanced',
    '/src/assets/images/cover_ai_systems_1796640259730.jpg',
    4.8,
    'Available'
  ),
  (
    'Introduction to Algorithms',
    'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest',
    'The foundational university textbook covering graph theory, dynamic programming, amortized analysis, and algorithmic complexity with clear pseudocode.',
    'Data Structures & Algorithms',
    'Programming',
    'Intermediate',
    '/src/assets/images/cover_clean_code_1796640260224.jpg',
    4.9,
    'Available'
  ),
  (
    'Linear Algebra Done Right',
    'Sheldon Axler',
    'An elegant, determinant-free approach to vector spaces, linear operators, eigenvalues, and inner product spaces tailored for undergraduate mathematics.',
    'Linear Algebra',
    'Mathematics',
    'Intermediate',
    '/src/assets/images/cover_applied_math_1796640261175.jpg',
    4.8,
    'Available'
  ),
  (
    'Artificial Intelligence: A Modern Approach',
    'Stuart Russell & Peter Norvig',
    'Authoritative survey of intelligent agents, search algorithms, knowledge representation, Bayesian reasoning, and multi-agent decision systems.',
    'Intelligent Systems',
    'Artificial Intelligence',
    'Intermediate',
    '/src/assets/images/cover_ai_systems_1796640259730.jpg',
    4.7,
    'Currently Borrowed'
  ),
  (
    'Python Crash Course for Engineers',
    'Eric Matthes',
    'Hands-on introduction to Python fundamentals, object-oriented design, data visualization, and practical scripting for first-year college students.',
    'Python Programming',
    'Programming',
    'Beginner',
    '/src/assets/images/cover_clean_code_1796640260224.jpg',
    4.6,
    'Available'
  ),
  (
    'The Feynman Lectures on Physics',
    'Richard P. Feynman, Robert B. Leighton',
    'Classic lectures illuminating mechanics, electromagnetism, and quantum phenomena with physical intuition and enduring clarity.',
    'Classical & Quantum Physics',
    'Science',
    'Intermediate',
    '/src/assets/images/cover_science_cosmos_1796640260977.jpg',
    4.9,
    'Available'
  ),
  (
    'Calculus: Early Transcendentals',
    'James Stewart',
    'Structured progression through limits, derivatives, multivariable integration, and vector calculus with engineering and scientific applications.',
    'Differential & Integral Calculus',
    'Mathematics',
    'Beginner',
    '/src/assets/images/cover_applied_math_1796640261175.jpg',
    4.5,
    'Available'
  ),
  (
    'Competitive Strategy',
    'Michael E. Porter',
    'Foundational framework for analyzing industry structure, competitive advantage, value chains, and strategic positioning in global markets.',
    'Strategic Management',
    'Business',
    'Intermediate',
    '/src/assets/images/cover_business_literature_1796640260887.jpg',
    4.6,
    'Available'
  ),
  (
    'Thinking, Fast and Slow',
    'Daniel Kahneman',
    'Insightful synthesis of cognitive psychology and behavioral economics examining human judgment, heuristics, and decision-making under uncertainty.',
    'Behavioral Economics',
    'Business',
    'Beginner',
    '/src/assets/images/cover_business_literature_1796640260887.jpg',
    4.7,
    'Currently Borrowed'
  ),
  (
    'The Elements of Style & Rhetoric',
    'William Strunk Jr. & E.B. White',
    'Essential handbook on clarity, conciseness, syntax, and persuasive academic composition for college essays and technical writing.',
    'Academic Writing',
    'Literature',
    'Beginner',
    '/src/assets/images/cover_business_literature_1796640260887.jpg',
    4.6,
    'Available'
  ),
  (
    'Invisible Cities',
    'Italo Calvino',
    'Poetic literary exploration of memory, architecture, urban imagination, and storytelling framed through dialogues between Marco Polo and Kublai Khan.',
    'Comparative Literature',
    'Literature',
    'Intermediate',
    '/src/assets/images/cover_business_literature_1796640260887.jpg',
    4.8,
    'Available'
  ),
  (
    'Computer Networking: A Top-Down Approach',
    'James F. Kurose & Keith W. Ross',
    'Clear, layered breakdown of internet protocols, transport reliability, routing architecture, wireless networks, and network security.',
    'Computer Networks',
    'Technology',
    'Intermediate',
    '/src/assets/images/cover_clean_code_1796640260224.jpg',
    4.7,
    'Available'
  ),
  (
    'Molecular Biology of the Cell',
    'Bruce Alberts, Rebecca Heald',
    'Authoritative reference on cellular architecture, gene expression, signaling pathways, and molecular genetics for life sciences majors.',
    'Cellular & Molecular Biology',
    'Science',
    'Advanced',
    '/src/assets/images/cover_science_cosmos_1796640260977.jpg',
    4.8,
    'Available'
  )
) AS v(title, author, description, subject, category, reading_level, cover_image_url, rating, availability_status)
WHERE NOT EXISTS (SELECT 1 FROM public.books LIMIT 1);
