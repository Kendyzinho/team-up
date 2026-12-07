import { KeyValuePipe } from '@angular/common';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
    MatFormFieldModule,
    MatProgressBarModule,
    MatSelectModule,
  ],
  template: `
    <h2>Buscar compañeros<span class="count">{{ classmates().length }}</span></h2>
    <div class="box">
      <div class="box-header">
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

      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      } @else if (errorMessage()) {
        <p class="empty">{{ errorMessage() }}</p>
      } @else if (classmates().length === 0) {
        <p class="empty">No hay compañeros sin grupo con esos filtros.</p>
      } @else {
        <table class="data">
          <thead>
            <tr>
              <th>Estudiante</th>
              <th>Rol preferido</th>
              <th>Habilidades</th>
              <th>Proyectos anteriores</th>
            </tr>
          </thead>
          <tbody>
            @for (c of classmates(); track c.id) {
              <tr>
                <td>{{ c.name }}</td>
                <td>{{ c.preferred_role ? roleLabel(c.preferred_role) : '' }}</td>
                <td class="muted small">{{ c.skills.join(', ') }}</td>
                <td class="muted small">
                  @for (p of c.past_projects; track $index) {
                    <div>{{ p.group }}, {{ p.subject }} ({{ p.period }})</div>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      }
    </div>
  `,
  styles: [
    `
      h2 {
        margin: 24px 0 10px;
        font-size: 15px;
        font-weight: 600;
      }

      mat-form-field {
        width: 200px;
      }

      .empty {
        margin: 0;
        padding: 14px;
        color: var(--muted);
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
