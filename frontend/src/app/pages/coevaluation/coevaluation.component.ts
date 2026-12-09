import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { concatMap, from, toArray } from 'rxjs';
import { extractApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { CoevaluationService } from '../../core/coevaluation.service';
import { MyRound } from '../../core/models';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../shared/confirm-dialog.component';

interface Draft {
  contribution: number | null;
  deadlines: number | null;
  communication: number | null;
  comment: string;
}

const ASPECTS: { key: 'contribution' | 'deadlines' | 'communication'; label: string; short: string }[] = [
  { key: 'contribution', label: 'Aporte al trabajo', short: 'Aporte' },
  { key: 'deadlines', label: 'Cumplimiento de plazos', short: 'Plazos' },
  { key: 'communication', label: 'Comunicación con el grupo', short: 'Comunicación' },
];

/**
 * Coevaluación del alumno en tres pasos: lista de ramos, un compañero a la vez
 * (nada se envía todavía) y una revisión final donde corrige y envía todo junto.
 * El borrador se guarda en el navegador para no perderlo si sale a mitad de camino.
 */
@Component({
  selector: 'app-coevaluation',
  imports: [
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  template: `
    <section class="page">
      @if (loading()) {
        <h1>Coevaluación</h1>
        <mat-progress-bar mode="indeterminate" />
      } @else if (active(); as round) {
        <button mat-button type="button" class="back" (click)="close()">
          <mat-icon>arrow_back</mat-icon>
          Coevaluación
        </button>
        <h1>{{ round.subject }}</h1>
        <p class="muted">
          Sección {{ round.section }}, {{ round.group }}. Cierra el {{ round.closes_at | date: 'dd-MM-yyyy' }}.
          Tus compañeros no sabrán qué nota les pusiste.
        </p>

        @if (reviewing()) {
          <!-- Paso 3: revisar y enviar todo junto. -->
          <h2 class="title">Revisa antes de enviar</h2>
          <div class="box review">
            <table class="data">
              <thead>
                <tr>
                  <th>Compañero</th>
                  @for (aspect of aspects; track aspect.key) {
                    <th>{{ aspect.short }}</th>
                  }
                  <th>Comentario</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (mate of round.pending; track mate.id; let i = $index) {
                  @let d = draft(round.round_id, mate.id);
                  <tr>
                    <td><strong>{{ mate.name }}</strong></td>
                    @for (aspect of aspects; track aspect.key) {
                      <td>{{ d[aspect.key] }}</td>
                    }
                    <td class="muted comment-cell">{{ d.comment || 'Sin comentario' }}</td>
                    <td class="right">
                      <button mat-button type="button" (click)="edit(i)">Editar</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (sendError()) {
            <p class="error">{{ sendError() }}</p>
          }
          <div class="actions wide">
            <button mat-button type="button" [disabled]="sending()" (click)="edit(round.pending.length - 1)">Anterior</button>
            <button mat-flat-button type="button" [disabled]="sending()" (click)="sendAll(round)">Enviar coevaluación</button>
          </div>
        } @else if (round.pending[step()]; as mate) {
          <!-- Paso 2: un compañero a la vez; nada se envía todavía. -->
          @let d = draft(round.round_id, mate.id);
          <div class="step">
            <span>Compañero {{ step() + 1 }} de {{ round.pending.length }}</span>
            <div class="bar"><i [style.width.%]="(step() * 100) / round.pending.length"></i></div>
          </div>

          <mat-card class="mate">
            <mat-card-content>
              <h2>{{ mate.name }}</h2>
              <p class="muted scale">Escala: 1 muy bajo, 5 excelente.</p>
              @for (aspect of aspects; track aspect.key) {
                <div class="aspect">
                  <span>{{ aspect.label }}</span>
                  <mat-button-toggle-group
                    [ngModel]="d[aspect.key]"
                    (ngModelChange)="d[aspect.key] = $event; persist(round)"
                    [attr.aria-label]="aspect.label + ' de ' + mate.name"
                  >
                    @for (n of scale; track n) {
                      <mat-button-toggle [value]="n">{{ n }}</mat-button-toggle>
                    }
                  </mat-button-toggle-group>
                </div>
              }
              <mat-form-field appearance="outline" class="comment">
                <mat-label>{{ needsComment(d) ? 'Comentario (obligatorio si pones 1 o 2)' : 'Comentario (opcional)' }}</mat-label>
                <textarea matInput rows="3" maxlength="1000" [ngModel]="d.comment" (ngModelChange)="d.comment = $event; persist(round)"></textarea>
              </mat-form-field>
              @if (stepError()) {
                <p class="error">{{ stepError() }}</p>
              }
              <div class="actions">
                @if (step() > 0 && !fromReview()) {
                  <button mat-button type="button" (click)="go(step() - 1)">Anterior</button>
                }
                <span class="spacer"></span>
                <button mat-flat-button type="button" (click)="next(round, d)">
                  {{ fromReview() || step() === round.pending.length - 1 ? 'Revisar' : 'Siguiente' }}
                </button>
              </div>
            </mat-card-content>
          </mat-card>
        }
      } @else {
        <!-- Paso 1: un ramo por fila, primero los que faltan. -->
        <h1>Coevaluación</h1>
        @if (rounds().length === 0) {
          <p class="muted">No tienes coevaluaciones abiertas.</p>
        } @else {
          <div class="box">
            <table class="data">
              <tbody>
                @for (round of sorted(); track round.round_id) {
                  <tr>
                    <td>
                      <strong>{{ round.subject }}</strong>
                      <div class="muted small">Sección {{ round.section }}, {{ round.group }}</div>
                    </td>
                    <td class="nowrap">
                      @if (round.pending.length === 0) {
                        <span class="complete">Enviada</span>
                      } @else if (hasDraft(round)) {
                        Sin enviar
                      } @else {
                        {{ round.pending.length }} {{ round.pending.length === 1 ? 'compañero' : 'compañeros' }} por evaluar
                      }
                    </td>
                    <td class="muted nowrap">Cierra el {{ round.closes_at | date: 'dd-MM-yyyy' }}</td>
                    <td class="right">
                      @if (round.pending.length > 0) {
                        <button mat-flat-button type="button" (click)="open(round)">
                          {{ hasDraft(round) ? 'Continuar' : 'Evaluar' }}
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    </section>
  `,
  styles: [
    `
      h1 {
        margin: 0 0 0.25rem;
        font-size: 20px;
        font-weight: 600;
      }

      h1 + .muted {
        margin-bottom: 1rem;
      }

      h2 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 600;
      }

      h2.title {
        margin-bottom: 10px;
      }

      .back {
        margin: 0 0 8px -8px;
      }

      .step {
        display: flex;
        align-items: center;
        gap: 12px;
        max-width: 720px;
        margin-bottom: 10px;
        font-size: 13px;
        font-weight: 500;
      }

      .bar {
        flex: 1;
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

      .mate,
      .review {
        max-width: 720px;
      }

      .scale {
        margin: 2px 0 14px;
        font-size: 13px;
      }

      .aspect {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        margin-bottom: 0.6rem;
      }

      .comment {
        width: 100%;
        margin-top: 0.5rem;
      }

      .comment-cell {
        max-width: 240px;
        font-size: 13px;
      }

      .actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .actions.wide {
        justify-content: flex-end;
        max-width: 720px;
        margin-top: 12px;
      }

      .spacer {
        flex: 1;
      }

      .muted {
        margin: 0;
        color: var(--muted);
      }

      .complete {
        color: var(--high);
        font-weight: 500;
      }

      .nowrap {
        white-space: nowrap;
      }

      .right {
        text-align: right;
      }

      .error {
        margin: 0.5rem 0;
        color: var(--low);
      }
    `,
  ],
})
export class CoevaluationComponent implements OnInit {
  private readonly service = inject(CoevaluationService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthService);

  readonly aspects = ASPECTS;
  readonly scale = [1, 2, 3, 4, 5];
  readonly rounds = signal<MyRound[]>([]);
  readonly loading = signal(true);

  /** Ramo que se está evaluando; nulo = lista de ramos. */
  readonly activeId = signal<number | null>(null);
  readonly active = computed(() => this.rounds().find((r) => r.round_id === this.activeId()) ?? null);
  /** Compañero que se está evaluando (índice entre los pendientes). */
  readonly step = signal(0);
  readonly reviewing = signal(false);
  /** Se llegó a editar desde la revisión: "Revisar" vuelve directo a ella. */
  readonly fromReview = signal(false);
  readonly stepError = signal<string | null>(null);
  readonly sendError = signal<string | null>(null);
  readonly sending = signal(false);

  /** Primero los que faltan, luego los enviados. */
  readonly sorted = computed(() => [...this.rounds()].sort((a, b) => Number(a.pending.length === 0) - Number(b.pending.length === 0)));

  private readonly drafts = new Map<string, Draft>();
  private readonly restored = new Set<number>();

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.service.myRounds().subscribe({
      next: (response) => {
        this.rounds.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.snackBar.open(extractApiError(error, 'No se pudo cargar la coevaluación.'), 'Cerrar', { duration: 5000 });
      },
    });
  }

  open(round: MyRound): void {
    this.restore(round);
    this.activeId.set(round.round_id);
    // Si ya completó a todos en el borrador, parte en la revisión.
    const firstMissing = round.pending.findIndex((m) => this.validate(this.draft(round.round_id, m.id)) !== null);
    this.reviewing.set(firstMissing === -1);
    this.step.set(firstMissing === -1 ? 0 : firstMissing);
    this.fromReview.set(false);
    this.stepError.set(null);
    this.sendError.set(null);
  }

  close(): void {
    this.activeId.set(null);
    this.reviewing.set(false);
  }

  go(index: number): void {
    this.stepError.set(null);
    this.step.set(index);
  }

  edit(index: number): void {
    this.reviewing.set(false);
    this.fromReview.set(true);
    this.go(index);
  }

  next(round: MyRound, d: Draft): void {
    const error = this.validate(d);
    if (error) {
      this.stepError.set(error);
      return;
    }
    this.stepError.set(null);
    if (this.fromReview() || this.step() === round.pending.length - 1) {
      this.fromReview.set(false);
      this.reviewing.set(true);
      return;
    }
    this.step.update((s) => s + 1);
  }

  sendAll(round: MyRound): void {
    const invalid = round.pending.findIndex((m) => this.validate(this.draft(round.round_id, m.id)) !== null);
    if (invalid !== -1) {
      this.edit(invalid);
      this.stepError.set(this.validate(this.draft(round.round_id, round.pending[invalid].id)));
      return;
    }
    const count = round.pending.length;
    const data: ConfirmDialogData = {
      title: 'Enviar coevaluación',
      message: `Se enviarán tus evaluaciones de ${count} ${count === 1 ? 'compañero' : 'compañeros'}. Después no podrás cambiarlas.`,
      confirmText: 'Enviar',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok: boolean) => ok && this.submit(round));
  }

  draft(roundId: number, mateId: number): Draft {
    const key = `${roundId}-${mateId}`;
    if (!this.drafts.has(key)) {
      this.drafts.set(key, { contribution: null, deadlines: null, communication: null, comment: '' });
    }
    return this.drafts.get(key)!;
  }

  hasDraft(round: MyRound): boolean {
    this.restore(round);
    return round.pending.some((m) => {
      const d = this.draft(round.round_id, m.id);
      return d.contribution !== null || d.deadlines !== null || d.communication !== null || d.comment.trim() !== '';
    });
  }

  needsComment(d: Draft): boolean {
    return [d.contribution, d.deadlines, d.communication].some((v) => v !== null && v <= 2);
  }

  /** Guarda el borrador del ramo en el navegador. */
  persist(round: MyRound): void {
    const data = Object.fromEntries(round.pending.map((m) => [m.id, this.draft(round.round_id, m.id)]));
    localStorage.setItem(this.storageKey(round.round_id), JSON.stringify(data));
  }

  private submit(round: MyRound): void {
    this.sending.set(true);
    this.sendError.set(null);
    from(round.pending)
      .pipe(
        concatMap((mate) => {
          const d = this.draft(round.round_id, mate.id);
          return this.service.evaluate(round.round_id, {
            evaluated_id: mate.id,
            contribution: d.contribution!,
            deadlines: d.deadlines!,
            communication: d.communication!,
            comment: d.comment.trim() || null,
          });
        }),
        toArray(),
      )
      .subscribe({
        next: () => {
          this.sending.set(false);
          localStorage.removeItem(this.storageKey(round.round_id));
          this.close();
          this.snackBar.open(`Enviaste tu coevaluación de ${round.subject}.`, 'Cerrar', { duration: 4000 });
          this.load();
        },
        error: (error: unknown) => {
          // Lo que alcanzó a enviarse queda guardado; se recarga para mostrar lo que falta.
          this.sending.set(false);
          this.sendError.set(extractApiError(error, 'No se pudo enviar la coevaluación.'));
          this.load();
        },
      });
  }

  private validate(d: Draft): string | null {
    if (d.contribution === null || d.deadlines === null || d.communication === null) {
      return 'Pon una nota en los tres aspectos.';
    }
    if (this.needsComment(d) && d.comment.trim().length < 10) {
      return 'Si pones un 1 o un 2, explica por qué (al menos 10 caracteres).';
    }
    return null;
  }

  /** Recupera el borrador guardado en el navegador (una vez por ramo). */
  private restore(round: MyRound): void {
    if (this.restored.has(round.round_id)) {
      return;
    }
    this.restored.add(round.round_id);
    try {
      const saved = JSON.parse(localStorage.getItem(this.storageKey(round.round_id)) ?? '{}') as Record<string, Draft>;
      for (const [mateId, d] of Object.entries(saved)) {
        this.drafts.set(`${round.round_id}-${mateId}`, { ...d });
      }
    } catch {
      localStorage.removeItem(this.storageKey(round.round_id));
    }
  }

  private storageKey(roundId: number): string {
    return `coevaluacion-${this.auth.user()?.id ?? 0}-${roundId}`;
  }
}
