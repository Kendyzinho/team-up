import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiResource } from './models';

export interface StudentSectionStatus {
  id: number;
  subject_id: number;
  subject: string;
  subject_code: string;
  code: string;
  period: string;
  group_mode: 'free' | 'assigned';
  group: { id: number; name: string; is_leader: boolean } | null;
}

export interface StudentDashboard {
  sections: StudentSectionStatus[];
  received_applications: { id: number; applicant: string; group_id: number; group: string; subject: string | null }[];
  pending_sent: number;
  profile_missing: string[];
}

export interface AdminSectionRow {
  id: number;
  subject: string;
  subject_code: string;
  code: string;
  period: string;
  group_mode: 'free' | 'assigned';
  teacher: string | null;
  students_count: number;
  groups_count: number;
  students_with_group: number;
}

export interface AdminDashboard {
  students: number;
  teachers: number;
  subjects: number;
  sections: AdminSectionRow[];
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/dashboard`;

  student(): Observable<ApiResource<StudentDashboard>> {
    return this.http.get<ApiResource<StudentDashboard>>(`${this.baseUrl}/student`);
  }

  admin(): Observable<ApiResource<AdminDashboard>> {
    return this.http.get<ApiResource<AdminDashboard>>(`${this.baseUrl}/admin`);
  }
}
