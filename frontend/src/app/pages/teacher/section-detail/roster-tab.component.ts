import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { extractApiError } from '../../../core/api-error';
import { ENGAGEMENT_LABELS, Group, ROLE_LABELS, RosterStudent, Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';

type GroupFilter = 'all' | 'none' | 'with' | number;

/**
 * Vista "Lista": todos los inscritos en una tabla con su grupo y sus datos, con
 * filtros para buscar rápido. Es solo para mirar; los grupos se arman en el tablero.
 */
@Component({
  selector: 'app-roster-tab',
  imports: [
    FormsModule,
    RouterLink,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTooltipModule,
  ],
  template: `
    <div class="box">
      <div class="box-header">
        <strong>{{ students().length }} inscritos</strong>
        <span class="muted">{{ withoutGroup() }} sin grupo</span>
      </div>

      <div class="filters">
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
          <mat-icon matPrefix>search</mat-icon>
          <input matInput placeholder="Buscar por nombre" [ngModel]="query()" (ngModelChange)="query.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Grupo</mat-label>
          <mat-select [ngModel]="groupFilter()" (ngModelChange)="groupFilter.set($event)">
            <mat-option value="all">Todos</mat-option>
            <mat-option value="none">Sin grupo</mat-option>
            <mat-option value="with">Con grupo</mat-option>
            @for (g of groups(); track g.id) {
              <mat-option [value]="g.id">{{ g.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Compromiso</mat-label>
          <mat-select [ngModel]="levelFilter()" (ngModelChange)="levelFilter.set($event)">
            <mat-option value="all">Todos</mat-option>
            <mat-option value="high">Alto</mat-option>
            <mat-option value="medium">Medio</mat-option>
            <mat-option value="low">Bajo</mat-option>
            <mat-option value="none">Sin datos</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Rol preferido</mat-label>
          <mat-select [ngModel]="roleFilter()" (ngModelChange)="roleFilter.set($event)">
            <mat-option value="all">Todos</mat-option>
            @for (r of roleKeys; track r) {
              <mat-option [value]="r">{{ roles[r] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Habilidad</mat-label>
          <mat-select [ngModel]="skillFilter()" (ngModelChange)="skillFilter.set($event)">
            <mat-option value="all">Todas</mat-option>
            @for (k of skills(); track k) {
              <mat-option [value]="k">{{ k }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      } @else {
        <table class="data">
          <thead>
            <tr>
              <th>Estudiante</th>
              <th>Grupo</th>
              <th>Compromiso</th>
              <th>Rol preferido</th>
              <th>Habilidades</th>
              <th>Avance</th>
            </tr>
          </thead>
          <tbody>
            @for (s of visible(); track s.id) {
              <tr>
                <td>
                  <span [matTooltip]="s.bio ?? ''">{{ s.name }}</span>
                  @if (isLeader(s)) {
                    <span class="leader">líder</span>
                  }
                </td>
                <td class="nowrap">
                  @if (s.group; as g) {
                    <a [routerLink]="['/app/groups', g.id]">{{ g.name }}</a>
                  } @else {
                    <span class="muted">Sin grupo</span>
                  }
                </td>
                <td class="nowrap">
                  <span [class]="'level ' + s.engagement.level" [matTooltip]="countText(s)">{{ levelText(s) }}</span>
                </td>
                <td>{{ s.preferred_role ? roles[s.preferred_role] : '' }}</td>
                <td class="muted small">{{ s.skills.join(', ') }}</td>
                <td class="nowrap">{{ s.progress_percent }} %</td>
              </tr>
            } @empty {
              <tr><td class="muted" colspan="6">Ningún alumno coincide con los filtros.</td></tr>
            }
          </tbody>
        </table>
      }
    </div>
  `,
  styles: [
    `
      .nowrap {
        white-space: nowrap;
      }

      .leader {
        margin-left: 6px;
        font-size: 12px;
        font-weight: 500;
        color: var(--uta-blue);
      }

      .filters {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border-bottom: 1px solid var(--border);
      }

      .filters mat-form-field {
        width: 160px;
        --mat-form-field-container-height: 36px;
        --mat-form-field-container-vertical-padding: 6px;
        --mat-form-field-container-text-size: 13px;
        --mat-select-trigger-text-size: 13px;
      }

      .filters .search {
        width: 240px;
      }

      .filters mat-icon[matPrefix] {
        margin: 0 4px 0 8px;
        font-size: 18px;
        width: 18px;
        height: 18px;
        color: var(--muted);
      }

      td a {
        color: var(--uta-blue);
        text-decoration: none;
      }

      td a:hover {
        text-decoration: underline;
      }
    `,
  ],
})
export class RosterTabComponent implements OnInit {
  private readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);

  readonly section = input.required<Section>();

  readonly roles = ROLE_LABELS;
  readonly roleKeys = Object.keys(ROLE_LABELS) as (keyof typeof ROLE_LABELS)[];

  readonly students = signal<RosterStudent[]>([]);
  readonly loading = signal(true);

  readonly query = signal('');
  readonly groupFilter = signal<GroupFilter>('all');
  readonly levelFilter = signal<string>('all');
  readonly roleFilter = signal<string>('all');
  readonly skillFilter = signal<string>('all');

  readonly withoutGroup = computed(() => this.students().filter((s) => !s.group).length);
  readonly groups = computed<Group[]>(() => this.section().groups ?? []);
  readonly skills = computed(() => [...new Set(this.students().flatMap((s) => s.skills))].sort());

  readonly visible = computed(() => {
    const text = normalize(this.query().trim());
    const group = this.groupFilter();
    const level = this.levelFilter();
    const role = this.roleFilter();
    const skill = this.skillFilter();

    return this.students().filter((s) => {
      if (text && !normalize(s.name).includes(text)) {
        return false;
      }
      if (group === 'none' && s.group) {
        return false;
      }
      if (group === 'with' && !s.group) {
        return false;
      }
      if (typeof group === 'number' && s.group?.id !== group) {
        return false;
      }
      if (level !== 'all' && s.engagement.level !== level) {
        return false;
      }
      if (role !== 'all' && s.preferred_role !== role) {
        return false;
      }
      return skill === 'all' || s.skills.includes(skill);
    });
  });

  ngOnInit(): void {
    this.teacher.roster(this.section().id).subscribe({
      next: (response) => {
        this.students.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.snackBar.open(extractApiError(error, 'No se pudo cargar la lista de inscritos.'), 'Cerrar', { duration: 4000 });
      },
    });
  }

  levelText(s: RosterStudent): string {
    return s.engagement.value === null
      ? 'Sin datos'
      : `${ENGAGEMENT_LABELS[s.engagement.level]} ${s.engagement.value.toFixed(1).replace('.', ',')}`;
  }

  countText(s: RosterStudent): string {
    return s.engagement.count === 0
      ? 'Sin evaluaciones en los últimos 2 años'
      : `Mediana de ${s.engagement.count} evaluaciones de los últimos 2 años`;
  }

  isLeader(s: RosterStudent): boolean {
    return !!s.group && this.groups().some((g) => g.id === s.group?.id && g.leader?.id === s.id);
  }
}

/** Minúsculas y sin tildes, para buscar "rocio" y encontrar a Rocío. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
