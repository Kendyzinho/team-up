export type Role = 'student' | 'teacher' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  career?: string | null;
  is_active: boolean;
}

export interface Subject {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  credits?: number | null;
  semester?: number | null;
  area?: string | null;
  is_active: boolean;
  sections_count?: number;
  sections?: Section[];
}

export interface Section {
  id: number;
  code: string;
  period: string;
  schedule?: string | null;
  room?: string | null;
  is_active: boolean;
  group_mode?: 'free' | 'assigned';
  subject?: Subject;
  teacher?: User | null;
  groups_count?: number;
  groups?: Group[];
}

export interface GroupMember {
  id: number;
  role: 'leader' | 'member';
  joined_at: string;
  user?: User;
}

export interface Group {
  id: number;
  name: string;
  description?: string | null;
  max_members: number;
  status: 'open' | 'closed';
  members_count: number;
  available_slots: number;
  is_full: boolean;
  leader?: User | null;
  section?: Section;
  members?: GroupMember[];
  applications_count?: number;
  created_at?: string;
}

export interface Application {
  id: number;
  message?: string | null;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
  reviewed_at?: string | null;
  user?: User;
  group?: Group;
}

export interface AppNotification {
  id: string;
  type?: string | null;
  title?: string | null;
  message?: string | null;
  data?: Record<string, unknown>;
  read_at?: string | null;
  created_at: string;
}

export interface ApiResource<T> {
  data: T;
}

export interface ApiCollection<T> {
  data: T[];
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface NotificationResponse {
  data: AppNotification[];
  unread_count: number;
}

export interface NotificationItemResponse {
  data: AppNotification;
  unread_count: number;
}

export type PreferredRole = 'lead' | 'dev' | 'design' | 'docs' | 'testing';
export type Goal = 'pass' | 'grade' | 'learn';
export type Day = 'lun' | 'mar' | 'mie' | 'jue' | 'vie' | 'sab';
export type Slot = 'm' | 't' | 'n';
export type Availability = Partial<Record<Day, Slot[]>>;
export type EngagementLevel = 'high' | 'medium' | 'low' | 'none';

export const ROLE_LABELS: Record<PreferredRole, string> = {
  lead: 'Líder o coordinación',
  dev: 'Desarrollo',
  design: 'Diseño',
  docs: 'Documentación',
  testing: 'Testing',
};

export const GOAL_LABELS: Record<Goal, string> = {
  pass: 'Aprobar',
  grade: 'Buena nota',
  learn: 'Aprender lo más posible',
};

export const DAY_LABELS: Record<Day, string> = {
  lun: 'Lunes',
  mar: 'Martes',
  mie: 'Miércoles',
  jue: 'Jueves',
  vie: 'Viernes',
  sab: 'Sábado',
};

export const SLOT_LABELS: Record<Slot, string> = { m: 'Mañana', t: 'Tarde', n: 'Noche' };

export const ENGAGEMENT_LABELS: Record<EngagementLevel, string> = {
  high: 'Alto',
  medium: 'Medio',
  low: 'Bajo',
  none: 'Sin datos',
};

export interface Engagement {
  level: EngagementLevel;
  value: number | null;
  count: number;
}

export interface CurriculumSubject {
  id: number;
  code: string;
  name: string;
  credits: number;
  area: string;
  approved: boolean;
}

export interface Curriculum {
  semesters: { number: number; subjects: CurriculumSubject[] }[];
  approved_credits: number;
  total_credits: number;
  percent: number;
}

export interface Skill {
  id: number;
  name: string;
}

export interface StudentProfile {
  skills: number[];
  preferred_role: PreferredRole | null;
  availability: Availability;
  goal: Goal | null;
  bio: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
}

export interface Classmate {
  id: number;
  name: string;
  skills: string[];
  preferred_role: PreferredRole | null;
  past_projects: { group: string; subject: string | null; period: string | null }[];
}
