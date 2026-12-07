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
