import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiCollection, ApiResource, Section } from './models';

@Injectable({ providedIn: 'root' })
export class TeacherService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/teacher`;

  getSections(): Observable<ApiCollection<Section>> {
    return this.http.get<ApiCollection<Section>>(`${this.baseUrl}/sections`);
  }

  getSection(id: number): Observable<ApiResource<Section>> {
    return this.http.get<ApiResource<Section>>(`${this.baseUrl}/sections/${id}`);
  }

  exportCsv(sectionId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/sections/${sectionId}/export`, {
      responseType: 'blob',
    });
  }
}
