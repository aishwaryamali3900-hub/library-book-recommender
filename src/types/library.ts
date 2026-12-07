export type ReadingLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type AvailabilityStatus = 'Available' | 'Currently Borrowed';
export type UserRole = 'student' | 'librarian';

export interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  subject: string;
  category: string;
  reading_level: ReadingLevel;
  cover_image_url: string;
  rating: number;
  availability_status: AvailabilityStatus;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  created_at?: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  department: string;
  role: UserRole;
  created_at?: string;
}

export interface ReadingListItem {
  id: string;
  user_id: string;
  book_id: string;
  created_at: string;
  book?: Book;
}

export interface RecommendationInput {
  studentName?: string;
  department: string;
  subject: string;
  interests: string;
  category: string;
  readingLevel: ReadingLevel;
}

export interface RecommendedBookItem {
  book: Book;
  reason: string;
}

export interface RecommendationResult {
  source: 'gemini' | 'fallback';
  notice?: string;
  summary: string;
  recommendations: RecommendedBookItem[];
  suggestedTopics: string[];
  createdAt: string;
}

export interface RecommendationHistoryEntry {
  id: string;
  user_id: string;
  book_id: string;
  reason: string;
  suggested_topics: string[];
  created_at: string;
  book?: Book;
}
