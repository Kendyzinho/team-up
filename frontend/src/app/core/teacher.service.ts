import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ApiCollection,
  ApiResource,
  CoevaluationRound,
  Proposal,
  RosterStudent,
  RoundEvaluation,
  Section,
} from './models';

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

  roster(sectionId: number): Observable<ApiCollection<RosterStudent>> {
    return this.http.get<ApiCollection<RosterStudent>>(`${this.baseUrl}/sections/${sectionId}/roster`);
  }

  setMode(sectionId: number, groupMode: 'free' | 'assigned'): Observable<unknown> {
    return this.http.patch(`${this.baseUrl}/sections/${sectionId}/mode`, { group_mode: groupMode });
  }

  propose(sectionId: number, groupSize: number): Observable<ApiResource<Proposal>> {
    return this.http.post<ApiResource<Proposal>>(`${this.baseUrl}/sections/${sectionId}/proposals`, {
      group_size: groupSize,
    });
  }

  moveInProposal(proposalId: number, userId: number, toGroup: number): Observable<ApiResource<Proposal>> {
    return this.http.patch<ApiResource<Proposal>>(`${this.baseUrl}/proposals/${proposalId}/move`, {
      user_id: userId,
      to_group: toGroup,
    });
  }

  confirmProposal(proposalId: number): Observable<ApiResource<Proposal>> {
    return this.http.post<ApiResource<Proposal>>(`${this.baseUrl}/proposals/${proposalId}/confirm`, {});
  }

  rounds(sectionId: number): Observable<ApiCollection<CoevaluationRound>> {
    return this.http.get<ApiCollection<CoevaluationRound>>(`${this.baseUrl}/sections/${sectionId}/coevaluations`);
  }

  openRound(sectionId: number, days: number): Observable<ApiResource<CoevaluationRound>> {
    return this.http.post<ApiResource<CoevaluationRound>>(`${this.baseUrl}/sections/${sectionId}/coevaluations`, { days });
  }

  round(roundId: number): Observable<ApiResource<CoevaluationRound & { evaluations: RoundEvaluation[] }>> {
    return this.http.get<ApiResource<CoevaluationRound & { evaluations: RoundEvaluation[] }>>(
      `${this.baseUrl}/coevaluations/${roundId}`,
    );
  }

  closeRound(roundId: number): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/coevaluations/${roundId}/close`, {});
  }

  reviewRound(roundId: number): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/coevaluations/${roundId}/review`, {});
  }

  annul(evaluationId: number): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/evaluations/${evaluationId}/annul`, {});
  }

  addMember(groupId: number, userId: number): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/groups/${groupId}/members`, { user_id: userId });
  }

  moveMember(groupId: number, userId: number, toGroupId: number): Observable<unknown> {
    return this.http.patch(`${this.baseUrl}/groups/${groupId}/members/${userId}/move`, { to_group_id: toGroupId });
  }

  removeMember(groupId: number, userId: number): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/groups/${groupId}/members/${userId}`);
  }

  setLeader(groupId: number, userId: number): Observable<unknown> {
    return this.http.patch(`${this.baseUrl}/groups/${groupId}/leader`, { user_id: userId });
  }

  createGroup(
    sectionId: number,
    payload: { name?: string | null; max_members: number; member_ids: number[]; leader_id?: number | null },
  ): Observable<{ message: string; group_id: number }> {
    return this.http.post<{ message: string; group_id: number }>(`${this.baseUrl}/sections/${sectionId}/groups`, payload);
  }

  deleteGroup(groupId: number): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/groups/${groupId}`);
  }
}
