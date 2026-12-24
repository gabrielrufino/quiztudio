export interface QuestionOption {
  id?: string | null
  text: string
  isCorrect?: boolean | null
}

export interface Question {
  id: string
  description: string
  options: QuestionOption[]
  lesson?: string | null
  lessonKeys?: { ref: string }[] | null
  createdAt?: string
  updatedAt?: string
  _status?: ('draft' | 'published') | null
}

export interface StudentTelegramUser {
  username?: string | null
  firstName?: string | null
  lastName?: string | null
  locale?: string | null
}

export interface Student {
  id: string
  displayName?: string | null
  avatar?: string | null
  email?: string | null
  telegramId?: number | null
  telegram?: {
    user?: StudentTelegramUser | null
    linkedAt?: string | null
    isActive?: boolean | null
  } | null
  streak?: number | null
  lastActiveDate?: string | null
  classes?: (string | Class)[] | null
  createdAt?: string
  updatedAt?: string
}

export interface Answer {
  id: string
  poll_id: string
  question: string | Question
  user: string | Student
  class?: (string | null) | Class
  selected_option?: number | null
  is_correct?: boolean | null
  createdAt?: string
  updatedAt?: string
}

export interface EngagementResult {
  streak: number
  lastActiveDate: string
}

export interface CreateAnswerDTO {
  poll_id: string
  question: string
  user: string
  class?: string | null
}

export interface UpdateAnswerDTO {
  selected_option?: number
  is_correct?: boolean
  class?: string | null
}

export interface Class {
  id: string
  name: string
  description?: string | null
  teacher?: string | null
  students?: string[] | null
  paths?: (string | Path)[] | null
  createdAt?: string
  updatedAt?: string
}

export interface Path {
  id: string
  title: string
  description?: string | null
  isActive?: boolean | null
  sections?: Section[] | null
  usersProgress?: UserProgress[] | null
  createdAt?: string
  updatedAt?: string
  _status?: ('draft' | 'published') | null
}

export interface Section {
  title: string
  slug?: string | null
  themeIcon?: string | null
  description?: string | null
  order: number
  xpReward?: number | null
  id?: string | null
  lessons?: Lesson[] | null
}

export interface LessonStat {
  lessonKey: string
  questionsAttempted: number
  questionsCorrect: number
  attemptStartedAt?: string | null
  completedAt?: string | null
  id?: string | null
}

export interface UserProgress {
  user: string | Student
  completedLessonIds?: { id: string }[] | null
  questionsAnswered?: number | null
  currentPathSectionOrder?: number | null
  lessonStats?: LessonStat[] | null
  id?: string | null
}

export interface ReminderSettings {
  id: string
  enabled: boolean
  daysOfWeek: string[]
  times: string[]
  message?: string | null
  updatedAt?: string
}

export * from './announcement'
export * from './institution'

export interface Contest {
  id: string
  name: string
  description?: string | null
  paths: (string | Path)[]
  classes?: (string | Class)[] | null
  startsAt: string
  endsAt: string
  xpMultiplier?: number | null
  minQuestions?: number | null
  isActive?: boolean | null
  leaderboardVisible?: boolean | null
  createdAt?: string
  updatedAt?: string
}

export interface ContestEntry {
  id: string
  contest: string | Contest
  student: string | Student
  joinedAt?: string
  score?: number | null
  questionsAttempted?: number | null
  questionsCorrect?: number | null
  leaderboardPosition?: number | null
  createdAt?: string
  updatedAt?: string
}

export interface ContestLeaderboardEntry {
  position: number
  studentId: string
  displayName: string
  score: number
  questionsAttempted: number
  questionsCorrect: number
}

export interface Lesson {
  id: string
  sectionTitle?: string | null
  sectionSlug?: string | null
  pathTitle?: string | null
  title: string
  order: number
  xpReward?: number | null
  createdAt?: string
  updatedAt?: string
  _status?: ('draft' | 'published') | null
}
