import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';
import { extractApiError } from '../../../core/api-error';
import { CoevaluationRound, RoundEvaluation, Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';
import { OpenRoundData, OpenRoundDialogComponent } from './open-round-dialog.component';

interface Participant {
  id: number;
  name: string;
  group: string;
  done: number;
  expected: number;
}

interface StudentResult {
  id: number;
  name: string;
  group: string | null;
  average: number;
  alerts: number;
  evaluations: RoundEvaluation[];
}

/**
 * Vista "Coevaluación": abrir una con fecha de cierre, seguir quién respondió mientras
 * está abierta y revisar los resultados por alumno, con sus alertas.
 */
@Component({
  selector: 'app-coevaluation-tab',
  imports: [
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSlideToggleModule,
  ],
  template: `
    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (round(); as r) {
      <div class="box status">
        <div>
          <div class="big">
            @if (r.is_open) {
              Abierta hasta el {{ r.closes_at | date: 'dd-MM-yyyy' }}
            } @else {
              Cerrada el {{ (r.closed_at ?? r.closes_at) | date: 'dd-MM-yyyy' }}
            }
          </div>
          <div class="muted">
            {{ answered().length }} de {{ participants().length }} alumnos respondieron, {{ r.evaluations.length }} {{ r.evaluations.length === 1 ? 'evaluación' : 'evaluaciones' }}, {{ alertCount() }} con alertas
          </div>
        </div>
        @if (participants().length > 0) {
          <div class="bar"><i [style.width.%]="(answered().length * 100) / participants().length"></i></div>
        }
        <span class="spacer"></span>
        @if (rounds().length > 1) {
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="compact">
            <mat-label>Coevaluación</mat-label>
            <mat-select [ngModel]="selectedId()" (ngModelChange)="select($event)">
              @for (x of rounds(); track x.id) {
                <mat-option [value]="x.id">
                  {{ x.is_open ? 'Abierta hasta' : 'Cerrada el' }} {{ (x.closed_at ?? x.closes_at) | date: 'dd-MM-yyyy' }}
                </mat-option>
              }
            </mat-select>
          </mat-form-field>
        }
        @if (r.is_open) {
          <button mat-stroked-button type="button" (click)="run(teacher.closeRound(r.id), 'Coevaluación cerrada.')">Cerrar ahora</button>
        } @else {
          @if (!r.ai_reviewed_at) {
            <button mat-stroked-button type="button" (click)="run(teacher.reviewRound(r.id), 'Comentarios revisados con IA.')">
              <mat-icon>auto_awesome</mat-icon>
              Revisar comentarios con IA
            </button>
          }
          @if (canOpen()) {
            <button mat-flat-button type="button" (click)="openRound()">Abrir otra</button>
          }
        }
      </div>

      @if (r.is_open && participants().length > 0) {
        <div class="lists">
          <div class="box">
            <div class="box-header"><strong>Respondieron</strong><span class="count">{{ answered().length }}</span></div>
            <table class="data">
              <tbody>
                @for (p of answered(); track p.id) {
                  <tr>
                    <td>{{ p.name }}</td>
                    <td class="muted">{{ p.group }}</td>
                    <td class="right muted">{{ p.done === p.expected ? 'Completa' : p.done + ' de ' + p.expected }}</td>
                  </tr>
                } @empty {
                  <tr><td class="muted">Nadie ha respondido todavía.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <div class="box">
            <div class="box-header"><strong>Sin responder</strong><span class="count">{{ pending().length }}</span></div>
            <table class="data">
              <tbody>
                @for (p of pending(); track p.id) {
                  <tr>
                    <td>{{ p.name }}</td>
                    <td class="muted">{{ p.group }}</td>
                  </tr>
                } @empty {
                  <tr><td class="muted">Todos respondieron.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @if (!r.is_open && pending().length > 0) {
        <div class="box">
          <div class="box-header"><strong>No respondieron</strong><span class="count">{{ pending().length }}</span></div>
          <table class="data">
            <tbody>
              @for (p of pending(); track p.id) {
                <tr>
                  <td>{{ p.name }}</td>
                  <td class="muted">{{ p.group }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (results().length > 0) {
        <div class="box">
          <div class="box-header">
            <strong>Resultados por alumno</strong>
            <span class="spacer"></span>
            <mat-slide-toggle [ngModel]="onlyAlerts()" (ngModelChange)="onlyAlerts.set($event)">Solo con alertas</mat-slide-toggle>
          </div>
          <table class="data">
            <thead>
              <tr>
                <th>Evaluado</th>
                <th>Grupo</th>
                <th>Promedio (1 a 5)</th>
                <th>Evaluaciones</th>
                <th>Alertas</th>
              </tr>
            </thead>
            <tbody>
              @for (s of visibleResults(); track s.id) {
                <tr class="clickable" (click)="toggle(s.id)">
                  <td>
                    <mat-icon class="chev">{{ expanded().has(s.id) ? 'expand_more' : 'chevron_right' }}</mat-icon>
                    {{ s.name }}
                  </td>
                  <td>{{ s.group }}</td>
                  <td><span [class]="'level ' + level(s.average)">{{ format(s.average) }}</span></td>
                  <td>{{ s.evaluations.length }}</td>
                  <td>
                    @if (s.alerts > 0) {
                      <span class="alert">{{ s.alerts === 1 ? '1 alerta' : s.alerts + ' alertas' }}</span>
                    }
                  </td>
                </tr>
                @if (expanded().has(s.id)) {
                  <tr class="detail">
                    <td colspan="5">
                      <table class="data">
                        <thead>
                          <tr>
                            <th class="indent">Evaluador</th>
                            <th>Aporte, plazos, comunicación</th>
                            <th>Nota</th>
                            <th>Comentario</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (e of s.evaluations; track e.id) {
                            <tr [class.annulled]="e.annulled_at">
                              <td class="indent">{{ e.evaluator.name }}</td>
                              <td class="nowrap">{{ e.contribution }}, {{ e.deadlines }}, {{ e.communication }}</td>
                              <td><strong>{{ format(e.score) }}</strong></td>
                              <td class="comment">
                                @if (e.comment) {
                                  <span>{{ e.comment }}</span>
                                }
                                @if (e.alerts.includes('discrepancy')) {
                                  <span class="alert">Discrepancia: muy por debajo de lo que le pusieron los demás.</span>
                                }
                                @if (e.ai_flag) {
                                  <span class="alert">Revisión IA: {{ e.ai_flag }}</span>
                                }
                                @if (e.annulled_at) {
                                  <span class="muted">Anulada</span>
                                }
                              </td>
                              <td class="right">
                                @if (!e.annulled_at && e.alerts.length > 0) {
                                  <button mat-button type="button" (click)="run(teacher.annul(e.id), 'Evaluación anulada.')">Anular</button>
                                }
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </td>
                  </tr>
                }
              } @empty {
                <tr><td class="muted" colspan="5">No hay evaluaciones con alertas.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    } @else {
      <div class="box status">
        <div>
          <div class="big">Sin coevaluaciones</div>
          <div class="muted">
            @if (groupCount() === 0) {
              La sección aún no tiene grupos.
            } @else {
              {{ groupCount() }} {{ groupCount() === 1 ? 'grupo' : 'grupos' }} con {{ allParticipants() }} alumnos.
            }
          </div>
        </div>
        <span class="spacer"></span>
        @if (canOpen()) {
          <button mat-flat-button type="button" (click)="openRound()">Abrir coevaluación</button>
        }
      </div>
    }
  `,
  styles: [
    `
      .status {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 16px;
        padding: 14px;
        margin-bottom: 16px;
      }

      .big {
        font-size: 15px;
        font-weight: 600;
      }

      .bar {
        width: 200px;
        height: 6px;
        overflow: hidden;
        background: var(--border-soft);
        border-radius: 3px;
      }

      .bar i {
        display: block;
        height: 100%;
        background: var(--uta-blue);
      }

      .spacer {
        flex: 1;
      }

      .compact {
        width: 220px;
        --mat-form-field-container-height: 36px;
        --mat-form-field-container-vertical-padding: 6px;
        --mat-form-field-container-text-size: 13px;
        --mat-select-trigger-text-size: 13px;
      }

      .lists {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        margin-bottom: 16px;
      }

      .lists .box + .box {
        margin-top: 0;
      }

      .box + .box {
        margin-top: 16px;
      }

      .right {
        text-align: right;
      }

      .nowrap {
        white-space: nowrap;
      }

      .clickable {
        cursor: pointer;
      }

      .clickable:hover td {
        background: var(--canvas);
      }

      .chev {
        width: 18px;
        height: 18px;
        margin-right: 4px;
        font-size: 18px;
        vertical-align: -4px;
        color: var(--muted);
      }

      tr.detail > td {
        padding: 0;
        background: #fbfcfd;
      }

      .indent {
        padding-left: 40px !important;
      }

      .comment {
        max-width: 420px;
      }

      .comment span {
        display: block;
      }

      .alert {
        color: var(--low);
        font-size: 12px;
      }

      .annulled td {
        opacity: 0.55;
        text-decoration: line-through;
      }

      @media (max-width: 900px) {
        .lists {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class CoevaluationTabComponent implements OnInit {
  readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly section = input.required<Section>();

  readonly rounds = signal<CoevaluationRound[]>([]);
  readonly selectedId = signal<number | null>(null);
  readonly round = signal<(CoevaluationRound & { evaluations: RoundEvaluation[] }) | null>(null);
  readonly loading = signal(true);
  readonly onlyAlerts = signal(false);
  readonly expanded = signal(new Set<number>());

  readonly groupCount = computed(() => (this.section().groups ?? []).filter((g) => g.members_count > 1).length);
  readonly allParticipants = computed(() =>
    (this.section().groups ?? []).filter((g) => g.members_count > 1).reduce((sum, g) => sum + g.members_count, 0),
  );
  readonly canOpen = computed(
    () => !!this.section().is_active && this.groupCount() > 0 && !this.rounds().some((r) => r.is_open),
  );

  /** Integrantes de grupos con al menos un compañero, y cuántas evaluaciones hicieron. */
  readonly participants = computed<Participant[]>(() => {
    const done = new Map<number, number>();
    for (const e of this.round()?.evaluations ?? []) {
      done.set(e.evaluator.id, (done.get(e.evaluator.id) ?? 0) + 1);
    }
    return (this.section().groups ?? [])
      .filter((g) => (g.members ?? []).length > 1)
      .flatMap((g) =>
        (g.members ?? [])
          .filter((m) => !!m.user)
          .map((m) => ({
            id: m.user!.id,
            name: m.user!.name,
            group: g.name,
            done: done.get(m.user!.id) ?? 0,
            expected: (g.members ?? []).length - 1,
          })),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  });
  readonly answered = computed(() => this.participants().filter((p) => p.done > 0));
  readonly pending = computed(() => this.participants().filter((p) => p.done === 0));

  readonly alertCount = computed(
    () => (this.round()?.evaluations ?? []).filter((e) => e.alerts.length > 0 && !e.annulled_at).length,
  );

  /** Una fila por alumno evaluado: primero los que tienen alertas, luego los de menor promedio. */
  readonly results = computed<StudentResult[]>(() => {
    const byStudent = new Map<number, StudentResult>();
    for (const e of this.round()?.evaluations ?? []) {
      const row = byStudent.get(e.evaluated.id) ?? {
        id: e.evaluated.id,
        name: e.evaluated.name,
        group: e.group,
        average: 0,
        alerts: 0,
        evaluations: [],
      };
      row.evaluations.push(e);
      byStudent.set(e.evaluated.id, row);
    }
    return [...byStudent.values()]
      .map((row) => {
        const valid = row.evaluations.filter((e) => !e.annulled_at);
        return {
          ...row,
          average: valid.length ? valid.reduce((sum, e) => sum + e.score, 0) / valid.length : 0,
          alerts: valid.filter((e) => e.alerts.length > 0).length,
        };
      })
      .sort((a, b) => b.alerts - a.alerts || a.average - b.average);
  });
  readonly visibleResults = computed(() =>
    this.onlyAlerts() ? this.results().filter((r) => r.alerts > 0) : this.results(),
  );

  ngOnInit(): void {
    this.loadRounds();
  }

  loadRounds(): void {
    this.loading.set(true);
    this.teacher.rounds(this.section().id).subscribe({
      next: (response) => {
        this.rounds.set(response.data);
        const keep = this.selectedId() ?? response.data[0]?.id ?? null;
        if (keep) {
          this.select(keep);
        } else {
          this.round.set(null);
          this.loading.set(false);
        }
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notify(extractApiError(error, 'No se pudieron cargar las coevaluaciones.'));
      },
    });
  }

  select(id: number): void {
    if (this.selectedId() !== id) {
      this.expanded.set(new Set());
    }
    this.selectedId.set(id);
    this.teacher.round(id).subscribe({
      next: (response) => {
        this.round.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notify(extractApiError(error, 'No se pudo cargar la coevaluación.'));
      },
    });
  }

  openRound(): void {
    const data: OpenRoundData = { students: this.allParticipants() };
    this.dialog
      .open(OpenRoundDialogComponent, { data, width: '420px' })
      .afterClosed()
      .subscribe((days: number | undefined) => {
        if (!days) {
          return;
        }
        this.selectedId.set(null);
        this.run(this.teacher.openRound(this.section().id, days), 'Coevaluación abierta. Los alumnos recibieron un aviso.');
      });
  }

  toggle(id: number): void {
    const next = new Set(this.expanded());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.expanded.set(next);
  }

  level(value: number): string {
    return value >= 4 ? 'high' : value >= 3 ? 'medium' : 'low';
  }

  format(value: number): string {
    return value.toFixed(1).replace('.', ',');
  }

  run(request: Observable<unknown>, message: string): void {
    request.subscribe({
      next: () => {
        this.notify(message);
        this.loadRounds();
      },
      error: (error: unknown) => this.notify(extractApiError(error, 'No se pudo completar la acción.')),
    });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
