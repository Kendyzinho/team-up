import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Observable } from 'rxjs';
import { extractApiError } from '../../../core/api-error';
import { ENGAGEMENT_LABELS, Group, ROLE_LABELS, RosterStudent, Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';

@Component({
  selector: 'app-roster-tab',
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    MatTooltipModule,
  ],
  template: `
    <div class="box">
    <div class="box-header">
      <strong>{{ students().length }} inscritos</strong>
      <span class="muted">{{ withoutGroup() }} sin grupo</span>
      <span class="spacer"></span>
      <mat-button-toggle-group
        hideSingleSelectionIndicator
        [value]="section().group_mode"
        (change)="setMode($event.value)"
        aria-label="Modo de formación de grupos"
      >
        <mat-button-toggle value="free">Formación libre</mat-button-toggle>
        <mat-button-toggle value="assigned">Asignada por el docente</mat-button-toggle>
      </mat-button-toggle-group>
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
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (s of students(); track s.id) {
            <tr>
              <td>
                <span [matTooltip]="s.bio ?? ''">{{ s.name }}</span>
                @if (isLeader(s)) {
                  <span class="leader">líder</span>
                }
              </td>
              <td class="nowrap" [class.muted]="!s.group">{{ s.group?.name ?? 'Sin grupo' }}</td>
              <td class="nowrap">
                <span [class]="'level ' + s.engagement.level">{{ levelText(s) }}</span>
                @if (s.engagement.count > 0) {
                  <span class="muted small"> ({{ s.engagement.count }})</span>
                }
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
          }
        </tbody>
      </table>
    }
    </div>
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

    `,
  ],
})
export class RosterTabComponent implements OnInit {
  readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);

  readonly section = input.required<Section>();
  readonly changed = output<void>();

  readonly roles = ROLE_LABELS;
  readonly students = signal<RosterStudent[]>([]);
  readonly loading = signal(true);

  readonly withoutGroup = computed(() => this.students().filter((s) => !s.group).length);
  readonly groups = computed<Group[]>(() => this.section().groups ?? []);
  readonly openGroups = computed(() => this.groups().filter((g) => g.members_count < g.max_members));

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

  levelText(s: RosterStudent): string {
    return s.engagement.value === null
      ? 'Sin datos'
      : `${ENGAGEMENT_LABELS[s.engagement.level]} ${s.engagement.value.toFixed(1).replace('.', ',')}`;
  }

  isLeader(s: RosterStudent): boolean {
    return !!s.group && this.groups().some((g) => g.id === s.group?.id && g.leader?.id === s.id);
  }

  otherGroups(groupId: number): Group[] {
    return this.openGroups().filter((g) => g.id !== groupId);
  }

  setMode(mode: 'free' | 'assigned'): void {
    this.run(this.teacher.setMode(this.section().id, mode), mode === 'free' ? 'Modo libre activado.' : 'Modo asignado activado.');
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

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 4000 });
  }
}
