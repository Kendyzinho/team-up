import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiCollection, ApiResource, Classmate, Curriculum, Skill, StudentProfile } from './models';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  curriculum(): Observable<Curriculum> {
    return this.http.get<Curriculum>(`${this.baseUrl}/my/curriculum`);
  }

  skills(): Observable<ApiCollection<Skill>> {
    return this.http.get<ApiCollection<Skill>>(`${this.baseUrl}/skills`);
  }

  profile(): Observable<ApiResource<StudentProfile>> {
    return this.http.get<ApiResource<StudentProfile>>(`${this.baseUrl}/my/profile`);
  }

  saveProfile(profile: StudentProfile): Observable<ApiResource<StudentProfile>> {
    return this.http.put<ApiResource<StudentProfile>>(`${this.baseUrl}/my/profile`, profile);
  }

  classmates(sectionId: number, filters: { skill?: number | null; role?: string | null }): Observable<ApiCollection<Classmate>> {
    let params = new HttpParams();
    if (filters.skill) {
      params = params.set('skill', filters.skill);
    }
    if (filters.role) {
      params = params.set('role', filters.role);
    }
    return this.http.get<ApiCollection<Classmate>>(`${this.baseUrl}/sections/${sectionId}/classmates`, { params });
  }
}
