import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, HostListener, inject, input, OnDestroy, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { forkJoin, Observable } from 'rxjs';
import { extractApiError } from '../../../core/api-error';
import {
  Board,
  BoardGroup,
  DAY_LABELS,
  Day,
  ENGAGEMENT_LABELS,
  GOAL_LABELS,
  ROLE_LABELS,
  RosterStudent,
  Section,
  SLOT_LABELS,
} from '../../../core/models';
import { PendingChanges } from '../../../core/pending-changes';
import { TeacherService } from '../../../core/teacher.service';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/confirm-dialog.component';
import { GroupSettings, GroupSettingsData, GroupSettingsDialogComponent } from './group-settings-dialog.component';
import { normalize, RosterTabComponent } from './roster-tab.component';

/** Grupo del borrador; "key" lo identifica aunque todavía no tenga id. */
interface DraftGroup extends BoardGroup {
  key: string;
}

const NONE = 'none';

/**
 * Tablero de grupos: columna "Sin grupo" y una tarjeta por grupo. Todo lo que hace
 * el docente (arrastrar, crear, disolver, IA) es un borrador hasta "Guardar cambios".
 */
@Component({
  selector: 'app-group-board',
  imports: [
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    FormsModule,
    NgTemplateOutlet,
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTooltipModule,
    RosterTabComponent,
  ],
  template: `
    <div class="toolbar">
      @if (mode() === 'board' && editable() && !loading()) {
        <button mat-stroked-button type="button" [matMenuTriggerFor]="newGroupMenu">
          <mat-icon>add</mat-icon>
          Nuevo grupo
          <mat-icon iconPositionEnd>expand_more</mat-icon>
        </button>
        <mat-menu #newGroupMenu="matMenu">
          @for (n of newSizes; track n) {
            <button mat-menu-item type="button" (click)="addGroup(n)">{{ n }} integrantes</button>
          }
        </mat-menu>
        @if (groupSize(); as size) {
          <!-- Con grupos armados, la IA usa su tamaño: un clic y listo. -->
          <button
            mat-stroked-button
            type="button"
            [disabled]="working() || unassigned().length < 2"
            [matTooltip]="unassigned().length < 2 ? 'No hay alumnos sin grupo para repartir' : 'Grupos de ' + size + ', según tus grupos'"
            (click)="requestProposal(size)"
          >
            <mat-icon>auto_awesome</mat-icon>
            Armar con IA
          </button>
        } @else {
          <button
            mat-stroked-button
            type="button"
            [disabled]="working() || unassigned().length < 2"
            [matTooltip]="unassigned().length < 2 ? 'No hay alumnos sin grupo para repartir' : ''"
            [matMenuTriggerFor]="aiMenu"
          >
            <mat-icon>auto_awesome</mat-icon>
            Armar con IA
            <mat-icon iconPositionEnd>expand_more</mat-icon>
          </button>
          <mat-menu #aiMenu="matMenu">
            @for (n of aiSizes; track n) {
              <button mat-menu-item type="button" (click)="requestProposal(n)">Grupos de {{ n }}</button>
            }
          </mat-menu>
        }
        <button mat-button type="button" [disabled]="draft().length === 0" (click)="clearAll()">Deshacer todos los grupos</button>
      }
      <span class="spacer"></span>
      <!-- Cambiar la forma de ver es secundario: íconos chicos, no otro selector azul. -->
      <div class="views" role="group" aria-label="Forma de ver">
        <button mat-icon-button type="button" [class.on]="mode() === 'board'" matTooltip="Tablero" aria-label="Tablero" (click)="mode.set('board')">
          <mat-icon>view_kanban</mat-icon>
        </button>
        <button mat-icon-button type="button" [class.on]="mode() === 'list'" matTooltip="Lista" aria-label="Lista" (click)="mode.set('list')">
          <mat-icon>list</mat-icon>
        </button>
      </div>
    </div>

    @if (mode() === 'list') {
      <app-roster-tab [section]="section()" />
    }

    <div [hidden]="mode() !== 'board'">
      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      } @else {
        @if (editable() && original().open_round_closes_at; as closes) {
          <p class="warning">
            Hay una coevaluación abierta hasta el {{ closes | date: 'dd-MM-yyyy' }}. Si cambias los grupos, quienes no han
            respondido evaluarán a sus compañeros nuevos.
          </p>
        }
        @if (working()) {
          <mat-progress-bar mode="indeterminate" />
        }

        <div class="board" cdkDropListGroup>
          <section class="column">
            <div class="column-head">
              <strong>Sin grupo</strong>
              <span class="count">{{ unassigned().length }}</span>
            </div>
            <div class="column-filters">
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-icon matPrefix>search</mat-icon>
                <input matInput placeholder="Buscar" [ngModel]="query()" (ngModelChange)="query.set($event)" />
              </mat-form-field>
              <div class="pair">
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
                  <mat-label>Rol</mat-label>
                  <mat-select [ngModel]="roleFilter()" (ngModelChange)="roleFilter.set($event)">
                    <mat-option value="all">Todos</mat-option>
                    @for (r of roleKeys; track r) {
                      <mat-option [value]="r">{{ roles[r] }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
              </div>
            </div>
            <div
              class="list unassigned"
              cdkDropList
              [cdkDropListData]="none"
              [cdkDropListDisabled]="!editable()"
              cdkDropListSortingDisabled
              (cdkDropListDropped)="dropped($event)"
            >
              @for (s of visibleUnassigned(); track s.id) {
                <div class="student" cdkDrag [cdkDragData]="s.id" (cdkDragStarted)="draggingId.set(s.id)" (cdkDragEnded)="draggingId.set(null)" [class.picked]="selectedId() === s.id" (click)="open(s.id)">
                  <ng-container *ngTemplateOutlet="row; context: { $implicit: s, leader: false }" />
                </div>
              } @empty {
                @if (unassigned().length > 0) {
                  <p class="empty">Nadie coincide con los filtros.</p>
                }
              }
            </div>
          </section>

          <div class="groups">
            @for (g of draft(); track g.key) {
              <section class="card" [class.reject]="rejects(g)">
                <div class="card-head">
                  <strong>{{ g.name }}</strong>
                  <span class="muted small">{{ g.member_ids.length }}/{{ g.max_members }}</span>
                  <span class="spacer"></span>
                  @if (editable()) {
                    <button mat-icon-button type="button" [matMenuTriggerFor]="groupMenu" [attr.aria-label]="'Opciones de ' + g.name">
                      <mat-icon>more_vert</mat-icon>
                    </button>
                    <mat-menu #groupMenu="matMenu">
                      <button mat-menu-item type="button" (click)="editGroup(g)">Nombre y cupo</button>
                      @if (g.id && changes() === 0) {
                        <button mat-menu-item type="button" (click)="goToGroup(g.id)">Ver página del grupo</button>
                      }
                      <button mat-menu-item type="button" (click)="dissolve(g.key)">Disolver</button>
                    </mat-menu>
                  }
                </div>
                @if (g.description) {
                  <p class="reason" [matTooltip]="g.description">{{ g.description }}</p>
                }
                <div
                  class="list"
                  cdkDropList
                  [cdkDropListData]="g.key"
                  [cdkDropListDisabled]="!editable()"
                  [cdkDropListEnterPredicate]="canEnter"
                  cdkDropListSortingDisabled
                  (cdkDropListDropped)="dropped($event)"
                >
                  @for (id of g.member_ids; track id) {
                    @if (student(id); as s) {
                      <div class="student" cdkDrag [cdkDragData]="s.id" (cdkDragStarted)="draggingId.set(s.id)" (cdkDragEnded)="draggingId.set(null)" [class.picked]="selectedId() === s.id" (click)="open(s.id)">
                        <ng-container *ngTemplateOutlet="row; context: { $implicit: s, leader: g.leader_id === s.id }" />
                      </div>
                    }
                  } @empty {
                    <p class="empty">Arrastra alumnos aquí.</p>
                  }
                </div>
              </section>
            } @empty {
              <p class="muted no-groups">
                Aún no hay grupos.
              </p>
            }
          </div>
        </div>
      }
    </div>

    @if (mode() === 'board' && changes() > 0) {
      <div class="savebar">
        <span class="pending">{{ changes() === 1 ? '1 cambio sin guardar' : changes() + ' cambios sin guardar' }}</span>
        <span class="spacer"></span>
        <button mat-button type="button" [disabled]="working()" (click)="discard()">Descartar</button>
        <button mat-flat-button type="button" [disabled]="working()" (click)="save()">Guardar cambios</button>
      </div>
    }

    <ng-template #row let-s let-leader="leader">
      <span class="who">
        <span class="name">
          {{ s.name }}
          @if (leader) {
            <span class="leader">líder</span>
          }
        </span>
        <span class="role">{{ roleText(s) }}</span>
      </span>
      <span [class]="'level ' + s.engagement.level">{{ levelText(s) }}</span>
    </ng-template>

    @if (selected(); as s) {
      <aside class="panel" aria-label="Perfil del alumno">
        <div class="panel-head">
          <strong>{{ s.name }}</strong>
          <span class="spacer"></span>
          <button mat-icon-button type="button" aria-label="Cerrar" (click)="selectedId.set(null)">
            <mat-icon>close</mat-icon>
          </button>
        </div>
        <div class="panel-body">
          <p class="muted">{{ groupOf(s.id)?.name ?? 'Sin grupo' }}</p>

          @if (editable()) {
            <div class="actions">
              <button mat-stroked-button type="button" [matMenuTriggerFor]="moveMenu">Mover a…</button>
              <mat-menu #moveMenu="matMenu">
                @for (g of draft(); track g.key) {
                  @if (g.key !== groupOf(s.id)?.key) {
                    <button mat-menu-item type="button" [disabled]="g.member_ids.length >= g.max_members" (click)="move(s.id, g.key)">
                      {{ g.name }} ({{ g.member_ids.length }}/{{ g.max_members }})
                    </button>
                  }
                }
              </mat-menu>
              @if (groupOf(s.id); as g) {
                @if (g.leader_id !== s.id) {
                  <button mat-stroked-button type="button" (click)="makeLeader(g.key, s.id)">Hacer líder</button>
                }
                <button mat-button type="button" (click)="move(s.id, none)">Sacar del grupo</button>
              }
            </div>
          }

          <dl>
            <dt>Compromiso</dt>
            <dd>
              <span [class]="'level ' + s.engagement.level">{{ levelText(s) }}</span>
              <span class="muted small">{{ countText(s) }}</span>
            </dd>
            <dt>Rol preferido</dt>
            <dd>{{ s.preferred_role ? roles[s.preferred_role] : 'No lo indicó' }}</dd>
            <dt>Habilidades</dt>
            <dd>{{ s.skills.length ? s.skills.join(', ') : 'No indicó habilidades' }}</dd>
            <dt>Horario disponible</dt>
            <dd>
              @for (line of scheduleLines(s); track line) {
                <div>{{ line }}</div>
              } @empty {
                No indicó horario
              }
            </dd>
            <dt>Meta</dt>
            <dd>{{ s.goal ? goals[s.goal] : 'No la indicó' }}</dd>
            <dt>Avance en la malla</dt>
            <dd>{{ s.progress_percent }} %</dd>
            @if (s.bio) {
              <dt>Sobre mí</dt>
              <dd>{{ s.bio }}</dd>
            }
          </dl>
        </div>
      </aside>
    }
  `,
  styles: [
    `
      .views {
        display: flex;
        gap: 2px;
      }

      .views button {
        color: var(--muted);
        border-radius: 6px;
      }

      .views button.on {
        color: var(--text, #1f2328);
        background: var(--border-soft);
      }

      .toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
      }

      .toolbar mat-form-field,
      .column-filters mat-form-field {
        --mat-form-field-container-height: 36px;
        --mat-form-field-container-vertical-padding: 6px;
        --mat-form-field-container-text-size: 13px;
        --mat-select-trigger-text-size: 13px;
      }

      .spacer {
        flex: 1;
      }

      .warning {
        margin: 0 0 12px;
        padding: 10px 12px;
        background: #fff8e1;
        border: 1px solid #f0d98a;
        border-radius: 6px;
        font-size: 13px;
      }

      .pending {
        color: var(--medium);
        font-size: 13px;
        font-weight: 500;
      }

      .board {
        display: grid;
        grid-template-columns: 300px 1fr;
        gap: 16px;
        align-items: start;
      }

      .column,
      .card {
        background: #fff;
        border: 1px solid var(--border);
        border-radius: 6px;
      }

      .column {
        position: sticky;
        top: 64px;
        display: flex;
        flex-direction: column;
        max-height: calc(100vh - 90px);
      }

      .column-head,
      .card-head {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 44px;
        padding: 4px 6px 4px 12px;
        background: var(--canvas);
        border-bottom: 1px solid var(--border);
        border-radius: 6px 6px 0 0;
      }

      .column-filters {
        display: grid;
        gap: 6px;
        padding: 8px;
        border-bottom: 1px solid var(--border);
      }

      .column-filters .pair {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
      }

      .column-filters mat-icon[matPrefix] {
        margin: 0 4px 0 8px;
        font-size: 18px;
        width: 18px;
        height: 18px;
        color: var(--muted);
      }

      .unassigned {
        overflow-y: auto;
      }

      .groups {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
        gap: 14px;
      }

      .card.reject {
        border-color: var(--low);
      }

      .card.reject .card-head .small {
        color: var(--low);
        font-weight: 600;
      }

      .savebar {
        position: sticky;
        bottom: 0;
        /* Por encima del panel lateral del alumno, para que "Guardar cambios" siempre se vea. */
        z-index: 25;
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 16px -28px -40px;
        padding: 10px 28px;
        background: #fff;
        border-top: 1px solid var(--border);
        box-shadow: 0 -4px 12px rgba(31, 35, 40, 0.06);
      }

      .reason {
        display: -webkit-box;
        margin: 8px 12px 0;
        overflow: hidden;
        color: var(--muted);
        font-size: 12px;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
      }

      .list {
        min-height: 52px;
        padding: 6px;
      }

      .student {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 8px;
        margin-bottom: 4px;
        background: #fff;
        border: 1px solid var(--border-soft);
        border-radius: 6px;
        cursor: grab;
        font-size: 13px;
      }

      .student:hover {
        border-color: var(--border);
      }

      .student.picked {
        border-color: var(--uta-blue);
        background: #f3f6fb;
      }

      .who {
        display: grid;
        min-width: 0;
      }

      .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .role {
        color: var(--muted);
        font-size: 12px;
      }

      .student .level {
        white-space: nowrap;
        font-size: 12px;
      }

      .leader {
        margin-left: 4px;
        font-size: 11px;
        font-weight: 500;
        color: var(--uta-blue);
      }

      .empty {
        margin: 10px 6px;
        color: var(--muted);
        font-size: 12px;
      }

      .no-groups {
        margin: 12px 0;
      }

      /* Arrastre */
      .cdk-drag-preview {
        box-shadow: 0 6px 18px rgba(31, 35, 40, 0.18);
      }

      .cdk-drag-placeholder {
        opacity: 0.35;
      }

      .list.cdk-drop-list-receiving {
        background: #f3f6fb;
      }

      .card:has(.cdk-drop-list-dragging) {
        border-color: var(--uta-blue);
      }

      /* Panel lateral */
      .panel {
        position: fixed;
        top: 48px;
        right: 0;
        bottom: 0;
        z-index: 20;
        display: flex;
        flex-direction: column;
        width: 360px;
        background: #fff;
        border-left: 1px solid var(--border);
        box-shadow: -8px 0 24px rgba(31, 35, 40, 0.08);
      }

      .panel-head {
        display: flex;
        align-items: center;
        min-height: 52px;
        padding: 4px 8px 4px 16px;
        border-bottom: 1px solid var(--border);
      }

      .panel-body {
        overflow-y: auto;
        /* Espacio para la barra de guardado, que pasa por encima del panel. */
        padding: 12px 16px 72px;
      }

      .panel-body > p {
        margin: 0 0 12px;
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 16px;
      }

      dl {
        margin: 0;
      }

      dt {
        margin-top: 12px;
        color: var(--muted);
        font-size: 12px;
        font-weight: 600;
      }

      dd {
        margin: 2px 0 0;
      }

      dd .small {
        display: block;
      }

      @media (max-width: 1000px) {
        .board {
          grid-template-columns: 1fr;
        }

        .column {
          position: static;
          max-height: 420px;
        }
      }
    `,
  ],
})
export class GroupBoardComponent implements OnInit, OnDestroy {
  private readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly pending = inject(PendingChanges);

