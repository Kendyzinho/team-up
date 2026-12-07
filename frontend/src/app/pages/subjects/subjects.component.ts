import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../core/catalog.service';
import { extractApiError } from '../../core/api-error';
import { Subject } from '../../core/models';

@Component({
  selector: 'app-subjects',
  imports: [MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, RouterLink],
  template: `
    <div class="head">
      <h1 class="page-title">Asignaturas</h1>
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
        <mat-icon matPrefix>search</mat-icon>
        <input
          matInput
          [value]="search()"
          (input)="search.set($any($event.target).value)"
          placeholder="Buscar por nombre o código"
          aria-label="Buscar asignatura"
        />
      </mat-form-field>
    </div>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (errorMessage()) {
      <p class="error">{{ errorMessage() }}</p>
      <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
    } @else if (filteredSubjects().length === 0) {
      <p class="muted">No hay asignaturas con ese criterio.</p>
    } @else {
      <div class="box">
        <table class="data">
          <thead>
            <tr>
              <th>Asignatura</th>
              <th>Sección</th>
              <th>Docente</th>
              <th>Horario</th>
              <th>Grupos</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (subject of filteredSubjects(); track subject.id) {
              @for (section of subject.sections ?? []; track section.id) {
                <tr>
                  <td>
                    <strong>{{ subject.name }}</strong>
                    <div class="muted small">{{ subject.code }}, {{ subject.credits }} créditos</div>
                  </td>
                  <td>{{ section.code }}, {{ section.period }}</td>
                  <td>{{ section.teacher?.name ?? 'Por asignar' }}</td>
                  <td class="muted">{{ section.schedule }}</td>
                  <td>{{ section.groups_count ?? 0 }}</td>
                  <td class="right">
                    <a mat-stroked-button [routerLink]="['/app/subjects', subject.id, 'sections', section.id]">Ver equipos</a>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: [
    `
      .head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 16px;
      }

      .search {
        width: 300px;
      }

      .right {
        text-align: right;
      }

      .error {
        color: var(--low);
      }
    `,
  ],
})
export class SubjectsComponent implements OnInit {
  private readonly catalog = inject(CatalogService);

  readonly subjects = signal<Subject[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly search = signal('');

  readonly filteredSubjects = computed(() => {
    const term = this.search().trim().toLowerCase();

    if (!term) {
      return this.subjects();
    }

    return this.subjects().filter(
      (subject) =>
        subject.name.toLowerCase().includes(term) ||
        subject.code.toLowerCase().includes(term),
    );
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.catalog.getSubjects().subscribe({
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
}
