import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiCollection, ApiResource, Group } from './models';

export interface CreateGroupPayload {
  section_id: number;
  name: string;
  description?: string | null;
  max_members: number;
}

export interface UpdateGroupPayload {
  name?: string;
  description?: string | null;
  max_members?: number;
  status?: 'open' | 'closed';
}

@Injectable({ providedIn: 'root' })
export class GroupService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}`;

  myGroups(): Observable<ApiCollection<Group>> {
    return this.http.get<ApiCollection<Group>>(`${this.baseUrl}/my/groups`);
  }

  get(id: number): Observable<ApiResource<Group>> {
    return this.http.get<ApiResource<Group>>(`${this.baseUrl}/groups/${id}`);
  }

  create(payload: CreateGroupPayload): Observable<ApiResource<Group>> {
    return this.http.post<ApiResource<Group>>(`${this.baseUrl}/groups`, payload);
  }

  update(id: number, payload: UpdateGroupPayload): Observable<ApiResource<Group>> {
    return this.http.patch<ApiResource<Group>>(`${this.baseUrl}/groups/${id}`, payload);
  }

  delete(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/groups/${id}`);
  }

  leave(id: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/groups/${id}/leave`, {});
  }

  removeMember(groupId: number, memberId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.baseUrl}/groups/${groupId}/members/${memberId}`,
    );
  }
}
