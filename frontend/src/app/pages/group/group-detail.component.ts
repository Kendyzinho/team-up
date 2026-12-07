import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApplicationService } from '../../core/application.service';
import { extractApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { GroupService } from '../../core/group.service';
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
  imports: [
    DatePipe,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatDividerModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
  ],
  template: `
    <section class="page">
      @if (loading()) {
        <div class="state">
          <mat-progress-spinner mode="indeterminate" diameter="46" />
          <p>Cargando grupo...</p>
        </div>
      } @else if (errorMessage()) {
        <mat-card class="state-card error">
          <mat-icon>error_outline</mat-icon>
          <p>{{ errorMessage() }}</p>
          <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
        </mat-card>
      } @else if (group(); as currentGroup) {
        <a mat-button [routerLink]="backLink()" class="back-link">
          <mat-icon>arrow_back</mat-icon>
          Volver
        </a>

        <mat-card class="header-card">
          <mat-card-content>
            <div class="header-main">
              <div>
                <p class="eyebrow">
                  {{ currentGroup.section?.subject?.code }}
                  · Sección {{ currentGroup.section?.code }}
                  · {{ currentGroup.section?.period }}
                </p>
                <h1>{{ currentGroup.name }}</h1>
                <mat-chip-set>
                  <mat-chip [class.closed]="currentGroup.status === 'closed'">
                    {{ currentGroup.status === 'open' ? 'Abierto' : 'Cerrado' }}
                  </mat-chip>
                  <mat-chip>
                    Líder: {{ currentGroup.leader?.name ?? 'Sin asignar' }}
                  </mat-chip>
                </mat-chip-set>
              </div>

              <div class="header-actions">
                @if (canApply()) {
                  <button mat-flat-button type="button" (click)="openApply()">
                    <mat-icon>person_add</mat-icon>
                    Postular
                  </button>
                }

                @if (isLeader()) {
                  <button mat-stroked-button type="button" (click)="openEdit()">
                    <mat-icon>edit</mat-icon>
                    Editar
                  </button>
                  <button mat-stroked-button type="button" (click)="toggleStatus()">
                    <mat-icon>{{ currentGroup.status === 'open' ? 'lock' : 'lock_open' }}</mat-icon>
                    {{ currentGroup.status === 'open' ? 'Cerrar grupo' : 'Reabrir grupo' }}
                  </button>
                  <button mat-stroked-button color="warn" type="button" (click)="deleteGroup()">
                    <mat-icon>delete</mat-icon>
                    Eliminar
                  </button>
                } @else if (isMember()) {
                  <button mat-stroked-button color="warn" type="button" (click)="leaveGroup()">
                    <mat-icon>logout</mat-icon>
                    Salir del grupo
                  </button>
                }
              </div>
            </div>

            @if (currentGroup.description) {
              <p class="description">{{ currentGroup.description }}</p>
            }

            <div class="capacity-row">
              <span>{{ currentGroup.members_count }} de {{ currentGroup.max_members }} integrantes</span>
              <span class="slots">{{ currentGroup.available_slots }} cupo(s) disponible(s)</span>
            </div>
            <mat-progress-bar
              mode="determinate"
              [value]="(currentGroup.members_count / currentGroup.max_members) * 100"
            />

            <div class="meta">
              <span>
                <mat-icon>person</mat-icon>
                {{ currentGroup.section?.teacher?.name ?? 'Docente por asignar' }}
              </span>
              @if (currentGroup.section?.schedule) {
                <span>
                  <mat-icon>schedule</mat-icon>
                  {{ currentGroup.section?.schedule }}
                </span>
              }
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-header>
            <mat-card-title>Integrantes</mat-card-title>
            <mat-card-subtitle>Equipo actual del grupo</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <div class="member-list">
              @for (member of currentGroup.members ?? []; track member.id) {
                <div class="member-row">
                  <div class="avatar">{{ initials(member.user?.name) }}</div>
                  <div class="member-info">
                    <p class="member-name">
                      {{ member.user?.name }}
                      @if (member.role === 'leader') {
                        <mat-chip class="leader-chip">Líder</mat-chip>
                      }
                    </p>
                    <p class="member-email">{{ member.user?.email }}</p>
                    <p class="member-date">
                      Se unió el {{ member.joined_at | date: 'dd/MM/yyyy' }}
                    </p>
                  </div>
                  @if (isLeader() && member.role !== 'leader' && member.user) {
                    <button
                      mat-icon-button
                      color="warn"
                      type="button"
                      matTooltip="Eliminar del grupo"
                      (click)="removeMember(member)"
                    >
                      <mat-icon>person_remove</mat-icon>
                    </button>
                  }
                </div>
                <mat-divider />
              }
            </div>
          </mat-card-content>
        </mat-card>

        @if (canSeeApplications()) {
          <mat-card>
            <mat-card-header>
              <mat-card-title>Postulaciones pendientes</mat-card-title>
              <mat-card-subtitle>
                Revisa y responde las solicitudes para unirse al grupo
              </mat-card-subtitle>
            </mat-card-header>
            <mat-card-content>
              @if (applications().length === 0) {
                <p class="empty">No hay postulaciones pendientes.</p>
              } @else {
                @for (application of applications(); track application.id) {
                  <div class="application-row">
                    <div class="avatar small">{{ initials(application.user?.name) }}</div>
                    <div class="application-info">
                      <p class="member-name">{{ application.user?.name }}</p>
                      <p class="member-email">{{ application.user?.email }}</p>
                      @if (application.message) {
                        <p class="application-message">"{{ application.message }}"</p>
                      }
                      <p class="member-date">
                        Postuló el {{ application.created_at | date: 'dd/MM/yyyy HH:mm' }}
                      </p>
                    </div>
                    <div class="application-actions">
                      <button
                        mat-flat-button
                        type="button"
                        [disabled]="currentGroup.is_full"
                        (click)="decide(application, 'accepted')"
                      >
                        Aceptar
                      </button>
                      <button
                        mat-stroked-button
                        color="warn"
                        type="button"
                        (click)="decide(application, 'rejected')"
                      >
                        Rechazar
                      </button>
                    </div>
                  </div>
                  <mat-divider />
                }
              }
            </mat-card-content>
          </mat-card>
        }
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

      .back-link {
        align-self: flex-start;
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

      .header-card {
        border-left: 6px solid var(--mat-sys-primary);
      }

      .header-main {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: flex-start;
      }

      .eyebrow {
        margin: 0 0 0.15rem;
        font-size: 0.75rem;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--mat-sys-primary);
        font-weight: 600;
      }

      .header-card h1 {
        margin: 0 0 0.5rem;
        font-size: 1.6rem;
      }

      .header-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        justify-content: flex-end;
      }

      .header-actions mat-icon,
      .header-actions button mat-icon {
        margin-right: 0.25rem;
      }

      .description {
        margin: 1rem 0;
        color: var(--mat-sys-on-surface-variant);
        line-height: 1.5;
      }

      .capacity-row {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        font-size: 0.85rem;
        margin-bottom: 0.35rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .slots {
        font-weight: 600;
        color: var(--mat-sys-primary);
      }

      .meta {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        margin-top: 1rem;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.88rem;
      }

      .meta span {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
      }

      .meta mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }

      .member-list {
        display: flex;
        flex-direction: column;
      }

      .member-row,
      .application-row {
        display: flex;
        align-items: center;
        gap: 0.85rem;
        padding: 0.85rem 0;
      }

      .avatar {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
        font-weight: 700;
        font-size: 0.9rem;
        flex-shrink: 0;
      }

      .avatar.small {
        width: 38px;
        height: 38px;
        font-size: 0.8rem;
      }

      .member-info,
      .application-info {
        flex: 1;
        min-width: 0;
      }

      .member-name {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin: 0;
        font-weight: 600;
      }

      .leader-chip {
        font-size: 0.68rem;
        min-height: 22px;
        background: var(--mat-sys-tertiary-container);
        color: var(--mat-sys-on-tertiary-container);
      }

      .member-email {
        margin: 0.1rem 0;
        font-size: 0.82rem;
        color: var(--mat-sys-on-surface-variant);
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .member-date {
        margin: 0;
        font-size: 0.75rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .application-message {
        margin: 0.35rem 0;
        font-style: italic;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.85rem;
      }

      .application-actions {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        justify-content: flex-end;
      }

      .empty {
        margin: 0.5rem 0;
        color: var(--mat-sys-on-surface-variant);
      }

      @media (max-width: 700px) {
        .header-main {
          flex-direction: column;
        }

        .header-actions {
          justify-content: flex-start;
        }

        .application-row {
          flex-direction: column;
          align-items: flex-start;
        }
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

  readonly group = signal<Group | null>(null);
  readonly applications = signal<Application[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly user = this.auth.user;

  readonly isStudent = computed(() => this.auth.role() === 'student');
  readonly isAdmin = computed(() => this.auth.role() === 'admin');
  readonly isTeacher = computed(() => this.auth.role() === 'teacher');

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

  // Pantalla a la que vuelve cada rol: "Mis grupos" es solo de estudiantes.
  readonly backLink = computed<(string | number)[]>(() => {
    const sectionId = this.group()?.section?.id;

    if (this.isTeacher() && sectionId) {
      return ['/app/teacher/sections', sectionId];
    }

    if (this.isAdmin()) {
      return ['/app/admin/sections'];
    }

    return ['/app/my-groups'];
  });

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
          sectionName: `${current.section?.subject?.code ?? ''} · Sección ${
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
      message: `¿Seguro que quieres eliminar el grupo "${current.name}"? Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar',
      danger: true,
    }).subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }

      this.groupService.delete(current.id).subscribe({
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
