import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { extractApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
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
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    RouterLink,
    ClassmatesPanelComponent,
  ],
  template: `
    <section class="page">
      @if (loading()) {
        <div class="state">
          <mat-progress-spinner mode="indeterminate" diameter="46" />
          <p>Cargando sección...</p>
        </div>
      } @else if (errorMessage()) {
        <mat-card class="state-card error">
          <mat-icon>error_outline</mat-icon>
          <p>{{ errorMessage() }}</p>
          <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
        </mat-card>
      } @else if (section(); as currentSection) {
        <a mat-button routerLink="/app/subjects" class="back-link">
          <mat-icon>arrow_back</mat-icon>
          Volver a asignaturas
        </a>

        <mat-card class="header-card">
          <mat-card-content>
            <div class="header-main">
              <div>
                <p class="eyebrow">{{ currentSection.subject?.code }}</p>
                <h1>{{ currentSection.subject?.name }}</h1>
                <div class="header-chips">
                  <mat-chip-set>
                    <mat-chip>Sección {{ currentSection.code }}</mat-chip>
                    <mat-chip>{{ currentSection.period }}</mat-chip>
                  </mat-chip-set>
                </div>
              </div>

              @if (canSelfOrganize() && !memberOfSection()) {
                <button mat-flat-button type="button" (click)="openCreateGroup()">
                  <mat-icon>add</mat-icon>
                  Crear grupo
                </button>
              }
            </div>

            <div class="header-meta">
              <span>
                <mat-icon>person</mat-icon>
                {{ currentSection.teacher?.name ?? 'Docente por asignar' }}
              </span>
              @if (currentSection.schedule) {
                <span>
                  <mat-icon>schedule</mat-icon>
                  {{ currentSection.schedule }}
                </span>
              }
              @if (currentSection.room) {
                <span>
                  <mat-icon>meeting_room</mat-icon>
                  {{ currentSection.room }}
                </span>
              }
              <span>
                <mat-icon>groups</mat-icon>
                {{ currentSection.groups?.length ?? 0 }} grupo(s)
              </span>
            </div>

            @if (isStudent() && memberOfSection()) {
              <p class="info-banner">
                <mat-icon>check_circle</mat-icon>
                Ya perteneces a un grupo en esta sección.
              </p>
            } @else if (isStudent() && currentSection.group_mode === 'assigned') {
              <p class="info-banner">
                <mat-icon>info</mat-icon>
                En esta sección los grupos los arma el docente.
              </p>
            }
          </mat-card-content>
        </mat-card>

        <div class="section-heading">
          <h2>Equipos de trabajo</h2>
          <p>Revisa los equipos existentes, su líder y los cupos disponibles.</p>
        </div>

        @if ((currentSection.groups ?? []).length === 0) {
          <mat-card class="state-card">
            <mat-icon>group_off</mat-icon>
            <p>Aún no hay grupos creados en esta sección.</p>
            @if (canSelfOrganize() && !memberOfSection()) {
              <button mat-flat-button type="button" (click)="openCreateGroup()">
                Sé el primero en crear uno
              </button>
            }
          </mat-card>
        } @else {
          <div class="group-grid">
            @for (group of currentSection.groups ?? []; track group.id) {
              <mat-card class="group-card">
                <mat-card-header>
                  <div mat-card-avatar class="group-avatar">
                    <mat-icon>groups</mat-icon>
                  </div>
                  <mat-card-title>{{ group.name }}</mat-card-title>
                  <mat-card-subtitle>
                    Líder: {{ group.leader?.name ?? 'Sin asignar' }}
                  </mat-card-subtitle>
                </mat-card-header>

                <mat-card-content>
                  <div class="group-status">
                    <mat-chip-set>
                      <mat-chip [class.closed]="group.status === 'closed'">
                        {{ group.status === 'open' ? 'Abierto' : 'Cerrado' }}
                      </mat-chip>
                      @if (myGroupIds().has(group.id)) {
                        <mat-chip class="mine">Mi grupo</mat-chip>
                      }
                    </mat-chip-set>
                  </div>

                  @if (group.description) {
                    <p class="description">{{ group.description }}</p>
                  }

                  <div class="capacity">
                    <span>{{ group.members_count }} de {{ group.max_members }} integrantes</span>
                    <span class="slots">
                      {{ group.available_slots }} cupo(s) disponible(s)
                    </span>
                  </div>
                  <mat-progress-bar
                    mode="determinate"
                    [value]="(group.members_count / group.max_members) * 100"
                  />
                </mat-card-content>

                <mat-card-actions align="end">
                  <a mat-button [routerLink]="['/app/groups', group.id]">Ver detalle</a>
                  @if (canApply(group)) {
                    <button mat-flat-button type="button" (click)="openApply(group)">
                      Postular
                    </button>
                  }
                </mat-card-actions>
              </mat-card>
            }
          </div>
        }

        @if (canSelfOrganize() && !memberOfSection()) {
          <app-classmates-panel [sectionId]="currentSection.id" />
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
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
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
        font-size: 1.5rem;
      }

      .header-chips mat-chip {
        font-size: 0.75rem;
      }

      .header-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        margin-top: 1rem;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.88rem;
      }

      .header-meta span {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
      }

      .header-meta mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }

      .info-banner {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin: 1rem 0 0;
        padding: 0.6rem 0.85rem;
        border-radius: 10px;
        background: var(--mat-sys-secondary-container);
        color: var(--mat-sys-on-secondary-container);
        font-size: 0.875rem;
      }

      .section-heading h2 {
        margin: 0 0 0.15rem;
        font-size: 1.2rem;
      }

      .section-heading p {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.88rem;
      }

      .group-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
        gap: 1rem;
      }

      .group-avatar {
        display: grid;
        place-items: center;
        border-radius: 12px;
        background: var(--mat-sys-tertiary-container);
        color: var(--mat-sys-on-tertiary-container);
      }

      .group-status mat-chip {
        font-size: 0.72rem;
        min-height: 24px;
      }

      .group-status mat-chip.closed {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }

      .group-status mat-chip.mine {
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
      }

      .description {
        margin: 0.75rem 0;
        color: var(--mat-sys-on-surface-variant);
        line-height: 1.45;
        font-size: 0.9rem;
      }

      .capacity {
        display: flex;
        justify-content: space-between;
        gap: 0.5rem;
        font-size: 0.82rem;
        margin-bottom: 0.35rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .slots {
        font-weight: 600;
        color: var(--mat-sys-primary);
      }

      @media (max-width: 600px) {
        .header-main {
          flex-direction: column;
        }

        .group-grid {
          grid-template-columns: 1fr;
        }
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
        this.loading.set(false);
        this.loadMyGroups();
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudo cargar la sección.'));
        this.loading.set(false);
      },
    });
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
            sectionName: `${current.subject?.code} · Sección ${current.code}`,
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
