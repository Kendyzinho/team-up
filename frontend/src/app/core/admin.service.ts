import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiCollection, ApiResource, Section, Subject, User } from './models';

export interface SubjectPayload {
  code: string;
  name: string;
  description?: string | null;
  credits?: number | null;
  is_active?: boolean;
}

export interface SectionPayload {
  subject_id: number;
  teacher_id?: number | null;
  code: string;
  period: string;
  schedule?: string | null;
  room?: string | null;
  is_active?: boolean;
}

export interface UserPayload {
  name: string;
  email: string;
  password?: string;
  role: 'student' | 'teacher' | 'admin';
  career?: string | null;
  is_active?: boolean;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin`;

  getSubjects(): Observable<ApiCollection<Subject>> {
    return this.http.get<ApiCollection<Subject>>(`${this.baseUrl}/subjects`);
  }

  createSubject(payload: SubjectPayload): Observable<ApiResource<Subject>> {
    return this.http.post<ApiResource<Subject>>(`${this.baseUrl}/subjects`, payload);
  }

  updateSubject(id: number, payload: Partial<SubjectPayload>): Observable<ApiResource<Subject>> {
    return this.http.patch<ApiResource<Subject>>(`${this.baseUrl}/subjects/${id}`, payload);
  }

  deleteSubject(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/subjects/${id}`);
  }

  getSections(): Observable<ApiCollection<Section>> {
    return this.http.get<ApiCollection<Section>>(`${this.baseUrl}/sections`);
  }

  createSection(payload: SectionPayload): Observable<ApiResource<Section>> {
    return this.http.post<ApiResource<Section>>(`${this.baseUrl}/sections`, payload);
  }

  updateSection(id: number, payload: Partial<SectionPayload>): Observable<ApiResource<Section>> {
    return this.http.patch<ApiResource<Section>>(`${this.baseUrl}/sections/${id}`, payload);
  }

  deleteSection(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/sections/${id}`);
  }

  getUsers(role?: string): Observable<ApiCollection<User>> {
    const query = role ? `?role=${role}` : '';

    return this.http.get<ApiCollection<User>>(`${this.baseUrl}/users${query}`);
  }

  createUser(payload: UserPayload): Observable<ApiResource<User>> {
    return this.http.post<ApiResource<User>>(`${this.baseUrl}/users`, payload);
  }

  updateUser(id: number, payload: Partial<UserPayload>): Observable<ApiResource<User>> {
    return this.http.patch<ApiResource<User>>(`${this.baseUrl}/users/${id}`, payload);
  }

  deleteUser(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/users/${id}`);
  }
}