  readonly section = input.required<Section>();
  /** Se guardaron grupos: la página recarga la sección. */
  readonly changed = output<void>();
  /** Grupos guardados, para el contador de la pestaña (la misma fuente que el tablero). */
  readonly savedCount = output<number>();

  readonly none = NONE;
  readonly roles = ROLE_LABELS;
  readonly goals = GOAL_LABELS;
  readonly roleKeys = Object.keys(ROLE_LABELS) as (keyof typeof ROLE_LABELS)[];
  /** Tamaños para "Nuevo grupo". */
  readonly newSizes = [2, 3, 4, 5, 6, 7, 8, 9, 10];
  /** La IA arma grupos de 2 a 8. */
  readonly aiSizes = [2, 3, 4, 5, 6, 7, 8];
  /** Alumno que se está arrastrando, para marcar en rojo los grupos llenos. */
  readonly draggingId = signal<number | null>(null);

  readonly mode = signal<'board' | 'list'>('board');
  readonly loading = signal(true);
  readonly working = signal(false);
  readonly students = signal<RosterStudent[]>([]);
  readonly original = signal<Board>({ version: '', groups: [] });
  readonly draft = signal<DraftGroup[]>([]);
  readonly selectedId = signal<number | null>(null);

  readonly query = signal('');
  readonly levelFilter = signal('all');
  readonly roleFilter = signal('all');

