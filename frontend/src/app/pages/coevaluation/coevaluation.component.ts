import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { extractApiError } from '../../core/api-error';
import { CoevaluationService } from '../../core/coevaluation.service';
import { MyRound } from '../../core/models';

interface Draft {
  contribution: number | null;
  deadlines: number | null;
  communication: number | null;
  comment: string;
  error: string | null;
  sending: boolean;
}

const ASPECTS: { key: 'contribution' | 'deadlines' | 'communication'; label: string }[] = [
  { key: 'contribution', label: 'Aporte al trabajo' },
  { key: 'deadlines', label: 'Cumplimiento de plazos' },
  { key: 'communication', label: 'Comunicación con el grupo' },
];

@Component({
  selector: 'app-coevaluation',
  imports: [
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  template: `
    <section class="page">
      <h1>Coevaluación</h1>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      } @else if (rounds().length === 0) {
        <p class="muted">No tienes coevaluaciones abiertas.</p>
      } @else {
        @for (round of rounds(); track round.round_id) {
          <div class="round">
            <h2>{{ round.subject }}, sección {{ round.section }}, {{ round.group }}</h2>
            <p class="muted">
              Cierra el {{ round.closes_at | date: 'dd-MM-yyyy' }}. Tus compañeros no sabrán qué nota les pusiste.
              Escala: 1 muy bajo, 5 excelente.
            </p>

            @for (mate of round.pending; track mate.id) {
              @let d = draft(round.round_id, mate.id);
              <mat-card class="mate">
                <mat-card-content>
                  <h3>{{ mate.name }}</h3>
                  @for (aspect of aspects; track aspect.key) {
                    <div class="aspect">
                      <span>{{ aspect.label }}</span>
                      <mat-button-toggle-group [(ngModel)]="d[aspect.key]" [attr.aria-label]="aspect.label + ' de ' + mate.name">
                        @for (n of scale; track n) {
                          <mat-button-toggle [value]="n">{{ n }}</mat-button-toggle>
                        }
                      </mat-button-toggle-group>
                    </div>
                  }
                  <mat-form-field appearance="outline" class="comment">
                    <mat-label>{{ needsComment(d) ? 'Comentario (obligatorio si pones 1 o 2)' : 'Comentario (opcional)' }}</mat-label>
                    <textarea matInput rows="2" maxlength="1000" [(ngModel)]="d.comment"></textarea>
                  </mat-form-field>
                  @if (d.error) {
                    <p class="error">{{ d.error }}</p>
                  }
                  <div class="actions">
                    <button mat-flat-button type="button" [disabled]="d.sending" (click)="send(round, mate.id, d)">
                      Enviar evaluación
                    </button>
                  </div>
                </mat-card-content>
              </mat-card>
            }

            @if (round.done.length > 0) {
              <p class="muted">Ya evaluaste a: {{ names(round.done) }}.</p>
            }
            @if (round.pending.length === 0) {
              <p class="done">Terminaste esta coevaluación.</p>
            }
          </div>
        }
      }
    </section>
  `,
  styles: [
    `
      h1 {
        margin: 0 0 1rem;
        font-size: 20px;
        font-weight: 600;
      }

      h2 {
        margin: 0;
        font-size: 1.15rem;
      }

      h3 {
        margin: 0 0 0.75rem;
        font-size: 1rem;
      }

      .round {
        display: grid;
        gap: 0.75rem;
        margin-bottom: 2rem;
      }

      .mate {
        max-width: 720px;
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

      .actions {
        display: flex;
        justify-content: flex-end;
      }

      .muted {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
      }

      .done {
        margin: 0;
        font-weight: 600;
      }

      .error {
        margin: 0 0 0.5rem;
        color: var(--mat-sys-error);
      }
    `,
  ],
})
export class CoevaluationComponent implements OnInit {
  private readonly service = inject(CoevaluationService);
  private readonly snackBar = inject(MatSnackBar);

  readonly aspects = ASPECTS;
  readonly scale = [1, 2, 3, 4, 5];
  readonly rounds = signal<MyRound[]>([]);
  readonly loading = signal(true);
  private readonly drafts = new Map<string, Draft>();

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

  draft(roundId: number, mateId: number): Draft {
    const key = `${roundId}-${mateId}`;
    if (!this.drafts.has(key)) {
      this.drafts.set(key, { contribution: null, deadlines: null, communication: null, comment: '', error: null, sending: false });
    }
    return this.drafts.get(key)!;
  }

  needsComment(d: Draft): boolean {
    return [d.contribution, d.deadlines, d.communication].some((v) => v !== null && v <= 2);
  }

  names(list: { name: string }[]): string {
    return list.map((m) => m.name).join(', ');
  }

  send(round: MyRound, mateId: number, d: Draft): void {
    d.error = null;
    if (d.contribution === null || d.deadlines === null || d.communication === null) {
      d.error = 'Pon una nota en los tres aspectos.';
      return;
    }
    if (this.needsComment(d) && d.comment.trim().length < 10) {
      d.error = 'Si pones un 1 o un 2, explica por qué (al menos 10 caracteres).';
      return;
    }
    d.sending = true;
    this.service
      .evaluate(round.round_id, {
        evaluated_id: mateId,
        contribution: d.contribution,
        deadlines: d.deadlines,
        communication: d.communication,
        comment: d.comment.trim() || null,
      })
      .subscribe({
        next: () => {
          this.snackBar.open('Evaluación enviada.', 'Cerrar', { duration: 3000 });
          this.load();
        },
        error: (error: unknown) => {
          d.sending = false;
          d.error = extractApiError(error, 'No se pudo enviar la evaluación.');
        },
      });
  }
}
