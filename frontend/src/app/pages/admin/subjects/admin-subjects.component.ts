import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AdminService } from '../../../core/admin.service';
import { extractApiError } from '../../../core/api-error';
import { Subject } from '../../../core/models';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../../shared/confirm-dialog.component';
import {
  SubjectFormDialogComponent,
  SubjectFormData,
  SubjectFormResult,
} from '../../../shared/subject-form-dialog.component';

@Component({
  selector: 'app-admin-subjects',
  imports: [
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
  ],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <h1>Asignaturas</h1>
          <p>Administra los ramos disponibles en la plataforma.</p>
        </div>
        <button mat-flat-button type="button" (click)="openCreate()">
          <mat-icon>add</mat-icon>
          Nueva asignatura
        </button>
      </header>

      @if (loading()) {
        <div class="state">
          <mat-progress-spinner mode="indeterminate" diameter="46" />
          <p>Cargando asignaturas...</p>
        </div>
      } @else if (errorMessage()) {
        <mat-card class="state-card error">
          <mat-icon>error_outline</mat-icon>
          <p>{{ errorMessage() }}</p>
          <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
        </mat-card>
      } @else {
        <mat-card class="table-card">
          <table mat-table [dataSource]="subjects()" class="full-width">
            <ng-container matColumnDef="code">
              <th mat-header-cell *matHeaderCellDef>Código</th>
              <td mat-cell *matCellDef="let subject">
                <strong>{{ subject.code }}</strong>
              </td>
            </ng-container>

            <ng-container matColumnDef="name">
              <th mat-header-cell *matHeaderCellDef>Nombre</th>
              <td mat-cell *matCellDef="let subject">{{ subject.name }}</td>
            </ng-container>

            <ng-container matColumnDef="credits">
              <th mat-header-cell *matHeaderCellDef>Créditos</th>
              <td mat-cell *matCellDef="let subject">{{ subject.credits ?? '—' }}</td>
            </ng-container>

            <ng-container matColumnDef="sections">
              <th mat-header-cell *matHeaderCellDef>Secciones</th>
              <td mat-cell *matCellDef="let subject">{{ subject.sections_count ?? 0 }}</td>
            </ng-container>

            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Estado</th>
              <td mat-cell *matCellDef="let subject">
                <mat-chip-set>
                  <mat-chip [class.inactive]="!subject.is_active">
                    {{ subject.is_active ? 'Activa' : 'Inactiva' }}
                  </mat-chip>
                </mat-chip-set>
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="actions-header">Acciones</th>
              <td mat-cell *matCellDef="let subject" class="actions-cell">
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Editar"
                  (click)="openEdit(subject)"
                >
                  <mat-icon>edit</mat-icon>
                </button>
                <button
                  mat-icon-button
                  type="button"
                  color="warn"
                  matTooltip="Eliminar"
                  (click)="deleteSubject(subject)"
                >
                  <mat-icon>delete</mat-icon>
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>

          @if (subjects().length === 0) {
            <p class="empty">Aún no hay asignaturas registradas.</p>
          }
        </mat-card>
      }
    </section>
  `,
  styles: [
    `
      .page {
        display: flex;
        flex-direction: column;
        gap: 1.25rem;
      }

      .page-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }

      .page-header h1 {
        margin: 0 0 0.25rem;
        font-size: 1.6rem;
      }

      .page-header p {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
      }

      .state {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.75rem;
        padding: 3rem 0;
        color: var(--mat-sys-on-surface-variant);
      }

      .state-card {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 1.25rem;
      }

      .state-card p {
        margin: 0;
        flex: 1;
      }

      .state-card.error mat-icon {
        color: var(--mat-sys-error);
      }

      .table-card {
        overflow: auto;
      }

      .full-width {
        width: 100%;
      }

      .actions-header,
      .actions-cell {
        text-align: right;
      }

      mat-chip.inactive {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }

      .empty {
        padding: 1.5rem;
        margin: 0;
        text-align: center;
        color: var(--mat-sys-on-surface-variant);
      }
    `,
  ],
})
export class AdminSubjectsComponent implements OnInit {
  private readonly admin = inject(AdminService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly subjects = signal<Subject[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly columns = ['code', 'name', 'credits', 'sections', 'status', 'actions'];

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.admin.getSubjects().subscribe({
      next: (response) => {
        this.subjects.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudieron cargar las asignaturas.'));
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.dialog
      .open<SubjectFormDialogComponent, SubjectFormData, SubjectFormResult>(
        SubjectFormDialogComponent,
        {
          width: '520px',
          maxWidth: '95vw',
          data: {},
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.admin.createSubject(result).subscribe({
          next: () => {
            this.notify('Asignatura creada correctamente.');
            this.load();
          },
          error: (error: unknown) => this.notifyError(error),
        });
      });
  }

  openEdit(subject: Subject): void {
    this.dialog
      .open<SubjectFormDialogComponent, SubjectFormData, SubjectFormResult>(
        SubjectFormDialogComponent,
        {
          width: '520px',
          maxWidth: '95vw',
          data: { subject },
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.admin.updateSubject(subject.id, result).subscribe({
          next: () => {
            this.notify('Asignatura actualizada correctamente.');
            this.load();
          },
          error: (error: unknown) => this.notifyError(error),
        });
      });
  }

  deleteSubject(subject: Subject): void {
    const data: ConfirmDialogData = {
      title: 'Eliminar asignatura',
      message: `¿Eliminar la asignatura "${subject.name}"? Solo es posible si no tiene secciones asociadas.`,
      confirmText: 'Eliminar',
      danger: true,
    };

    this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        width: '420px',
        maxWidth: '95vw',
        data,
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.admin.deleteSubject(subject.id).subscribe({
          next: () => {
            this.notify('Asignatura eliminada.');
            this.load();
          },
          error: (error: unknown) => this.notifyError(error),
        });
      });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 3000 });
  }

  private notifyError(error: unknown): void {
    this.snackBar.open(extractApiError(error, 'No se pudo completar la acción.'), 'Cerrar', {
      duration: 5000,
    });
  }
}
