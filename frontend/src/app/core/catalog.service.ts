import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiCollection, ApiResource, Group, Section, Subject } from './models';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}`;

  getSubjects(): Observable<ApiCollection<Subject>> {
    return this.http.get<ApiCollection<Subject>>(`${this.baseUrl}/subjects`);
  }

  getSubject(id: number): Observable<ApiResource<Subject>> {
    return this.http.get<ApiResource<Subject>>(`${this.baseUrl}/subjects/${id}`);
  }

  getSection(id: number): Observable<ApiResource<Section>> {
    return this.http.get<ApiResource<Section>>(`${this.baseUrl}/sections/${id}`);
  }

  getSectionGroups(sectionId: number): Observable<ApiCollection<Group>> {
    return this.http.get<ApiCollection<Group>>(`${this.baseUrl}/sections/${sectionId}/groups`);
  }
}