  private newKeys = 0;
  private lastDrag = 0;

  readonly editable = computed(() => !!this.section().is_active);

  /**
   * Si ya hay grupos con integrantes, el tamaño para la IA sale de ellos: el cupo
   * más común (en empate, el mayor), limitado a lo que acepta la IA. Así reparte a
   * los que sobran con el criterio que el docente ya usó. Los grupos vacíos no cuentan.
   */
  readonly groupSize = computed<number | null>(() => {
    const groups = this.draft().filter((g) => g.member_ids.length > 0);
    if (groups.length === 0) {
      return null;
    }
    const counts = new Map<number, number>();
    for (const g of groups) {
      counts.set(g.max_members, (counts.get(g.max_members) ?? 0) + 1);
    }
    const [best] = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    return Math.min(8, Math.max(2, best));
  });

  readonly byId = computed(() => new Map(this.students().map((s) => [s.id, s])));
  readonly placed = computed(() => new Set(this.draft().flatMap((g) => g.member_ids)));
  readonly unassigned = computed(() =>
    this.students()
      .filter((s) => !this.placed().has(s.id))
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
  readonly visibleUnassigned = computed(() => {
    const text = normalize(this.query().trim());
    return this.unassigned().filter(
      (s) =>
        (!text || normalize(s.name).includes(text)) &&
        (this.levelFilter() === 'all' || s.engagement.level === this.levelFilter()) &&
        (this.roleFilter() === 'all' || s.preferred_role === this.roleFilter()),
    );
  });
  readonly selected = computed(() => {
    const id = this.selectedId();
    return id === null ? null : (this.byId().get(id) ?? null);
  });

  /** Cambios del borrador respecto de lo guardado: alumnos movidos y grupos creados, eliminados o editados. */
  readonly changes = computed(() => {
    const before = this.original().groups;
    const after = this.draft();
    const groupOf = (groups: BoardGroup[], id: number) => groups.find((g) => g.member_ids.includes(id));
    let count = 0;

    for (const s of this.students()) {
      const old = groupOf(before, s.id);
      const now = groupOf(after, s.id);
      if ((old?.id ?? null) !== (now?.id ?? null) || (!!now && now.id === null)) {
        count++;
      }
    }
    for (const g of after) {
      const old = g.id === null ? undefined : before.find((b) => b.id === g.id);
      if (!old || old.name !== g.name || old.max_members !== g.max_members || (old.leader_id !== g.leader_id && g.leader_id !== null)) {
        count++;
      }
    }
    count += before.filter((b) => !after.some((g) => g.id === b.id)).length;

    return count;
  });

  constructor() {
    effect(() => this.pending.dirty.set(this.changes() > 0));
  }

  @HostListener('window:beforeunload', ['$event'])
  warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.changes() > 0) {
      event.preventDefault();
    }
  }

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.pending.dirty.set(false);
  }

  load(): void {
    this.loading.set(true);
    forkJoin({ roster: this.teacher.roster(this.section().id), board: this.teacher.board(this.section().id) }).subscribe({
      next: ({ roster, board }) => {
        this.students.set(roster.data);
        this.reset(board.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notify(extractApiError(error, 'No se pudieron cargar los grupos.'));
      },
    });
  }

  /** Arrastrar y soltar no debe abrir el panel del alumno. */
  open(id: number): void {
    if (Date.now() - this.lastDrag > 250) {
      this.selectedId.set(this.selectedId() === id ? null : id);
    }
  }

  student(id: number): RosterStudent | undefined {
    return this.byId().get(id);
  }

  groupOf(id: number): DraftGroup | undefined {
    return this.draft().find((g) => g.member_ids.includes(id));
  }

  /** Un grupo lleno no recibe a nadie (salvo que el alumno ya esté en él). */
  readonly canEnter = (drag: CdkDrag<number>, drop: CdkDropList<string>): boolean => {
    const group = this.draft().find((g) => g.key === drop.data);
    return !group || group.member_ids.includes(drag.data) || group.member_ids.length < group.max_members;
  };

  dropped(event: CdkDragDrop<string, string, number>): void {
    this.lastDrag = Date.now();
    if (event.previousContainer !== event.container) {
      this.move(event.item.data, event.container.data);
    }
  }

  move(studentId: number, toKey: string): void {
    this.draft.update((groups) =>
      groups.map((g) => {
        const has = g.member_ids.includes(studentId);
        if (g.key === toKey && !has) {
          return { ...g, member_ids: [...g.member_ids, studentId] };
        }
        if (g.key !== toKey && has) {
          return { ...g, member_ids: g.member_ids.filter((id) => id !== studentId), leader_id: g.leader_id === studentId ? null : g.leader_id };
        }
        return g;
      }),
    );
  }

  makeLeader(key: string, studentId: number): void {
    this.draft.update((groups) => groups.map((g) => (g.key === key ? { ...g, leader_id: studentId } : g)));
  }

  addGroup(size: number): void {
    this.draft.update((groups) => [
      ...groups,
      { key: this.newKey(), id: null, name: this.nextName(groups), max_members: size, leader_id: null, description: null, member_ids: [] },
    ]);
  }

  /** Grupo lleno mientras se arrastra a alguien que no es de él: se marca en rojo. */
  rejects(group: DraftGroup): boolean {
    const id = this.draggingId();
    return id !== null && !group.member_ids.includes(id) && group.member_ids.length >= group.max_members;
  }

  editGroup(group: DraftGroup): void {
    const data: GroupSettingsData = {
      name: group.name,
      max_members: group.max_members,
      members: group.member_ids.length,
      taken: this.draft().filter((g) => g.key !== group.key).map((g) => g.name),
    };
    this.dialog
      .open(GroupSettingsDialogComponent, { data })
      .afterClosed()
      .subscribe((result: GroupSettings | undefined) => {
        if (result) {
          this.draft.update((groups) => groups.map((g) => (g.key === group.key ? { ...g, ...result } : g)));
        }
      });
  }

  /** Sus integrantes vuelven a "Sin grupo"; el grupo se elimina al guardar. */
  dissolve(key: string): void {
    this.draft.update((groups) => groups.filter((g) => g.key !== key));
  }

  clearAll(): void {
    this.confirm({
      title: 'Deshacer todos los grupos',
      message: 'Todos los alumnos volverán a "Sin grupo".',
      confirmText: 'Deshacer',
      danger: true,
    }).subscribe((ok) => ok && this.draft.set([]));
  }

  discard(): void {
    this.confirm({
      title: 'Descartar cambios',
      message: 'Los grupos vuelven a como estaban guardados.',
      confirmText: 'Descartar',
      danger: true,
    }).subscribe((ok) => ok && this.reset(this.original()));
  }

  /** La IA reparte a los de "Sin grupo" en grupos nuevos del borrador. */
  requestProposal(size: number): void {
    const ids = this.unassigned().map((s) => s.id);
    this.working.set(true);
    this.teacher.propose(this.section().id, size, ids).subscribe({
      next: ({ data }) => {
        this.draft.update((groups) => {
          // Los grupos vacíos son cupos reservados por el docente: los primeros grupos de
          // la IA los ocupan (conservan su nombre) y solo el resto se crea como grupo nuevo.
          const next = [...groups];
          const empty = next.filter((g) => g.member_ids.length === 0).map((g) => g.key);
          for (const g of data.groups) {
            const filled = {
              // El cupo es el tamaño con que la IA armó el grupo (mínimo 2).
              max_members: Math.max(2, g.members.length),
              leader_id: g.leader_id,
              description: g.reason || null,
              member_ids: g.members.map((m) => m.id),
            };
            const slot = empty.shift();
            if (slot) {
              const i = next.findIndex((x) => x.key === slot);
              next[i] = { ...next[i], ...filled };
            } else {
              next.push({ key: this.newKey(), id: null, name: this.nextName(next), ...filled });
            }
          }
          return next;
        });
        this.working.set(false);
        this.notify(
          data.source === 'ai'
            ? `La IA armó ${data.groups.length} grupos.`
            : 'La IA no respondió; se usó el reparto automático equilibrado por compromiso. Revísalo y guarda los cambios.',
        );
      },
      error: (error: unknown) => {
        this.working.set(false);
        this.notify(extractApiError(error, 'No se pudo armar la propuesta.'));
      },
    });
  }

  save(): void {
    const small = this.draft().filter((g) => g.member_ids.length < 2);
    if (small.length === 0) {
      this.persist();
      return;
    }
    const names = small.map((g) => `${g.name} (${g.member_ids.length === 0 ? 'vacío' : '1 integrante'})`).join(', ');
    this.confirm({
      title: 'Grupos muy chicos',
      message: `${names}. ¿Guardar de todas formas?`,
      confirmText: 'Guardar',
    }).subscribe((ok) => ok && this.persist());
  }

  goToGroup(id: number): void {
    void this.router.navigate(['/app/groups', id]);
  }

  roleText(s: RosterStudent): string {
    return s.preferred_role ? ROLE_LABELS[s.preferred_role] : 'Sin rol preferido';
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

  scheduleLines(s: RosterStudent): string[] {
    return (Object.keys(DAY_LABELS) as Day[])
      .filter((d) => (s.availability[d] ?? []).length > 0)
      .map((d) => `${DAY_LABELS[d]}: ${(s.availability[d] ?? []).map((b) => SLOT_LABELS[b].toLowerCase()).join(', ')}`);
  }

  private persist(): void {
    const board: Board = {
      version: this.original().version,
      groups: this.draft().map(({ key: _key, ...g }) => g),
    };
    this.working.set(true);
    this.teacher.saveBoard(this.section().id, board).subscribe({
      next: (response) => {
        this.working.set(false);
        this.reset(response.data);
        this.notify('Grupos guardados.');
        this.teacher.roster(this.section().id).subscribe({ next: (r) => this.students.set(r.data) });
        this.changed.emit();
      },
      error: (error: unknown) => {
        this.working.set(false);
        const ref = this.snackBar.open(extractApiError(error, 'No se pudieron guardar los grupos.'), 'Recargar', { duration: 10000 });
        ref.onAction().subscribe(() => this.load());
      },
    });
  }

  private reset(board: Board): void {
    this.original.set(board);
    this.savedCount.emit(board.groups.length);
    this.draft.set(board.groups.map((g) => ({ ...g, member_ids: [...g.member_ids], key: `g${g.id}` })));
  }

  private newKey(): string {
    return `n${++this.newKeys}`;
  }

  private nextName(groups: BoardGroup[]): string {
    const taken = new Set(groups.map((g) => g.name));
    let n = groups.length + 1;
    while (taken.has(`Grupo ${n}`)) {
      n++;
    }
    return `Grupo ${n}`;
  }

  private confirm(data: ConfirmDialogData): Observable<boolean> {
    return this.dialog.open(ConfirmDialogComponent, { data }).afterClosed();
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 6000 });
  }
}
