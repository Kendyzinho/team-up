import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { extractApiError } from '../../../core/api-error';
import { Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';

@Component({
  selector: 'app-teacher-sections',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressBarModule],
  template: `
    <h1 class="page-title">Mis secciones</h1>
    <p class="page-meta"></p>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (errorMessage()) {
      <p class="error">{{ errorMessage() }}</p>
      <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
    } @else if (sections().length === 0) {
      <p class="muted">No tienes secciones asignadas.</p>
    } @else {
      <div class="box">
        <table class="data">
          <thead>
            <tr>
              <th>Asignatura</th>
              <th>Sección</th>
              <th>Horario</th>
              <th>Grupos</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (section of sections(); track section.id) {
              <tr [class.past]="!section.is_active">
                <td>
                  <strong>{{ section.subject?.name }}</strong>
                  <div class="muted small">{{ section.subject?.code }}</div>
                </td>
                <td>{{ section.code }}, {{ section.period }}</td>
                <td class="muted">{{ section.schedule }}{{ section.room ? ', ' + section.room : '' }}</td>
                <td>{{ section.groups_count ?? 0 }}</td>
                <td class="right">
                  <button mat-button type="button" (click)="exportCsv(section)">Exportar CSV</button>
                  <a mat-stroked-button [routerLink]="['/app/teacher/sections', section.id]">Ver grupos</a>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: [
    `
      .right {
        text-align: right;
        white-space: nowrap;
      }

      tr.past td {
        color: var(--muted);
      }

      .error {
        color: var(--low);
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
