import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ApiCollection,
  ApiResource,
  Board,
  CoevaluationRound,
  Proposal,
  RosterStudent,
  RoundDetail,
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

  /** Propuesta de la IA; con userIds reparte solo a esos alumnos (los de "Sin grupo" del tablero). */
  propose(sectionId: number, groupSize: number, userIds?: number[]): Observable<ApiResource<Proposal>> {
    return this.http.post<ApiResource<Proposal>>(`${this.baseUrl}/sections/${sectionId}/proposals`, {
      group_size: groupSize,
      user_ids: userIds,
    });
  }

  board(sectionId: number): Observable<ApiResource<Board>> {
    return this.http.get<ApiResource<Board>>(`${this.baseUrl}/sections/${sectionId}/board`);
  }

  saveBoard(sectionId: number, board: Board): Observable<{ message: string; data: Board }> {
    return this.http.put<{ message: string; data: Board }>(`${this.baseUrl}/sections/${sectionId}/board`, board);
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

  round(roundId: number): Observable<ApiResource<RoundDetail>> {
    return this.http.get<ApiResource<RoundDetail>>(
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

  deleteGroup(groupId: number): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/groups/${groupId}`);
  }
}
