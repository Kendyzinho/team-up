import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { concatMap, from, Observable, toArray } from 'rxjs';
import { extractApiError } from '../../../core/api-error';
import { ENGAGEMENT_LABELS, Group, Proposal, ROLE_LABELS, RosterStudent, Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';
import { CreateGroupData, CreateGroupDialogComponent, CreateGroupResult } from './create-group-dialog.component';
import { ProposalPanelComponent } from './proposal-panel.component';

type GroupFilter = 'all' | 'none' | 'with' | number;

/**
 * Vista "Alumnos": todos los inscritos en una tabla con su grupo, filtros para buscar
 * rápido y, si la formación es asignada, el armado de grupos con IA.
 */
@Component({
  selector: 'app-roster-tab',
  imports: [
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTooltipModule,
    ProposalPanelComponent,
  ],
  template: `
    @if (proposal()) {
      <app-proposal-panel
        [(proposal)]="proposal"
        [busy]="working()"
        (confirmed)="afterConfirm()"
        (discard)="proposal.set(null)"
        (again)="propose()"
      />
    } @else {
      <div class="box">
        <div class="box-header">
          <strong>{{ students().length }} inscritos</strong>
          <span class="muted">{{ withoutGroup() }} sin grupo</span>
          <span class="spacer"></span>
          @if (section().is_active) {
            <button mat-stroked-button type="button" (click)="createGroup([])">
              <mat-icon>add</mat-icon>
              Nuevo grupo
            </button>
          }
          @if (section().group_mode === 'assigned') {
            <mat-form-field appearance="outline" subscriptSizing="dynamic" class="size">
              <mat-label>Integrantes por grupo</mat-label>
              <mat-select [(ngModel)]="size">
                @for (n of sizes; track n) {
                  <mat-option [value]="n">{{ n }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <button
              mat-flat-button
              type="button"
              [disabled]="working() || withoutGroup() < 2"
              [matTooltip]="withoutGroup() < 2 ? 'No hay alumnos sin grupo para repartir' : ''"
              (click)="propose()"
            >
              <mat-icon>auto_awesome</mat-icon>
              Armar grupos con IA
            </button>
          }
        </div>

        @if (working()) {
          <mat-progress-bar mode="indeterminate" />
        }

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
          @if (filtering()) {
            <button mat-button type="button" (click)="clearFilters()">Limpiar</button>
          }
        </div>

        @if (selected().size > 0) {
          <div class="selection">
            <strong>{{ selected().size }} {{ selected().size === 1 ? 'seleccionado' : 'seleccionados' }}</strong>
            <button mat-flat-button type="button" [disabled]="!section().is_active || selected().size > 10" (click)="createGroup(selectedStudents())">
              Crear grupo
            </button>
            <button mat-stroked-button type="button" [matMenuTriggerFor]="bulkAdd" [disabled]="groupsWithRoom().length === 0">
              Agregar a un grupo
            </button>
            <mat-menu #bulkAdd="matMenu">
              @for (target of groupsWithRoom(); track target.id) {
                <button mat-menu-item type="button" (click)="addSelectedTo(target)">
                  {{ target.name }} ({{ target.members_count }}/{{ target.max_members }})
                </button>
              }
            </mat-menu>
            <button mat-button type="button" (click)="toggleAll(false)">Quitar selección</button>
          </div>
        }

        @if (loading()) {
          <mat-progress-bar mode="indeterminate" />
        } @else {
          <table class="data">
            <thead>
              <tr>
                <th class="check">
                  <mat-checkbox
                    [checked]="allSelected()"
                    [indeterminate]="selected().size > 0 && !allSelected()"
                    [disabled]="selectable().length === 0"
                    (change)="toggleAll($event.checked)"
                    aria-label="Seleccionar a los alumnos sin grupo"
                  />
                </th>
                <th>Estudiante</th>
                <th>Grupo</th>
                <th>Compromiso</th>
                <th>Rol preferido</th>
                <th>Habilidades</th>
                <th>Avance</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (s of visible(); track s.id) {
                <tr [class.picked]="selected().has(s.id)">
                  <td class="check">
                    @if (!s.group) {
                      <mat-checkbox [checked]="selected().has(s.id)" (change)="toggle(s.id)" [aria-label]="'Seleccionar a ' + s.name" />
                    }
                  </td>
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
                  <td>
                    <button mat-icon-button type="button" [matMenuTriggerFor]="menu" aria-label="Acciones">
                      <mat-icon>more_vert</mat-icon>
                    </button>
                    <mat-menu #menu="matMenu">
                      @if (s.group; as g) {
                        <button mat-menu-item type="button" [matMenuTriggerFor]="moveMenu" [disabled]="otherGroups(g.id).length === 0">
                          Mover a otro grupo
                        </button>
                        <mat-menu #moveMenu="matMenu">
                          @for (target of otherGroups(g.id); track target.id) {
                            <button mat-menu-item type="button" (click)="run(teacher.moveMember(g.id, s.id, target.id), 'Alumno movido.')">
                              {{ target.name }} ({{ target.members_count }}/{{ target.max_members }})
                            </button>
                          }
                        </mat-menu>
                        @if (!isLeader(s)) {
                          <button mat-menu-item type="button" (click)="run(teacher.setLeader(g.id, s.id), 'Líder actualizado.')">
                            Hacer líder
                          </button>
                        }
                        <button mat-menu-item type="button" (click)="run(teacher.removeMember(g.id, s.id), 'Alumno sacado del grupo.')">
                          Sacar del grupo
                        </button>
                      } @else {
                        <button mat-menu-item type="button" [matMenuTriggerFor]="addMenu" [disabled]="openGroups().length === 0">
                          Agregar a un grupo
                        </button>
                        <mat-menu #addMenu="matMenu">
                          @for (target of openGroups(); track target.id) {
                            <button mat-menu-item type="button" (click)="run(teacher.addMember(target.id, s.id), 'Alumno agregado.')">
                              {{ target.name }} ({{ target.members_count }}/{{ target.max_members }})
                            </button>
                          }
                        </mat-menu>
                      }
                    </mat-menu>
                  </td>
                </tr>
              } @empty {
                <tr><td class="muted" colspan="8">Ningún alumno coincide con los filtros.</td></tr>
              }
            </tbody>
          </table>
        }
      </div>
    }
  `,
  styles: [
    `
      .spacer {
        flex: 1;
      }

      .nowrap {
        white-space: nowrap;
      }

      .leader {
        margin-left: 6px;
        font-size: 12px;
        font-weight: 500;
        color: var(--uta-blue);
      }

      .size {
        width: 190px;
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
      }

      .filters .search {
        width: 240px;
      }

      .box-header mat-form-field,
      .filters mat-form-field {
        --mat-form-field-container-height: 36px;
        --mat-form-field-container-vertical-padding: 6px;
        --mat-form-field-container-text-size: 13px;
        --mat-select-trigger-text-size: 13px;
        --mdc-outlined-text-field-container-shape: 6px;
      }

      .filters mat-icon[matPrefix] {
        margin: 0 4px 0 8px;
        font-size: 18px;
        width: 18px;
        height: 18px;
        color: var(--muted);
      }

      .selection {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 14px;
        background: #f3f6fb;
        border-bottom: 1px solid var(--border);
      }

      th.check,
      td.check {
        width: 44px;
        padding-right: 0;
      }

      tr.picked td {
        background: #f3f6fb;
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
  readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly section = input.required<Section>();
  readonly changed = output<void>();

  readonly roles = ROLE_LABELS;
  readonly roleKeys = Object.keys(ROLE_LABELS) as (keyof typeof ROLE_LABELS)[];
  readonly sizes = [2, 3, 4, 5, 6, 7, 8];
  size = 5;

  readonly students = signal<RosterStudent[]>([]);
  readonly loading = signal(true);
  readonly working = signal(false);
  readonly proposal = signal<Proposal | null>(null);

  readonly query = signal('');
  readonly groupFilter = signal<GroupFilter>('all');
  readonly levelFilter = signal<string>('all');
  readonly roleFilter = signal<string>('all');
  readonly skillFilter = signal<string>('all');

  readonly selected = signal(new Set<number>());
  /** Alumnos visibles que se pueden seleccionar: los que no tienen grupo. */
  readonly selectable = computed(() => this.visible().filter((s) => !s.group));
  readonly allSelected = computed(
    () => this.selectable().length > 0 && this.selectable().every((s) => this.selected().has(s.id)),
  );
  readonly selectedStudents = computed(() => this.students().filter((s) => this.selected().has(s.id)));
  readonly groupsWithRoom = computed(() =>
    this.groups().filter((g) => g.members_count + this.selected().size <= g.max_members),
  );

  readonly withoutGroup = computed(() => this.students().filter((s) => !s.group).length);
  readonly groups = computed<Group[]>(() => this.section().groups ?? []);
  readonly openGroups = computed(() => this.groups().filter((g) => g.members_count < g.max_members));
  readonly skills = computed(() => [...new Set(this.students().flatMap((s) => s.skills))].sort());

  readonly filtering = computed(
    () =>
      this.query().trim() !== '' ||
      this.groupFilter() !== 'all' ||
      this.levelFilter() !== 'all' ||
      this.roleFilter() !== 'all' ||
      this.skillFilter() !== 'all',
  );

  readonly visible = computed(() => {
    const text = this.normalize(this.query().trim());
    const group = this.groupFilter();
    const level = this.levelFilter();
    const role = this.roleFilter();
    const skill = this.skillFilter();

    return this.students().filter((s) => {
      if (text && !this.normalize(s.name).includes(text)) {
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
    this.load();
  }

  load(): void {
    this.teacher.roster(this.section().id).subscribe({
      next: (response) => {
        this.students.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notify(extractApiError(error, 'No se pudo cargar la lista de inscritos.'));
      },
    });
  }

  toggle(id: number): void {
    const next = new Set(this.selected());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.selected.set(next);
  }

  toggleAll(checked: boolean): void {
    this.selected.set(checked ? new Set(this.selectable().map((s) => s.id)) : new Set());
  }

  createGroup(members: RosterStudent[]): void {
    const data: CreateGroupData = {
      suggestedName: this.suggestedName(),
      members: members.map((m) => ({ id: m.id, name: m.name })),
    };
    this.dialog
      .open(CreateGroupDialogComponent, { data })
      .afterClosed()
      .subscribe((result: CreateGroupResult | undefined) => {
        if (!result) {
          return;
        }
        this.selected.set(new Set());
        this.run(
          this.teacher.createGroup(this.section().id, { ...result, member_ids: data.members.map((m) => m.id) }),
          `${result.name} creado.`,
        );
      });
  }

  /** Agrega a los seleccionados uno por uno (el backend revisa el cupo en cada uno). */
  addSelectedTo(group: Group): void {
    const ids = [...this.selected()];
    this.selected.set(new Set());
    this.run(
      from(ids).pipe(
        concatMap((id) => this.teacher.addMember(group.id, id)),
        toArray(),
      ),
      ids.length === 1 ? `Alumno agregado a ${group.name}.` : `${ids.length} alumnos agregados a ${group.name}.`,
    );
  }

  private suggestedName(): string {
    const taken = new Set(this.groups().map((g) => g.name));
    let n = this.groups().length + 1;
    while (taken.has(`Grupo ${n}`)) {
      n++;
    }
    return `Grupo ${n}`;
  }

  clearFilters(): void {
    this.query.set('');
    this.groupFilter.set('all');
    this.levelFilter.set('all');
    this.roleFilter.set('all');
    this.skillFilter.set('all');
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

  otherGroups(groupId: number): Group[] {
    return this.openGroups().filter((g) => g.id !== groupId);
  }

  propose(): void {
    this.working.set(true);
    this.teacher.propose(this.section().id, this.size).subscribe({
      next: (response) => {
        this.proposal.set(response.data);
        this.working.set(false);
      },
      error: (error: unknown) => {
        this.working.set(false);
        this.notify(extractApiError(error, 'No se pudo armar la propuesta.'));
      },
    });
  }

  afterConfirm(): void {
    this.changed.emit();
    this.load();
  }

  run(request: Observable<unknown>, message: string): void {
    request.subscribe({
      next: () => {
        this.notify(message);
        this.changed.emit();
        this.load();
      },
      error: (error: unknown) => this.notify(extractApiError(error, 'No se pudo completar la acción.')),
    });
  }

  private normalize(text: string): string {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 4000 });
  }
}
