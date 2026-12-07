import { KeyValuePipe } from '@angular/common';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { extractApiError } from '../core/api-error';
import { Classmate, PreferredRole, ROLE_LABELS, Skill } from '../core/models';
import { ProfileService } from '../core/profile.service';

/** Compañeros de la sección sin grupo, solo con datos públicos. */
@Component({
  selector: 'app-classmates-panel',
  imports: [
    FormsModule,
    KeyValuePipe,
    MatCardModule,
    MatFormFieldModule,
    MatProgressBarModule,
    MatSelectModule,
  ],
  template: `
    <div class="heading">
      <h2>Buscar compañeros</h2>
      <div class="filters">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Habilidad</mat-label>
          <mat-select [(ngModel)]="skill" (selectionChange)="load()">
            <mat-option [value]="null">Todas</mat-option>
            @for (s of skills(); track s.id) {
              <mat-option [value]="s.id">{{ s.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Rol preferido</mat-label>
          <mat-select [(ngModel)]="role" (selectionChange)="load()">
            <mat-option [value]="null">Todos</mat-option>
            @for (r of roles | keyvalue; track r.key) {
              <mat-option [value]="r.key">{{ r.value }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>
    </div>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (errorMessage()) {
      <p class="muted">{{ errorMessage() }}</p>
    } @else if (classmates().length === 0) {
      <p class="muted">No hay compañeros sin grupo con esos filtros.</p>
    } @else {
      <div class="grid">
        @for (c of classmates(); track c.id) {
          <mat-card class="card">
            <mat-card-content>
              <h3>{{ c.name }}</h3>
              @if (c.preferred_role) {
                <p class="role">Prefiere: {{ roleLabel(c.preferred_role) }}</p>
              }
              @if (c.skills.length > 0) {
                <div class="tags">
                  @for (s of c.skills; track s) {
                    <span class="tag">{{ s }}</span>
                  }
                </div>
              }
              @if (c.past_projects.length > 0) {
                <h4>Proyectos anteriores</h4>
                <ul>
                  @for (p of c.past_projects; track $index) {
                    <li>{{ p.group }}, {{ p.subject }} ({{ p.period }})</li>
                  }
                </ul>
              }
            </mat-card-content>
          </mat-card>
        }
      </div>
    }
  `,
  styles: [
    `
      .heading {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin: 2rem 0 1rem;
      }

      h2 {
        margin: 0;
        font-size: 1.25rem;
      }

      .filters {
        display: flex;
        gap: 0.75rem;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
        gap: 1rem;
      }

      h3 {
        margin: 0 0 0.25rem;
        font-size: 1rem;
      }

      h4 {
        margin: 0.75rem 0 0.25rem;
        font-size: 0.85rem;
      }

      .role {
        margin: 0 0 0.5rem;
        color: var(--mat-sys-on-surface-variant);
      }

      ul {
        margin: 0;
        padding-left: 1.1rem;
        font-size: 0.85rem;
      }

      .tags {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
      }

      .tag {
        padding: 0.15rem 0.55rem;
        border: 1px solid var(--mat-sys-outline-variant);
        border-radius: 6px;
        font-size: 0.8rem;
      }

      .muted {
        color: var(--mat-sys-on-surface-variant);
      }
    `,
  ],
})
export class ClassmatesPanelComponent implements OnInit {
  private readonly profiles = inject(ProfileService);

  readonly sectionId = input.required<number>();

  readonly roles = ROLE_LABELS;
  readonly skills = signal<Skill[]>([]);
  readonly classmates = signal<Classmate[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  skill: number | null = null;
  role: PreferredRole | null = null;

  ngOnInit(): void {
    this.profiles.skills().subscribe((response) => this.skills.set(response.data));
    this.load();
  }

  roleLabel(role: PreferredRole): string {
    return ROLE_LABELS[role];
  }

  load(): void {
    this.loading.set(true);
    this.profiles.classmates(this.sectionId(), { skill: this.skill, role: this.role }).subscribe({
      next: (response) => {
        this.classmates.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudo cargar la lista de compañeros.'));
        this.loading.set(false);
      },
    });
  }
}
