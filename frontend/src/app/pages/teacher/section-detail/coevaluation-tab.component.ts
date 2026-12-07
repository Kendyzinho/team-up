import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';
import { extractApiError } from '../../../core/api-error';
import { CoevaluationRound, RoundEvaluation, Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';

@Component({
  selector: 'app-coevaluation-tab',
  imports: [
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSlideToggleModule,
  ],
  template: `
    <div class="toolbar">
      @if (section().is_active && !hasOpenRound()) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="days">
          <mat-label>Plazo en días</mat-label>
          <input matInput type="number" min="1" max="30" [(ngModel)]="days" />
        </mat-form-field>
        <button mat-flat-button type="button" (click)="run(teacher.openRound(section().id, days), 'Coevaluación abierta. Los alumnos recibieron un aviso.', true)">
          Abrir coevaluación
        </button>
      }

      @if (rounds().length > 0) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Coevaluación</mat-label>
          <mat-select [ngModel]="selectedId()" (ngModelChange)="select($event)">
            @for (r of rounds(); track r.id) {
              <mat-option [value]="r.id">
                {{ r.is_open ? 'Abierta hasta' : 'Cerrada el' }} {{ (r.closed_at ?? r.closes_at) | date: 'dd-MM-yyyy' }}
              </mat-option>
            }
          </mat-select>
        </mat-form-field>
      }
    </div>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (round(); as r) {
      <div class="status">
        <span>{{ r.evaluations.length }} evaluaciones, {{ alertCount() }} con alertas</span>
        @if (r.is_open) {
          <button mat-stroked-button type="button" (click)="run(teacher.closeRound(r.id), 'Coevaluación cerrada.')">Cerrar ahora</button>
        } @else if (!r.ai_reviewed_at) {
          <button mat-stroked-button type="button" (click)="run(teacher.reviewRound(r.id), 'Comentarios revisados con IA.')">Revisar comentarios con IA</button>
        }
        <mat-slide-toggle [(ngModel)]="onlyAlerts">Solo con alertas</mat-slide-toggle>
      </div>

      @if (visible().length === 0) {
        <p class="muted">No hay evaluaciones para mostrar.</p>
      } @else {
        <div class="box">
        <table class="data">
          <thead>
            <tr>
              <th>Grupo</th>
              <th>Evaluado</th>
              <th>Evaluador</th>
              <th>Aporte</th>
              <th>Plazos</th>
              <th>Comunic.</th>
              <th>Nota</th>
              <th>Comentario y alertas</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (e of visible(); track e.id) {
              <tr [class.annulled]="e.annulled_at">
                <td>{{ e.group }}</td>
                <td>{{ e.evaluated.name }}</td>
                <td>{{ e.evaluator.name }}</td>
                <td>{{ e.contribution }}</td>
                <td>{{ e.deadlines }}</td>
                <td>{{ e.communication }}</td>
                <td class="nowrap"><strong>{{ e.score.toFixed(1).replace('.', ',') }}</strong></td>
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
                <td>
                  @if (!e.annulled_at && e.alerts.length > 0) {
                    <button mat-button type="button" (click)="run(teacher.annul(e.id), 'Evaluación anulada.')">Anular</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
        </div>
      }
    } @else if (rounds().length === 0) {
      <p class="muted">Todavía no has abierto ninguna coevaluación en esta sección.</p>
    }
  `,
  styles: [
    `
      .toolbar,
      .status {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        margin-bottom: 12px;
      }

      .toolbar {
        margin-top: 8px;
      }

      .days {
        width: 140px;
      }

      .nowrap {
        white-space: nowrap;
      }

      .comment {
        max-width: 380px;
      }

      .comment span {
        display: block;
      }

      .alert {
        margin-top: 2px;
        color: var(--low);
        font-size: 12px;
      }

      .annulled td {
        opacity: 0.55;
        text-decoration: line-through;
      }

      .muted {
        color: var(--muted);
      }
    `,
  ],
})
export class CoevaluationTabComponent implements OnInit {
  readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);

  readonly section = input.required<Section>();

  readonly rounds = signal<CoevaluationRound[]>([]);
  readonly selectedId = signal<number | null>(null);
  readonly round = signal<(CoevaluationRound & { evaluations: RoundEvaluation[] }) | null>(null);
  readonly loading = signal(true);

  days = 7;
  onlyAlertsValue = signal(false);

  get onlyAlerts(): boolean {
    return this.onlyAlertsValue();
  }

  set onlyAlerts(value: boolean) {
    this.onlyAlertsValue.set(value);
  }

  readonly hasOpenRound = computed(() => this.rounds().some((r) => r.is_open));
  readonly alertCount = computed(() => (this.round()?.evaluations ?? []).filter((e) => e.alerts.length > 0 && !e.annulled_at).length);
  readonly visible = computed(() => {
    const evaluations = this.round()?.evaluations ?? [];
    return this.onlyAlertsValue() ? evaluations.filter((e) => e.alerts.length > 0) : evaluations;
  });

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
    this.selectedId.set(id);
    this.loading.set(true);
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

  run(request: Observable<unknown>, message: string, reset = false): void {
    request.subscribe({
      next: () => {
        this.notify(message);
        if (reset) {
          this.selectedId.set(null);
        }
        this.loadRounds();
      },
      error: (error: unknown) => this.notify(extractApiError(error, 'No se pudo completar la acción.')),
    });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
