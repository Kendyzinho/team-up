import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, model, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';
import { extractApiError } from '../../../core/api-error';
import { CoevaluationRound, RoundDetail, RoundEvaluation } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';

/** Integrante que debía responder, con lo que hizo y lo que recibió. */
interface Member {
  id: number;
  name: string;
  /** Nombre corto para la columna "Faltan": el de pila, salvo que se repita. */
  short: string;
  done: number;
  expected: number;
  received: RoundEvaluation[];
  average: number | null;
  alerts: number;
}

interface GroupRow {
  key: string;
  name: string;
  members: Member[];
  completed: number;
  missing: Member[];
  alerts: number;
}

/**
 * Una coevaluación de la sección, plegable. Todo se ordena por grupo: mientras está
 * abierta muestra el avance (quién falta); cerrada, los resultados por grupo, que se
 * despliegan por integrante y por evaluación recibida.
 */
@Component({
  selector: 'app-round-panel',
  imports: [DatePipe, MatButtonModule, MatIconModule, MatProgressBarModule],
  template: `
    <section class="box round">
      <div class="head" role="button" tabindex="0" [attr.aria-expanded]="expanded()" (click)="toggle()" (keydown.enter)="toggle()">
        <mat-icon class="chev">{{ expanded() ? 'expand_more' : 'chevron_right' }}</mat-icon>
        <div class="title">
          <strong>Coevaluación {{ number() }}</strong>
          <span [class.open]="round().is_open" class="state">
            @if (round().is_open) {
              Abierta hasta el {{ round().closes_at | date: 'dd-MM-yyyy' }}
            } @else {
              Cerrada el {{ (round().closed_at ?? round().closes_at) | date: 'dd-MM-yyyy' }}
            }
          </span>
          <span class="muted summary">{{ summary() }}</span>
        </div>
        @if (round().is_open && total() > 0) {
          <div class="bar"><i [style.width.%]="(completedCount() * 100) / total()"></i></div>
        }
        <span class="spacer"></span>
        @if (round().is_open) {
          <button mat-stroked-button type="button" (click)="$event.stopPropagation(); run(teacher.closeRound(round().id), 'Coevaluación cerrada.')">
            Cerrar ahora
          </button>
        } @else if (!round().ai_reviewed_at && round().evaluations_count > 0) {
          <button mat-stroked-button type="button" (click)="$event.stopPropagation(); run(teacher.reviewRound(round().id), 'Comentarios revisados con IA.')">
            <mat-icon>auto_awesome</mat-icon>
            Revisar comentarios con IA
          </button>
        }
      </div>

      @if (expanded() && total() > 0) {
        <div class="body">
          @if (!detail()) {
            <mat-progress-bar mode="indeterminate" />
          } @else if (round().is_open) {
            <!-- Abierta: solo el avance por grupo. -->
            <table class="data">
              <thead>
                <tr>
                  <th>Grupo</th>
                  <th>Respondieron</th>
                  <th>Faltan</th>
                </tr>
              </thead>
              <tbody>
                @for (g of groups(); track g.key) {
                  <tr class="clickable" (click)="flip(openGroups, g.key)">
                    <td>
                      <mat-icon class="chev small">{{ openGroups().has(g.key) ? 'expand_more' : 'chevron_right' }}</mat-icon>
                      <strong>{{ g.name }}</strong>
                    </td>
                    <td class="nowrap">{{ g.completed }} de {{ g.members.length }}</td>
                    <td [class.muted]="g.missing.length === 0">
                      @if (g.missing.length === 0) {
                        Completo
                      } @else {
                        {{ missingText(g) }}
                      }
                    </td>
                  </tr>
                  <!-- Estado de cada integrante, sin notas: son parciales mientras está abierta. -->
                  @if (openGroups().has(g.key)) {
                    @for (m of byStatus(g); track m.id) {
                      <tr class="member">
                        <td class="indent">{{ m.name }}</td>
                        <td colspan="2" [class.missing]="m.done === 0" [class.done]="m.done >= m.expected">{{ openStatus(m) }}</td>
                      </tr>
                    }
                  }
                }
              </tbody>
            </table>
          } @else {
            <!-- Cerrada: resultados por grupo, por integrante y por evaluación. -->
            <table class="data">
              <thead>
                <tr>
                  <th>Grupo</th>
                  <th>Promedio recibido (1 a 5)</th>
                  <th>Respondieron</th>
                  <th>Alertas</th>
                </tr>
              </thead>
              <tbody>
                @for (g of groups(); track g.key) {
                  <tr class="clickable" (click)="flip(openGroups, g.key)">
                    <td>
                      <mat-icon class="chev small">{{ openGroups().has(g.key) ? 'expand_more' : 'chevron_right' }}</mat-icon>
                      <strong>{{ g.name }}</strong>
                    </td>
                    <td></td>
                    <td>{{ g.completed }} de {{ g.members.length }}</td>
                    <td>
                      @if (g.alerts > 0) {
                        <span class="alert">{{ g.alerts === 1 ? '1 alerta' : g.alerts + ' alertas' }}</span>
                      }
                    </td>
                  </tr>
                  @if (openGroups().has(g.key)) {
                    @for (m of g.members; track m.id) {
                      <tr class="member clickable" (click)="flip(openMembers, m.id)">
                        <td class="indent">
                          <mat-icon class="chev small">{{ openMembers().has(m.id) ? 'expand_more' : 'chevron_right' }}</mat-icon>
                          {{ m.name }}
                        </td>
                        <td><span [class]="'level ' + level(m.average)">{{ format(m.average) }}</span></td>
                        <td [class.missing]="m.done < m.expected">{{ answerText(m) }}</td>
                        <td>
                          @if (m.alerts > 0) {
                            <span class="alert">{{ m.alerts === 1 ? '1 alerta' : m.alerts + ' alertas' }}</span>
                          }
                        </td>
                      </tr>
                      @if (openMembers().has(m.id)) {
                        <tr class="detail">
                          <td colspan="4">
                            @if (m.received.length === 0) {
                              <p class="muted no-evals">Nadie lo evaluó.</p>
                            } @else {
                              <table class="data">
                                <thead>
                                  <tr>
                                    <th class="indent2">Evaluador</th>
                                    <th>Aporte, plazos, comunicación</th>
                                    <th>Nota</th>
                                    <th>Comentario</th>
                                    <th></th>
                                  </tr>
                                </thead>
                                <tbody>
                                  @for (e of m.received; track e.id) {
                                    <tr [class.annulled]="e.annulled_at">
                                      <td class="indent2">{{ e.evaluator.name }}</td>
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
                            }
                          </td>
                        </tr>
                      }
                    }
                  }
                }
              </tbody>
            </table>
          }
        </div>
      }
    </section>
  `,
  styles: [
    `
      .round {
        margin-bottom: 12px;
      }

      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 14px;
        padding: 12px 14px;
        cursor: pointer;
      }

      .head:hover {
        background: var(--canvas);
      }

      .title {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 4px 12px;
      }

      .state.open {
        color: var(--high);
        font-weight: 500;
      }

      .summary {
        font-size: 13px;
      }

      .chev {
        color: var(--muted);
      }

      .chev.small {
        width: 18px;
        height: 18px;
        margin-right: 4px;
        font-size: 18px;
        vertical-align: -4px;
      }

      .bar {
        width: 160px;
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

      .body {
        border-top: 1px solid var(--border);
      }

      .nowrap {
        white-space: nowrap;
      }

      .right {
        text-align: right;
      }

      .clickable {
        cursor: pointer;
      }

      .clickable:hover td {
        background: var(--canvas);
      }

      tr.member td {
        background: #fbfcfd;
      }

      .indent {
        padding-left: 36px !important;
      }

      .indent2 {
        padding-left: 62px !important;
      }

      .missing {
        color: var(--low);
      }

      .done {
        color: var(--high);
      }

      tr.detail > td {
        padding: 0;
        background: #fbfcfd;
      }

      .no-evals {
        margin: 8px 0 8px 62px;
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
    `,
  ],
})
export class RoundPanelComponent {
  readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);

  readonly round = input.required<CoevaluationRound>();
  readonly number = input.required<number>();
  readonly expanded = model(false);
  /** Cambió el estado de la coevaluación (cerrada, revisada): la lista se recarga. */
  readonly changed = output<void>();

  readonly detail = signal<RoundDetail | null>(null);
  readonly openGroups = signal(new Set<string>());
  readonly openMembers = signal(new Set<number>());

  readonly total = computed(() => this.detail()?.participants.length ?? this.round().participants_count ?? 0);
  readonly completedCount = computed(() =>
    this.detail() ? this.groups().reduce((sum, g) => sum + g.completed, 0) : (this.round().answered_count ?? 0),
  );
  readonly summary = computed(() =>
    this.total() === 0
      ? 'Ningún alumno tenía grupo cuando se abrió.'
      : `${this.completedCount()} de ${this.total()} respondieron`,
  );

  /**
   * Grupos según la foto guardada al abrirla. Abierta: primero los que tienen más
   * pendientes. Cerrada: primero los que tienen alertas. El promedio es de cada
   * integrante (lo que recibió), no del grupo.
   */
  readonly groups = computed<GroupRow[]>(() => {
    const d = this.detail();
    if (!d) {
      return [];
    }
    const done = new Map<number, number>();
    const received = new Map<number, RoundEvaluation[]>();
    for (const e of d.evaluations) {
      done.set(e.evaluator.id, (done.get(e.evaluator.id) ?? 0) + 1);
      received.set(e.evaluated.id, [...(received.get(e.evaluated.id) ?? []), e]);
    }
    const firstNames = d.participants.map((p) => p.name.split(' ')[0]);
    const repeated = new Set(firstNames.filter((n, i) => firstNames.indexOf(n) !== i));

    const byGroup = new Map<string, GroupRow>();
    for (const p of d.participants) {
      const key = String(p.group_id ?? p.group ?? '');
      const row = byGroup.get(key) ?? { key, name: p.group ?? 'Sin grupo', members: [], completed: 0, missing: [], alerts: 0 };
      const got = received.get(p.id) ?? [];
      const valid = got.filter((e) => !e.annulled_at);
      const first = p.name.split(' ')[0];
      const member: Member = {
        id: p.id,
        name: p.name,
        short: repeated.has(first) ? p.name : first,
        done: done.get(p.id) ?? 0,
        expected: p.expected,
        received: got,
        average: valid.length ? valid.reduce((sum, e) => sum + e.score, 0) / valid.length : null,
        alerts: valid.filter((e) => e.alerts.length > 0).length,
      };
      row.members.push(member);
      byGroup.set(key, row);
    }

    const rows = [...byGroup.values()].map((g) => {
      return {
        ...g,
        members: [...g.members].sort((a, b) => b.alerts - a.alerts || (a.average ?? 9) - (b.average ?? 9)),
        completed: g.members.filter((m) => m.done >= m.expected).length,
        missing: g.members.filter((m) => m.done < m.expected),
        alerts: g.members.reduce((s, m) => s + m.alerts, 0),
      };
    });

    return this.round().is_open
      ? rows.sort((a, b) => b.missing.length - a.missing.length || a.name.localeCompare(b.name, 'es', { numeric: true }))
      : rows.sort((a, b) => b.alerts - a.alerts || a.name.localeCompare(b.name, 'es', { numeric: true }));
  });

  constructor() {
    // El detalle se pide la primera vez que se despliega.
    effect(() => {
      if (this.expanded() && !this.detail() && this.total() > 0) {
        this.load();
      }
    });
  }

  toggle(): void {
    this.expanded.update((v) => !v);
  }

  flip<T>(set: ReturnType<typeof signal<Set<T>>>, key: T): void {
    const next = new Set(set());
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    set.set(next);
  }

  /** "Pablo, Matías (1 de 4)": quiénes faltan y cuánto llevan si empezaron. */
  missingText(g: GroupRow): string {
    return g.missing.map((m) => (m.done > 0 ? `${m.short} (${m.done} de ${m.expected})` : m.short)).join(', ');
  }

  /** Primero quienes no han respondido, luego a medias y al final los que terminaron. */
  byStatus(g: GroupRow): Member[] {
    const rank = (m: Member) => (m.done === 0 ? 0 : m.done < m.expected ? 1 : 2);
    return [...g.members].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }

  openStatus(m: Member): string {
    if (m.done >= m.expected) {
      return 'Respondió';
    }
    return m.done === 0 ? 'No ha respondido' : `Respondió ${m.done} de ${m.expected}`;
  }

  answerText(m: Member): string {
    if (m.done >= m.expected) {
      return 'Respondió';
    }
    return m.done === 0 ? 'No respondió' : `Respondió ${m.done} de ${m.expected}`;
  }

  level(value: number | null): string {
    if (value === null) {
      return 'none';
    }
    return value >= 4 ? 'high' : value >= 3 ? 'medium' : 'low';
  }

  format(value: number | null): string {
    return value === null ? 'Sin datos' : value.toFixed(1).replace('.', ',');
  }

  run(request: Observable<unknown>, message: string): void {
    request.subscribe({
      next: () => {
        this.notify(message);
        this.load();
        this.changed.emit();
      },
      error: (error: unknown) => this.notify(extractApiError(error, 'No se pudo completar la acción.')),
    });
  }

  private load(): void {
    this.teacher.round(this.round().id).subscribe({
      next: (response) => this.detail.set(response.data),
      error: (error: unknown) => this.notify(extractApiError(error, 'No se pudo cargar la coevaluación.')),
    });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
