import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { extractApiError } from '../../../core/api-error';
import { Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';
import { CoevaluationTabComponent } from './coevaluation-tab.component';
import { ProposalTabComponent } from './proposal-tab.component';
import { RosterTabComponent } from './roster-tab.component';

@Component({
  selector: 'app-teacher-section-detail',
  imports: [
    DatePipe,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatDividerModule,
    MatExpansionModule,
    MatProgressSpinnerModule,
    MatTabsModule,
    RosterTabComponent,
    ProposalTabComponent,
    CoevaluationTabComponent,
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
        <a mat-button routerLink="/app/teacher/sections" class="back-link">
          <mat-icon>arrow_back</mat-icon>
          Volver a mis secciones
        </a>

        <mat-card class="header-card">
          <mat-card-content>
            <div class="header-main">
              <div>
                <p class="eyebrow">{{ currentSection.subject?.code }}</p>
                <h1>{{ currentSection.subject?.name }}</h1>
                <mat-chip-set>
                  <mat-chip>Sección {{ currentSection.code }}</mat-chip>
                  <mat-chip>{{ currentSection.period }}</mat-chip>
                  <mat-chip>{{ currentSection.groups?.length ?? 0 }} grupo(s)</mat-chip>
                  <mat-chip>{{ totalMembers() }} en grupos</mat-chip>
                </mat-chip-set>
              </div>

              <button mat-flat-button type="button" (click)="exportCsv()">
                <mat-icon>download</mat-icon>
                Exportar nómina CSV
              </button>
            </div>

            <div class="meta">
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
            </div>
          </mat-card-content>
        </mat-card>

        <mat-tab-group animationDuration="0ms">
          <mat-tab label="Grupos">
        @if ((currentSection.groups ?? []).length === 0) {
          <mat-card class="state-card">
            <mat-icon>group_off</mat-icon>
            <p>Esta sección aún no tiene grupos.</p>
          </mat-card>
        } @else {
          <mat-accordion multi>
            @for (group of currentSection.groups ?? []; track group.id) {
              <mat-expansion-panel>
                <mat-expansion-panel-header>
                  <mat-panel-title>
                    <mat-icon class="panel-icon">groups</mat-icon>
                    {{ group.name }}
                  </mat-panel-title>
                  <mat-panel-description>
                    {{ group.members_count }}/{{ group.max_members }} integrantes,
                    {{ group.status === 'open' ? 'Abierto' : 'Cerrado' }}
                  </mat-panel-description>
                </mat-expansion-panel-header>

                <div class="group-header">
                  <p>
                    <strong>Líder:</strong> {{ group.leader?.name ?? 'Sin asignar' }}
                  </p>
                  <a mat-button [routerLink]="['/app/groups', group.id]">Ver detalle</a>
                </div>

                @if (group.description) {
                  <p class="description">{{ group.description }}</p>
                }

                <div class="member-list">
                  @for (member of group.members ?? []; track member.id) {
                    <div class="member-row">
                      <div class="member-info">
                        <p class="member-name">
                          {{ member.user?.name }}
                          @if (member.role === 'leader') {
                            <mat-chip class="leader-chip">Líder</mat-chip>
                          }
                        </p>
                        <p class="member-email">{{ member.user?.email }}</p>
                      </div>
                      <span class="member-date">
                        {{ member.joined_at | date: 'dd/MM/yyyy' }}
                      </span>
                    </div>
                    <mat-divider />
                  } @empty {
                    <p class="empty">Sin integrantes registrados.</p>
                  }
                </div>
              </mat-expansion-panel>
            }
          </mat-accordion>
        }
          </mat-tab>
          <mat-tab label="Inscritos">
            <ng-template matTabContent>
              <app-roster-tab [section]="currentSection" (changed)="refresh()" />
            </ng-template>
          </mat-tab>
          <mat-tab label="Armar con IA">
            <ng-template matTabContent>
              <app-proposal-tab [section]="currentSection" (changed)="refresh()" />
            </ng-template>
          </mat-tab>
          <mat-tab label="Coevaluación">
            <ng-template matTabContent>
              <app-coevaluation-tab [section]="currentSection" />
            </ng-template>
          </mat-tab>
        </mat-tab-group>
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
        flex-wrap: wrap;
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

      .header-card mat-chip {
        font-size: 0.75rem;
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

      .panel-icon {
        margin-right: 0.5rem;
        color: var(--mat-sys-primary);
      }

      .group-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }

      .group-header p {
        margin: 0;
      }

      .description {
        margin: 0.5rem 0 1rem;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.9rem;
      }

      .member-list {
        display: flex;
        flex-direction: column;
      }

      .member-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.65rem 0;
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
        margin: 0.1rem 0 0;
        font-size: 0.8rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .member-date {
        font-size: 0.78rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .empty {
        color: var(--mat-sys-on-surface-variant);
        margin: 0.5rem 0;
      }
    `,
  ],
})
export class TeacherSectionDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);

  readonly section = signal<Section | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly totalMembers = computed(() =>
    (this.section()?.groups ?? []).reduce(
      (total, group) => total + group.members_count,
      0,
    ),
  );

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    const sectionId = Number(this.route.snapshot.paramMap.get('sectionId'));

    this.teacher.getSection(sectionId).subscribe({
      next: (response) => {
        this.section.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudo cargar la sección.'));
        this.loading.set(false);
      },
    });
  }

  /** Recarga la sección sin el indicador de carga, para no reiniciar las pestañas. */
  refresh(): void {
    const current = this.section();
    if (!current) {
      return;
    }
    this.teacher.getSection(current.id).subscribe({
      next: (response) => this.section.set(response.data),
    });
  }

  exportCsv(): void {
    const current = this.section();

    if (!current) {
      return;
    }

    this.teacher.exportCsv(current.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `nomina-${current.subject?.code ?? 'seccion'}-${current.code}.csv`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: (error: unknown) => {
        this.snackBar.open(
          extractApiError(error, 'No se pudo exportar la nómina.'),
          'Cerrar',
          { duration: 5000 },
        );
      },
    });
  }
}
