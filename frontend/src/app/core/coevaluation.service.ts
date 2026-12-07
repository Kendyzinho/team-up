import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiCollection, MyRound } from './models';

export interface EvaluationPayload {
  evaluated_id: number;
  contribution: number;
  deadlines: number;
  communication: number;
  comment: string | null;
}

@Injectable({ providedIn: 'root' })
export class CoevaluationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  myRounds(): Observable<ApiCollection<MyRound>> {
    return this.http.get<ApiCollection<MyRound>>(`${this.baseUrl}/my/coevaluations`);
  }

  evaluate(roundId: number, payload: EvaluationPayload): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/coevaluations/${roundId}/evaluations`, payload);
  }
}
