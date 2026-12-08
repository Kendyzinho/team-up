import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute } from '@angular/router';
import { extractApiError } from '../../../core/api-error';
import { BreadcrumbService } from '../../../core/breadcrumb.service';
import { Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';
import { CoevaluationTabComponent } from './coevaluation-tab.component';
import { GroupMode, ModeDialogComponent } from './mode-dialog.component';
import { RosterTabComponent } from './roster-tab.component';

/**
 * Sección del docente: dos vistas. "Alumnos" reúne la lista de inscritos, sus grupos
 * y el armado con IA; "Coevaluación" es el otro momento del semestre.
 */
@Component({
  selector: 'app-teacher-section-detail',
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatProgressBarModule,
    RosterTabComponent,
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

      <div class="setting">
        <span class="muted">Formación de grupos:</span>
        <strong>{{ s.group_mode === 'assigned' ? 'Asignada por el docente' : 'Libre' }}</strong>
        @if (s.is_active) {
          <button mat-button type="button" (click)="changeMode(s)">Cambiar</button>
        }
      </div>

      <mat-button-toggle-group
        class="views"
        hideSingleSelectionIndicator
        [value]="view()"
        (change)="view.set($event.value)"
        aria-label="Vista"
      >
        <mat-button-toggle value="students">Alumnos<span class="count">{{ s.students_count ?? '' }}</span></mat-button-toggle>
        <mat-button-toggle value="coevaluation">Coevaluación</mat-button-toggle>
      </mat-button-toggle-group>

      @if (view() === 'students') {
        <app-roster-tab [section]="s" (changed)="refresh()" />
      } @else {
        <app-coevaluation-tab [section]="s" />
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

      .setting {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: -8px 0 14px;
        font-size: 13px;
      }

      .setting strong {
        font-weight: 600;
      }

      .views {
        margin-bottom: 16px;
        --mat-button-toggle-height: 34px;
      }

      .views .count {
        margin-left: 8px;
        font-size: 12px;
        opacity: 0.8;
      }

      .views .count:empty {
        display: none;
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
  private readonly dialog = inject(MatDialog);
  private readonly breadcrumbs = inject(BreadcrumbService);

  readonly section = signal<Section | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly view = signal<'students' | 'coevaluation'>('students');

  meta(s: Section): string {
    const parts = [s.subject?.code, `sección ${s.code}`, s.period, s.schedule, s.room];
    return parts.filter((p) => !!p).join(', ');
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
        this.breadcrumbs.set([
          { label: 'Mis secciones', link: ['/app/teacher/sections'] },
          { label: response.data.subject?.name ?? 'Sección' },
        ]);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudo cargar la sección.'));
        this.loading.set(false);
      },
    });
  }

  /** Recarga la sección sin el indicador de carga, para no reiniciar la vista. */
  refresh(): void {
    const current = this.section();
    if (!current) {
      return;
    }
    this.teacher.getSection(current.id).subscribe({
      next: (response) => this.section.set(response.data),
    });
  }

  changeMode(s: Section): void {
    this.dialog
      .open(ModeDialogComponent, { data: s.group_mode ?? 'free' })
      .afterClosed()
      .subscribe((mode: GroupMode | undefined) => {
        if (!mode) {
          return;
        }
        this.teacher.setMode(s.id, mode).subscribe({
          next: () => {
            this.notify(mode === 'free' ? 'Formación libre activada.' : 'Formación asignada por el docente activada.');
            this.refresh();
          },
          error: (error: unknown) => this.notify(extractApiError(error, 'No se pudo cambiar la formación.')),
        });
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
      error: (error: unknown) => this.notify(extractApiError(error, 'No se pudo exportar la nómina.')),
    });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
