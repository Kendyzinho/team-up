import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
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
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTabsModule,
    RosterTabComponent,
    ProposalTabComponent,
    CoevaluationTabComponent,
  ],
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
        <button mat-stroked-button type="button" (click)="exportCsv()">
          <mat-icon>download</mat-icon>
          Exportar nómina
        </button>
      </div>

      <mat-tab-group animationDuration="0ms" mat-stretch-tabs="false">
        <mat-tab>
          <ng-template mat-tab-label>Grupos<span class="count">{{ s.groups?.length ?? 0 }}</span></ng-template>
          @if ((s.groups ?? []).length === 0) {
            <p class="muted">Esta sección aún no tiene grupos.</p>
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
                        <strong>{{ group.name }}</strong>
                        @if (group.description) {
                          <div class="muted small">{{ group.description }}</div>
                        }
                      </td>
                      <td>{{ group.leader?.name ?? 'Sin líder' }}</td>
                      <td>
                        {{ group.members_count }} de {{ group.max_members }}
                        <div class="muted small">{{ memberNames(group) }}</div>
                      </td>
                      <td><span class="label">{{ group.status === 'open' ? 'Abierto' : 'Cerrado' }}</span></td>
                      <td class="right"><a mat-stroked-button [routerLink]="['/app/groups', group.id]">Ver</a></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </mat-tab>
        <mat-tab label="Inscritos">
          <ng-template matTabContent>
            <app-roster-tab [section]="s" (changed)="refresh()" />
          </ng-template>
        </mat-tab>
        <mat-tab label="Armar con IA">
          <ng-template matTabContent>
            <app-proposal-tab [section]="s" (changed)="refresh()" />
          </ng-template>
        </mat-tab>
        <mat-tab label="Coevaluación">
          <ng-template matTabContent>
            <app-coevaluation-tab [section]="s" />
          </ng-template>
        </mat-tab>
      </mat-tab-group>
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

      .right {
        text-align: right;
      }

      .error {
        color: var(--low);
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

  meta(s: Section): string {
    const parts = [s.subject?.code, `sección ${s.code}`, s.period, s.schedule, s.room];
    return parts.filter((p) => !!p).join(', ');
  }

  memberNames(group: NonNullable<Section['groups']>[number]): string {
    return (group.members ?? []).map((m) => m.user?.name).filter((n) => !!n).join(', ');
  }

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
