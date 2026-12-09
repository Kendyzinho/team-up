import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { extractApiError } from '../../../core/api-error';
import { CoevaluationRound, Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';
import { OpenRoundDialogComponent } from './open-round-dialog.component';
import { RoundPanelComponent } from './round-panel.component';

/**
 * Vista "Coevaluación": todas las coevaluaciones de la sección, numeradas y de la
 * más nueva a la más antigua. La más reciente aparece desplegada.
 */
@Component({
  selector: 'app-coevaluation-tab',
  imports: [MatButtonModule, MatProgressBarModule, RoundPanelComponent],
  template: `
    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else {
      @if (canOpen()) {
        <div class="toolbar">
          <button mat-flat-button type="button" (click)="openRound()">Abrir coevaluación</button>
        </div>
      }

      @for (r of rounds(); track r.id; let i = $index) {
        <app-round-panel [round]="r" [number]="rounds().length - i" [expanded]="!!expanded()[r.id]"
          (expandedChange)="setExpanded(r.id, $event)"
          (changed)="loadRounds()" />
      } @empty {
        <div class="box empty">
          <strong>Sin coevaluaciones</strong>
          <span class="muted">
            @if (groupCount() === 0) {
              La sección aún no tiene grupos.
            } @else {
              {{ groupCount() }} {{ groupCount() === 1 ? 'grupo' : 'grupos' }} con {{ allParticipants() }} alumnos.
            }
          </span>
        </div>
      }
    }
  `,
  styles: [
    `
      .toolbar {
        margin-bottom: 12px;
      }

      .empty {
        display: grid;
        gap: 2px;
        padding: 14px;
      }
    `,
  ],
})
export class CoevaluationTabComponent implements OnInit {
  private readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly section = input.required<Section>();

  readonly rounds = signal<CoevaluationRound[]>([]);
  readonly loading = signal(true);
  /** Qué coevaluaciones están desplegadas; al cargar, solo la más reciente. */
  readonly expanded = signal<Record<number, boolean>>({});

  readonly groupCount = computed(() => (this.section().groups ?? []).filter((g) => g.members_count > 1).length);
  readonly allParticipants = computed(() =>
    (this.section().groups ?? []).filter((g) => g.members_count > 1).reduce((sum, g) => sum + g.members_count, 0),
  );
  readonly canOpen = computed(
    () => !!this.section().is_active && this.groupCount() > 0 && !this.rounds().some((r) => r.is_open),
  );

  ngOnInit(): void {
    this.loadRounds();
  }

  loadRounds(): void {
    this.teacher.rounds(this.section().id).subscribe({
      next: (response) => {
        const first = this.rounds().length === 0;
        this.rounds.set(response.data);
        if (first && response.data[0]) {
          this.expanded.set({ [response.data[0].id]: true });
        }
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notify(extractApiError(error, 'No se pudieron cargar las coevaluaciones.'));
      },
    });
  }

  setExpanded(id: number, value: boolean): void {
    this.expanded.update((map) => ({ ...map, [id]: value }));
  }

  openRound(): void {
    this.dialog
      .open(OpenRoundDialogComponent, { width: '420px' })
      .afterClosed()
      .subscribe((days: number | undefined) => {
        if (!days) {
          return;
        }
        this.teacher.openRound(this.section().id, days).subscribe({
          next: (response) => {
            this.notify('Coevaluación abierta.');
            // La nueva queda desplegada y las demás se pliegan.
            this.expanded.set({ [response.data.id]: true });
            this.loadRounds();
          },
          error: (error: unknown) => this.notify(extractApiError(error, 'No se pudo abrir la coevaluación.')),
        });
      });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
