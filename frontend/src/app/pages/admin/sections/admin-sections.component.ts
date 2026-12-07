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
import { forkJoin } from 'rxjs';
import { AdminService } from '../../../core/admin.service';
import { extractApiError } from '../../../core/api-error';
import { Section, Subject, User } from '../../../core/models';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../../shared/confirm-dialog.component';
import {
  SectionFormData,
  SectionFormDialogComponent,
  SectionFormResult,
} from '../../../shared/section-form-dialog.component';

@Component({
  selector: 'app-admin-sections',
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
          <h1>Secciones</h1>
          <p>Configura secciones, horarios y docentes asignados.</p>
        </div>
        <button mat-flat-button type="button" (click)="openCreate()">
          <mat-icon>add</mat-icon>
          Nueva sección
        </button>
      </header>

      @if (loading()) {
        <div class="state">
          <mat-progress-spinner mode="indeterminate" diameter="46" />
          <p>Cargando secciones...</p>
        </div>
      } @else if (errorMessage()) {
        <mat-card class="state-card error">
          <mat-icon>error_outline</mat-icon>
          <p>{{ errorMessage() }}</p>
          <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
        </mat-card>
      } @else {
        <mat-card class="table-card">
          <table mat-table [dataSource]="sections()" class="full-width">
            <ng-container matColumnDef="subject">
              <th mat-header-cell *matHeaderCellDef>Asignatura</th>
              <td mat-cell *matCellDef="let section">
                <strong>{{ section.subject?.code }}</strong>
                <div class="muted">{{ section.subject?.name }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="section">
              <th mat-header-cell *matHeaderCellDef>Sección</th>
              <td mat-cell *matCellDef="let section">
                {{ section.code }}
                <div class="muted">{{ section.period }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="teacher">
              <th mat-header-cell *matHeaderCellDef>Docente</th>
              <td mat-cell *matCellDef="let section">
                {{ section.teacher?.name ?? 'Sin asignar' }}
              </td>
            </ng-container>

            <ng-container matColumnDef="schedule">
              <th mat-header-cell *matHeaderCellDef>Horario</th>
              <td mat-cell *matCellDef="let section">
                {{ section.schedule ?? '—' }}
                @if (section.room) {
                  <div class="muted">{{ section.room }}</div>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="groups">
              <th mat-header-cell *matHeaderCellDef>Grupos</th>
              <td mat-cell *matCellDef="let section">{{ section.groups_count ?? 0 }}</td>
            </ng-container>

            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Estado</th>
              <td mat-cell *matCellDef="let section">
                <mat-chip-set>
                  <mat-chip [class.inactive]="!section.is_active">
                    {{ section.is_active ? 'Activa' : 'Inactiva' }}
                  </mat-chip>
                </mat-chip-set>
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="actions-header">Acciones</th>
              <td mat-cell *matCellDef="let section" class="actions-cell">
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Editar"
                  (click)="openEdit(section)"
                >
                  <mat-icon>edit</mat-icon>
                </button>
                <button
                  mat-icon-button
                  type="button"
                  color="warn"
                  matTooltip="Eliminar"
                  (click)="deleteSection(section)"
                >
                  <mat-icon>delete</mat-icon>
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>

          @if (sections().length === 0) {
            <p class="empty">Aún no hay secciones registradas.</p>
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

      .muted {
        font-size: 0.78rem;
        color: var(--mat-sys-on-surface-variant);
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
export class AdminSectionsComponent implements OnInit {
  private readonly admin = inject(AdminService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly sections = signal<Section[]>([]);
  readonly subjects = signal<Subject[]>([]);
  readonly teachers = signal<User[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly columns = ['subject', 'section', 'teacher', 'schedule', 'groups', 'status', 'actions'];

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      sections: this.admin.getSections(),
      subjects: this.admin.getSubjects(),
      teachers: this.admin.getUsers('teacher'),
    }).subscribe({
      next: ({ sections, subjects, teachers }) => {
        this.sections.set(sections.data);
        this.subjects.set(subjects.data);
        this.teachers.set(teachers.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudieron cargar las secciones.'));
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.dialog
      .open<SectionFormDialogComponent, SectionFormData, SectionFormResult>(
        SectionFormDialogComponent,
        {
          width: '560px',
          maxWidth: '95vw',
          data: { subjects: this.subjects(), teachers: this.teachers() },
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.admin.createSection(result).subscribe({
          next: () => {
            this.notify('Sección creada correctamente.');
            this.load();
          },
          error: (error: unknown) => this.notifyError(error),
        });
      });
  }

  openEdit(section: Section): void {
    this.dialog
      .open<SectionFormDialogComponent, SectionFormData, SectionFormResult>(
        SectionFormDialogComponent,
        {
          width: '560px',
          maxWidth: '95vw',
          data: {
            section,
            subjects: this.subjects(),
            teachers: this.teachers(),
          },
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.admin.updateSection(section.id, result).subscribe({
          next: () => {
            this.notify('Sección actualizada correctamente.');
            this.load();
          },
          error: (error: unknown) => this.notifyError(error),
        });
      });
  }

  deleteSection(section: Section): void {
    const data: ConfirmDialogData = {
      title: 'Eliminar sección',
      message: `¿Eliminar la sección ${section.code} de ${section.subject?.name}? Solo es posible si no tiene grupos creados.`,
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

        this.admin.deleteSection(section.id).subscribe({
          next: () => {
            this.notify('Sección eliminada.');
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
