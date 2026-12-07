import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { extractApiError } from '../../../core/api-error';
import { Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';

@Component({
  selector: 'app-teacher-sections',
  imports: [
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <h1>Mis secciones</h1>
          <p>Supervisa los grupos de las secciones que tienes asignadas.</p>
        </div>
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
      } @else if (sections().length === 0) {
        <mat-card class="state-card">
          <mat-icon>co_present</mat-icon>
          <p>No tienes secciones asignadas por el momento.</p>
        </mat-card>
      } @else {
        <div class="grid">
          @for (section of sections(); track section.id) {
            <mat-card class="section-card">
              <mat-card-header>
                <div mat-card-avatar class="avatar">{{ section.code }}</div>
                <mat-card-title>{{ section.subject?.name }}</mat-card-title>
                <mat-card-subtitle>
                  {{ section.subject?.code }} · Periodo {{ section.period }}
                </mat-card-subtitle>
              </mat-card-header>

              <mat-card-content>
                <mat-chip-set>
                  <mat-chip>Sección {{ section.code }}</mat-chip>
                  <mat-chip>{{ section.groups_count ?? 0 }} grupo(s)</mat-chip>
                </mat-chip-set>

                <div class="meta">
                  @if (section.schedule) {
                    <span>
                      <mat-icon>schedule</mat-icon>
                      {{ section.schedule }}
                    </span>
                  }
                  @if (section.room) {
                    <span>
                      <mat-icon>meeting_room</mat-icon>
                      {{ section.room }}
                    </span>
                  }
                </div>
              </mat-card-content>

              <mat-card-actions align="end">
                <button mat-button type="button" (click)="exportCsv(section)">
                  <mat-icon>download</mat-icon>
                  Exportar CSV
                </button>
                <a mat-flat-button [routerLink]="['/app/teacher/sections', section.id]">
                  Ver grupos
                </a>
              </mat-card-actions>
            </mat-card>
          }
        </div>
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

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
        gap: 1rem;
      }

      .avatar {
        display: grid;
        place-items: center;
        border-radius: 12px;
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
        font-weight: 700;
      }

      .meta {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        margin-top: 0.75rem;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.85rem;
      }

      .meta span {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
      }

      .meta mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    `,
  ],
})
export class TeacherSectionsComponent implements OnInit {
  private readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);

  readonly sections = signal<Section[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.teacher.getSections().subscribe({
      next: (response) => {
        this.sections.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudieron cargar tus secciones.'));
        this.loading.set(false);
      },
    });
  }

  exportCsv(section: Section): void {
    this.teacher.exportCsv(section.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `nomina-${section.subject?.code ?? 'seccion'}-${section.code}.csv`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: (error: unknown) => {
        this.snackBar.open(
          extractApiError(error, 'No se pudo exportar la nómina.'),
          'Cerrar',
          { duration: 5000 },
        );
      },
    });
  }
}
