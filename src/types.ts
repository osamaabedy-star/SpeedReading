export interface UserProfile {
  uid: string;
  username: string;
  fullName?: string;
  phone?: string;
  grade?: string;
  section?: string; // Changed from semester to section (A, B, C, D)
  photoURL?: string;
  approved: boolean;
  role: "user" | "teacher" | "admin";
  needsPasswordChange?: boolean;
  assignedClasses?: string[]; // For teachers: "grade-section" e.g. "1-A"
  createdAt: string;
}

export interface ReadingSession {
  id?: string;
  userId: string;
  username: string;
  lessonId: string;
  lessonTitle: string;
  date: string;
  speed: number;
  errors: number;
  duration: number;
  wordsRead: number;
  totalWords: number;
  completed: boolean;
  errorWords: string[];
}

export interface QuizResult {
  id?: string;
  userId: string;
  username: string;
  lessonId: string;
  lessonTitle: string;
  date: string;
  score: number;
  correctAnswers: number;
  totalQuestions: number;
}

export interface Lesson {
  id: string;
  title: string;
  content: string;
  grade: string;
  section: string; // Changed from semester to section
  questions: QuizQuestion[];
}

export interface QuizQuestion {
  type: "multiple" | "order";
  text: string;
  options?: string[];
  correct?: number;
  items?: string[];
  correctOrder?: number[];
}

export interface ReaderConfig {
  lessonId: string;
  speed: number;
  mode: "rsvp" | "scroll" | "static";
  font: string;
  theme: string;
  fontSize: number;
}
