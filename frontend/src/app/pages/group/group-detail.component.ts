import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { ApplicationService } from '../../core/application.service';
import { extractApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { BreadcrumbService, Crumb } from '../../core/breadcrumb.service';
import { GroupService } from '../../core/group.service';
import { TeacherService } from '../../core/teacher.service';
import { Application, Group, GroupMember } from '../../core/models';
import {
  ApplyDialogComponent,
  ApplyDialogResult,
} from '../../shared/apply-dialog.component';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog.component';
import {
  GroupFormDialogComponent,
  GroupFormResult,
} from '../../shared/group-form-dialog.component';

@Component({
  selector: 'app-group-detail',
  imports: [DatePipe, MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule],
  template: `
    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (errorMessage()) {
      <p class="error">{{ errorMessage() }}</p>
      <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
    } @else if (group(); as g) {
      <div class="head">
        <div>
          <h1 class="page-title">{{ g.name }}</h1>
          <p class="page-meta">{{ meta(g) }}</p>
        </div>
        <div class="actions">
          @if (canApply()) {
            <button mat-flat-button type="button" (click)="openApply()">Postular</button>
          }
          @if (isLeader()) {
            <button mat-stroked-button type="button" (click)="openEdit()">Editar</button>
            <!-- En formación asignada los grupos los arma el docente: el líder no los abre, cierra ni elimina. -->
            @if (!assigned()) {
              <button mat-stroked-button type="button" (click)="toggleStatus()">
                {{ g.status === 'open' ? 'Cerrar grupo' : 'Reabrir grupo' }}
              </button>
              <button mat-stroked-button type="button" class="danger" (click)="deleteGroup()">Eliminar</button>
            }
          } @else if (isMember()) {
            @if (!assigned()) {
              <button mat-stroked-button type="button" class="danger" (click)="leaveGroup()">Salir del grupo</button>
            }
          } @else if (isSectionTeacher()) {
            <button mat-stroked-button type="button" class="danger" (click)="deleteGroup()">Eliminar grupo</button>
          }
        </div>
      </div>

      @if (g.description) {
        <p class="description">{{ g.description }}</p>
      }

      <h2>Integrantes<span class="count">{{ g.members_count }} de {{ g.max_members }}</span><span class="label">{{ g.status === 'open' ? 'Abierto' : 'Cerrado' }}</span></h2>
      <div class="box">
        <table class="data">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Desde</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (member of g.members ?? []; track member.id) {
              <tr>
                <td>{{ member.user?.name }}</td>
                <td class="muted">{{ member.user?.email }}</td>
                <td>{{ member.role === 'leader' ? 'Líder' : 'Integrante' }}</td>
                <td class="muted">{{ member.joined_at | date: 'dd-MM-yyyy' }}</td>
                <td class="right">
                  @if (isLeader() && !assigned() && member.role !== 'leader' && member.user) {
                    <button mat-icon-button type="button" matTooltip="Sacar del grupo" aria-label="Sacar del grupo" (click)="removeMember(member)">
                      <mat-icon>person_remove</mat-icon>
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (canSeeApplications()) {
        <h2 id="postulaciones">Postulaciones pendientes<span class="count">{{ applications().length }}</span></h2>
        @if (applications().length === 0) {
          <p class="muted">No hay postulaciones pendientes.</p>
        } @else {
          <div class="box">
            <table class="data">
              <thead>
                <tr>
                  <th>Estudiante</th>
                  <th>Mensaje</th>
                  <th>Fecha</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (application of applications(); track application.id) {
                  <tr>
                    <td>
                      {{ application.user?.name }}
                      <div class="muted small">{{ application.user?.email }}</div>
                    </td>
                    <td class="muted message">{{ application.message }}</td>
                    <td class="muted nowrap">{{ application.created_at | date: 'dd-MM-yyyy' }}</td>
                    <td class="right nowrap">
                      <button mat-flat-button type="button" [disabled]="g.is_full" (click)="decide(application, 'accepted')">Aceptar</button>
                      <button mat-stroked-button type="button" (click)="decide(application, 'rejected')">Rechazar</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    }
  `,
  styles: [
    `
      .head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }

      .actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }

      .danger {
        color: var(--low) !important;
      }

      .description {
        margin: 0 0 16px;
      }

      h2 {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 20px 0 10px;
        font-size: 15px;
        font-weight: 600;
      }

      h2 .count {
        margin-left: 0;
      }

      .message {
        max-width: 320px;
      }

      .nowrap {
        white-space: nowrap;
      }

      .right {
        text-align: right;
      }

      .right button + button {
        margin-left: 6px;
      }

      .error {
        color: var(--low);
      }
    `,
  ],
})
export class GroupDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly groupService = inject(GroupService);
  private readonly applicationService = inject(ApplicationService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly auth = inject(AuthService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly teacher = inject(TeacherService);

  readonly group = signal<Group | null>(null);
  readonly applications = signal<Application[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly user = this.auth.user;

  readonly isStudent = computed(() => this.auth.role() === 'student');
  readonly isAdmin = computed(() => this.auth.role() === 'admin');
  readonly isTeacher = computed(() => this.auth.role() === 'teacher');
  /** Formación asignada: los alumnos no cambian los grupos (solo el docente). */
  readonly assigned = computed(() => this.group()?.section?.group_mode === 'assigned');

  readonly isLeader = computed(
    () => this.group()?.leader?.id === this.user()?.id,
  );

  readonly isMember = computed(() =>
    (this.group()?.members ?? []).some((member) => member.user?.id === this.user()?.id),
  );

  readonly isSectionTeacher = computed(
    () =>
      this.isTeacher() &&
      this.group()?.section?.teacher?.id === this.user()?.id,
  );

  readonly canSeeApplications = computed(
    () => this.isLeader() || this.isAdmin() || this.isSectionTeacher(),
  );

  readonly canApply = computed(() => {
    const current = this.group();

    return (
      this.isStudent() &&
      current !== null &&
      !this.isMember() &&
      current.status === 'open' &&
      !current.is_full
    );
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    const groupId = Number(this.route.snapshot.paramMap.get('groupId'));

    this.groupService.get(groupId).subscribe({
      next: (response) => {
        this.group.set(response.data);
        this.breadcrumbs.set(this.trail(response.data));
        this.loading.set(false);

        if (this.canSeeApplications()) {
          this.loadApplications(groupId);
        }
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudo cargar el grupo.'));
        this.loading.set(false);
      },
    });
  }

  /** Pantalla a la que vuelve cada rol al salir o eliminar el grupo. */
  private backLink(): (string | number)[] {
    const sectionId = this.group()?.section?.id;
    if (this.isTeacher() && sectionId) {
      return ['/app/teacher/sections', sectionId];
    }
    return this.isAdmin() ? ['/app/admin/sections'] : ['/app/my-groups'];
  }

  /** Camino de la barra superior según el rol: de dónde llega cada uno al grupo. */
  private trail(g: Group): Crumb[] {
    const section = g.section;
    if (this.isTeacher() && section) {
      return [
        { label: 'Mis secciones', link: ['/app/teacher/sections'] },
        { label: section.subject?.name ?? 'Sección', link: ['/app/teacher/sections', section.id] },
        { label: g.name },
      ];
    }
    if (this.isAdmin()) {
      return [{ label: 'Secciones', link: ['/app/admin/sections'] }, { label: g.name }];
    }
    return [{ label: 'Mis grupos', link: ['/app/my-groups'] }, { label: g.name }];
  }

  meta(g: Group): string {
    const section = g.section;
    const parts = [
      section?.subject?.name,
      section?.subject?.code,
      section ? `sección ${section.code}` : null,
      section?.period,
      g.leader ? `líder ${g.leader.name}` : null,
    ];
    return parts.filter((p) => !!p).join(', ');
  }

  initials(name: string | undefined): string {
    if (!name) {
      return '?';
    }

    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  openApply(): void {
    const current = this.group();

    if (!current) {
      return;
    }

    this.dialog
      .open<ApplyDialogComponent, { groupName: string }, ApplyDialogResult>(
        ApplyDialogComponent,
        {
          width: '480px',
          maxWidth: '95vw',
          data: { groupName: current.name },
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.applicationService.apply(current.id, result.message).subscribe({
          next: () => {
            this.notify('Postulación enviada correctamente.');
            this.load();
          },
          error: (error: unknown) => this.notifyError(error),
        });
      });
  }

  openEdit(): void {
    const current = this.group();

    if (!current) {
      return;
    }

    this.dialog
      .open<
        GroupFormDialogComponent,
        { sectionName: string; group: Group },
        GroupFormResult
      >(GroupFormDialogComponent, {
        width: '480px',
        maxWidth: '95vw',
        data: {
          sectionName: `${current.section?.subject?.code ?? ''}, Sección ${
            current.section?.code ?? ''
          }`,
          group: current,
        },
      })
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.groupService.update(current.id, result).subscribe({
          next: () => {
            this.notify('Grupo actualizado correctamente.');
            this.load();
          },
          error: (error: unknown) => this.notifyError(error),
        });
      });
  }

  toggleStatus(): void {
    const current = this.group();

    if (!current) {
      return;
    }

    const status = current.status === 'open' ? 'closed' : 'open';

    this.groupService.update(current.id, { status }).subscribe({
      next: () => {
        this.notify(status === 'open' ? 'Grupo reabierto.' : 'Grupo cerrado.');
        this.load();
      },
      error: (error: unknown) => this.notifyError(error),
    });
  }

  deleteGroup(): void {
    const current = this.group();

    if (!current) {
      return;
    }

    this.confirm({
      title: 'Eliminar grupo',
      message: this.isSectionTeacher()
        ? `¿Seguro que quieres eliminar el grupo "${current.name}"? Sus integrantes quedarán sin grupo.`
        : `¿Seguro que quieres eliminar el grupo "${current.name}"? Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar',
      danger: true,
    }).subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }

      const request = this.isSectionTeacher() ? this.teacher.deleteGroup(current.id) : this.groupService.delete(current.id);
      request.subscribe({
        next: () => {
          this.notify('Grupo eliminado.');
          void this.router.navigate(this.backLink());
        },
        error: (error: unknown) => this.notifyError(error),
      });
    });
  }

  leaveGroup(): void {
    const current = this.group();

    if (!current) {
      return;
    }

    this.confirm({
      title: 'Salir del grupo',
      message: '¿Seguro que quieres salir de este grupo?',
      confirmText: 'Salir',
      danger: true,
    }).subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }

      this.groupService.leave(current.id).subscribe({
        next: () => {
          this.notify('Saliste del grupo.');
          void this.router.navigate(this.backLink());
        },
        error: (error: unknown) => this.notifyError(error),
      });
    });
  }

  removeMember(member: GroupMember): void {
    const current = this.group();

    if (!current || !member.user) {
      return;
    }

    this.confirm({
      title: 'Eliminar integrante',
      message: `¿Eliminar a ${member.user.name} del grupo?`,
      confirmText: 'Eliminar',
      danger: true,
    }).subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }

      this.groupService.removeMember(current.id, member.user!.id).subscribe({
        next: () => {
          this.notify('Integrante eliminado del grupo.');
          this.load();
        },
        error: (error: unknown) => this.notifyError(error),
      });
    });
  }

  decide(application: Application, status: 'accepted' | 'rejected'): void {
    this.applicationService.decide(application.id, status).subscribe({
      next: () => {
        this.notify(
          status === 'accepted'
            ? 'Postulación aceptada. El estudiante ya es parte del grupo.'
            : 'Postulación rechazada.',
        );
        this.load();
      },
      error: (error: unknown) => this.notifyError(error),
    });
  }

  private loadApplications(groupId: number): void {
    this.applicationService.byGroup(groupId, 'pending').subscribe({
      next: (response) => this.applications.set(response.data),
      error: () => this.applications.set([]),
    });
  }

  private confirm(data: ConfirmDialogData) {
    return this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        width: '420px',
        maxWidth: '95vw',
        data,
      })
      .afterClosed();
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 3500 });
  }

  private notifyError(error: unknown): void {
    this.snackBar.open(extractApiError(error, 'No se pudo completar la acción.'), 'Cerrar', {
      duration: 5000,
    });
  }
}
