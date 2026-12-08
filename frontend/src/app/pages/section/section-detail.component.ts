import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { extractApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { BreadcrumbService } from '../../core/breadcrumb.service';
import { CatalogService } from '../../core/catalog.service';
import { ApplicationService } from '../../core/application.service';
import { GroupService } from '../../core/group.service';
import { Group, Section } from '../../core/models';
import { ClassmatesPanelComponent } from '../../shared/classmates-panel.component';
import {
  ApplyDialogComponent,
  ApplyDialogResult,
} from '../../shared/apply-dialog.component';
import {
  GroupFormDialogComponent,
  GroupFormResult,
} from '../../shared/group-form-dialog.component';

@Component({
  selector: 'app-section-detail',
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule, RouterLink, ClassmatesPanelComponent],
  template: `
    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (errorMessage()) {
      <p class="error">{{ errorMessage() }}</p>
      <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
    } @else if (section(); as s) {
      <div class="head">
        <div>
          <h1 class="page-title">{{ s.subject?.name }}</h1>
          <p class="page-meta">{{ meta(s) }}</p>
        </div>
        @if (canSelfOrganize() && !memberOfSection()) {
          <button mat-flat-button type="button" (click)="openCreateGroup()">
            <mat-icon>add</mat-icon>
            Crear grupo
          </button>
        }
      </div>

      @if (isStudent() && memberOfSection()) {
        <p class="notice">Ya perteneces a un grupo en esta sección.</p>
      } @else if (isStudent() && s.group_mode === 'assigned') {
        <p class="notice">En esta sección los grupos los arma el docente.</p>
      }

      <h2>Grupos<span class="count">{{ s.groups?.length ?? 0 }}</span></h2>
      @if ((s.groups ?? []).length === 0) {
        <p class="muted">Aún no hay grupos en esta sección.</p>
      } @else {
        <div class="box">
          <table class="data">
            <thead>
              <tr>
                <th>Grupo</th>
                <th>Líder</th>
                <th>Integrantes</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (group of s.groups ?? []; track group.id) {
                <tr>
                  <td>
                    <a class="name" [routerLink]="['/app/groups', group.id]">{{ group.name }}</a>
                    @if (myGroupIds().has(group.id)) {
                      <span class="mine">mi grupo</span>
                    }
                    @if (group.description) {
                      <div class="muted small">{{ group.description }}</div>
                    }
                  </td>
                  <td>{{ group.leader?.name ?? 'Sin líder' }}</td>
                  <td>{{ group.members_count }} de {{ group.max_members }}</td>
                  <td><span class="label">{{ group.status === 'open' ? 'Abierto' : 'Cerrado' }}</span></td>
                  <td class="right">
                    @if (canApply(group)) {
                      <button mat-stroked-button type="button" (click)="openApply(group)">Postular</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (canSelfOrganize() && !memberOfSection()) {
        <app-classmates-panel [sectionId]="s.id" />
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

      h2 {
        margin: 8px 0 10px;
        font-size: 15px;
        font-weight: 600;
      }

      .notice {
        margin: 0 0 16px;
        padding: 8px 12px;
        border: 1px solid var(--border);
        border-left: 3px solid var(--uta-blue);
        border-radius: 6px;
        background: #fff;
      }

      .name {
        font-weight: 600;
        text-decoration: none;
      }

      .name:hover {
        text-decoration: underline;
      }

      .mine {
        margin-left: 6px;
        font-size: 12px;
        font-weight: 500;
        color: var(--uta-blue);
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
export class SectionDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalog = inject(CatalogService);
  private readonly groupService = inject(GroupService);
  private readonly applicationService = inject(ApplicationService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  private readonly auth = inject(AuthService);
  private readonly breadcrumbs = inject(BreadcrumbService);

  readonly section = signal<Section | null>(null);
  readonly myGroups = signal<Group[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly isStudent = computed(() => this.auth.role() === 'student');

  readonly canSelfOrganize = computed(
    () => this.isStudent() && this.section()?.group_mode !== 'assigned',
  );

  readonly myGroupIds = computed(() => new Set(this.myGroups().map((group) => group.id)));

  readonly memberOfSection = computed(() => {
    const current = this.section();

    if (!current) {
      return false;
    }

    return this.myGroups().some((group) => group.section?.id === current.id);
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    const sectionId = Number(this.route.snapshot.paramMap.get('sectionId'));

    this.catalog.getSection(sectionId).subscribe({
      next: (response) => {
        this.section.set(response.data);
        this.breadcrumbs.set([
          { label: 'Asignaturas', link: ['/app/subjects'] },
          { label: response.data.subject?.name ?? 'Sección' },
        ]);
        this.loading.set(false);
        this.loadMyGroups();
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudo cargar la sección.'));
        this.loading.set(false);
      },
    });
  }

  meta(s: Section): string {
    const parts = [s.subject?.code, `sección ${s.code}`, s.period, s.teacher?.name, s.schedule, s.room];
    return parts.filter((p) => !!p).join(', ');
  }

  canApply(group: Group): boolean {
    return (
      this.canSelfOrganize() &&
      group.status === 'open' &&
      !group.is_full &&
      !this.memberOfSection()
    );
  }

  openCreateGroup(): void {
    const current = this.section();

    if (!current) {
      return;
    }

    this.dialog
      .open<GroupFormDialogComponent, { sectionName: string }, GroupFormResult>(
        GroupFormDialogComponent,
        {
          width: '480px',
          maxWidth: '95vw',
          data: {
            sectionName: `${current.subject?.code}, Sección ${current.code}`,
          },
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.groupService
          .create({
            section_id: current.id,
            name: result.name,
            description: result.description,
            max_members: result.max_members,
          })
          .subscribe({
            next: (response) => {
              this.snackBar.open('Grupo creado correctamente.', 'Cerrar', {
                duration: 3500,
              });
              void this.router.navigate(['/app/groups', response.data.id]);
            },
            error: (error: unknown) => {
              this.snackBar.open(
                extractApiError(error, 'No se pudo crear el grupo.'),
                'Cerrar',
                { duration: 5000 },
              );
            },
          });
      });
  }

  openApply(group: Group): void {
    this.dialog
      .open<ApplyDialogComponent, { groupName: string }, ApplyDialogResult>(
        ApplyDialogComponent,
        {
          width: '480px',
          maxWidth: '95vw',
          data: { groupName: group.name },
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.applicationService.apply(group.id, result.message).subscribe({
          next: () => {
            this.snackBar.open('Postulación enviada al líder del grupo.', 'Cerrar', {
              duration: 4000,
            });
            this.load();
          },
          error: (error: unknown) => {
            this.snackBar.open(
              extractApiError(error, 'No se pudo enviar la postulación.'),
              'Cerrar',
              { duration: 5000 },
            );
          },
        });
      });
  }

  private loadMyGroups(): void {
    if (!this.isStudent()) {
      return;
    }

    this.groupService.myGroups().subscribe({
      next: (response) => this.myGroups.set(response.data),
      error: () => this.myGroups.set([]),
    });
  }
}
