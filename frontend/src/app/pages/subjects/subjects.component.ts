import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../core/catalog.service';
import { extractApiError } from '../../core/api-error';
import { Subject } from '../../core/models';

@Component({
  selector: 'app-subjects',
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    RouterLink,
  ],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <h1>Asignaturas y secciones</h1>
          <p>Elige un ramo y su sección para explorar los grupos de trabajo.</p>
        </div>
      </header>

      <mat-form-field appearance="outline" class="search-field">
        <mat-label>Buscar asignatura</mat-label>
        <input
          matInput
          [value]="search()"
          (input)="search.set($any($event.target).value)"
          placeholder="Nombre o código, ej: ING101"
        />
        <mat-icon matPrefix>search</mat-icon>
      </mat-form-field>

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
      } @else if (filteredSubjects().length === 0) {
        <mat-card class="state-card">
          <mat-icon>search_off</mat-icon>
          <p>No se encontraron asignaturas con ese criterio.</p>
        </mat-card>
      } @else {
        <div class="subject-grid">
          @for (subject of filteredSubjects(); track subject.id) {
            <mat-card class="subject-card">
              <mat-card-header>
                <div mat-card-avatar class="subject-avatar">{{ subject.code }}</div>
                <mat-card-title>{{ subject.name }}</mat-card-title>
                <mat-card-subtitle>
                  {{ subject.credits ? subject.credits + ' créditos' : 'Asignatura' }}
                </mat-card-subtitle>
              </mat-card-header>

              <mat-card-content>
                @if (subject.description) {
                  <p class="description">{{ subject.description }}</p>
                }

                <div class="sections">
                  <h3>Secciones</h3>

                  @for (section of subject.sections ?? []; track section.id) {
                    <div class="section-row">
                      <div class="section-info">
                        <div class="section-title">
                          <strong>Sección {{ section.code }}</strong>
                          <mat-chip-set>
                            <mat-chip>{{ section.period }}</mat-chip>
                          </mat-chip-set>
                        </div>
                        <p class="section-meta">
                          <mat-icon>person</mat-icon>
                          {{ section.teacher?.name ?? 'Docente por asignar' }}
                        </p>
                        @if (section.schedule) {
                          <p class="section-meta">
                            <mat-icon>schedule</mat-icon>
                            {{ section.schedule }}
                          </p>
                        }
                        <p class="section-meta">
                          <mat-icon>groups</mat-icon>
                          {{ section.groups_count ?? 0 }} grupo(s)
                        </p>
                      </div>

                      <a
                        mat-flat-button
                        [routerLink]="['/app/subjects', subject.id, 'sections', section.id]"
                      >
                        Ver equipos
                      </a>
                    </div>
                  } @empty {
                    <p class="empty-sections">Esta asignatura aún no tiene secciones activas.</p>
                  }
                </div>
              </mat-card-content>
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

      .search-field {
        max-width: 420px;
        width: 100%;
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

      .subject-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
        gap: 1.25rem;
      }

      .subject-avatar {
        display: grid;
        place-items: center;
        width: 52px;
        height: 52px;
        border-radius: 14px;
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
        font-weight: 700;
        font-size: 0.8rem;
      }

      .description {
        margin: 0.75rem 0 1rem;
        color: var(--mat-sys-on-surface-variant);
        line-height: 1.5;
      }

      .sections h3 {
        font-size: 0.85rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--mat-sys-on-surface-variant);
        margin: 0 0 0.5rem;
      }

      .section-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.85rem 0;
        border-top: 1px solid var(--mat-sys-outline-variant);
      }

      .section-title {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }

      .section-title mat-chip {
        font-size: 0.72rem;
        min-height: 24px;
      }

      .section-meta {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        margin: 0.2rem 0 0;
        font-size: 0.82rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .section-meta mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
      }

      .empty-sections {
        margin: 0.5rem 0 0;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.88rem;
      }

      @media (max-width: 600px) {
        .subject-grid {
          grid-template-columns: 1fr;
        }

        .section-row {
          flex-direction: column;
          align-items: flex-start;
        }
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
