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
  students_count?: number;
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
  /** Lo cursa este semestre (inscrito en una sección activa). */
  enrolled: boolean;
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

export interface RosterStudent {
  id: number;
  name: string;
  email: string;
  group: { id: number; name: string } | null;
  engagement: Engagement;
  skills: string[];
  preferred_role: PreferredRole | null;
  goal: Goal | null;
  availability: Availability;
  bio: string | null;
  progress_percent: number;
}

export interface ProposalMember {
  id: number;
  name: string;
  skills: string[];
  preferred_role: PreferredRole | null;
  engagement: Engagement;
}

export interface Proposal {
  id: number;
  section_id: number;
  group_size: number;
  source: 'ai' | 'fallback';
  status: 'draft' | 'confirmed' | 'discarded';
  groups: { leader_id: number | null; reason: string; members: ProposalMember[] }[];
}

/** Grupo tal como lo guarda el tablero del docente. */
export interface BoardGroup {
  id: number | null;
  name: string;
  max_members: number;
  leader_id: number | null;
  status?: 'open' | 'closed';
  description: string | null;
  member_ids: number[];
}

export interface Board {
  version: string;
  /** Fecha de cierre de la coevaluación abierta, si hay una. */
  open_round_closes_at?: string | null;
  groups: BoardGroup[];
}

/** Alumno que debía responder una coevaluación (guardado al abrirla). */
export interface RoundParticipant {
  id: number;
  name: string;
  group_id: number | null;
  group: string | null;
  expected: number;
}

/** Detalle de una coevaluación para el docente. */
export type RoundDetail = CoevaluationRound & { participants: RoundParticipant[]; evaluations: RoundEvaluation[] };

export interface CoevaluationRound {
  id: number;
  section_id: number;
  closes_at: string;
  closed_at: string | null;
  is_open: boolean;
  ai_reviewed_at: string | null;
  evaluations_count: number;
  /** Resumen para la lista: quiénes debían responder y cuántos respondieron. */
  participants_count?: number;
  answered_count?: number;
}

export interface RoundEvaluation {
  id: number;
  group: string | null;
  evaluator: { id: number; name: string };
  evaluated: { id: number; name: string };
  contribution: number;
  deadlines: number;
  communication: number;
  score: number;
  comment: string | null;
  ai_flag: string | null;
  annulled_at: string | null;
  alerts: ('discrepancy' | 'ai_contradiction')[];
}

/** "Alto 4,6 (de 7)" o "Sin datos". */
export function engagementText(e: Engagement): string {
  if (e.level === 'none' || e.value === null) {
    return 'Sin datos';
  }
  const value = e.value.toFixed(1).replace('.', ',');
  return `${ENGAGEMENT_LABELS[e.level]} ${value} (de ${e.count})`;
}

export interface MyRound {
  round_id: number;
  closes_at: string;
  subject: string;
  section: string;
  group: string;
  pending: { id: number; name: string }[];
  done: { id: number; name: string }[];
}

export type CvEntryType = 'experience' | 'course' | 'project';

export interface CvEntry {
  id?: number;
  type: CvEntryType;
  title: string;
  organization: string | null;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  url: string | null;
}

export interface Cv {
  name: string;
  email: string;
  career: string | null;
  progress: { approved_credits: number; total_credits: number; percent: number };
  summary: string | null;
  skills: string[];
  links: { github_url: string | null; linkedin_url: string | null; portfolio_url: string | null };
  projects: { group: string; description: string | null; subject: string | null; period: string | null; role: 'leader' | 'member' }[];
  education: { area: string; subjects: string[] }[];
  entries: Record<CvEntryType, CvEntry[]>;
}
