import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiCollection, ApiResource, Application } from './models';

@Injectable({ providedIn: 'root' })
export class ApplicationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}`;

  mine(): Observable<ApiCollection<Application>> {
    return this.http.get<ApiCollection<Application>>(`${this.baseUrl}/my/applications`);
  }

  /** Pendientes a los grupos que lidera el usuario. */
  received(): Observable<ApiCollection<Application>> {
    return this.http.get<ApiCollection<Application>>(`${this.baseUrl}/my/applications/received`);
  }

  byGroup(groupId: number, status?: string): Observable<ApiCollection<Application>> {
    const query = status ? `?status=${status}` : '';

    return this.http.get<ApiCollection<Application>>(
      `${this.baseUrl}/groups/${groupId}/applications${query}`,
    );
  }

  apply(groupId: number, message?: string | null): Observable<ApiResource<Application>> {
    return this.http.post<ApiResource<Application>>(
      `${this.baseUrl}/groups/${groupId}/applications`,
      { message },
    );
  }

  decide(
    applicationId: number,
    status: 'accepted' | 'rejected',
  ): Observable<ApiResource<Application>> {
    return this.http.patch<ApiResource<Application>>(
      `${this.baseUrl}/applications/${applicationId}`,
      { status },
    );
  }

  cancel(applicationId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.baseUrl}/applications/${applicationId}`,
    );
  }
}
