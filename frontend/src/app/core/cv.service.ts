import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiResource, Cv, CvEntry } from './models';

@Injectable({ providedIn: 'root' })
export class CvService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/my/cv`;

  get(): Observable<ApiResource<Cv>> {
    return this.http.get<ApiResource<Cv>>(this.baseUrl);
  }

  generateSummary(): Observable<ApiResource<{ summary: string }>> {
    return this.http.post<ApiResource<{ summary: string }>>(`${this.baseUrl}/summary`, {});
  }

  saveSummary(summary: string | null): Observable<unknown> {
    return this.http.put(`${this.baseUrl}/summary`, { summary });
  }

  addEntry(entry: CvEntry): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/entries`, entry);
  }

  deleteEntry(id: number): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/entries/${id}`);
  }

  pdf(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/pdf`, { responseType: 'blob' });
  }
}
