import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { extractApiError } from '../../core/api-error';
import { CvService } from '../../core/cv.service';
import { Cv, CvEntry, CvEntryType } from '../../core/models';

const SECTIONS: { type: CvEntryType; title: string; titleLabel: string; orgLabel: string | null; dates: boolean; url: boolean }[] = [
  { type: 'experience', title: 'Experiencia', titleLabel: 'Cargo', orgLabel: 'Organización', dates: true, url: false },
  { type: 'course', title: 'Cursos y certificaciones', titleLabel: 'Nombre del curso', orgLabel: 'Institución', dates: true, url: true },
  { type: 'project', title: 'Proyectos personales', titleLabel: 'Nombre del proyecto', orgLabel: null, dates: false, url: true },
];

function emptyEntry(type: CvEntryType): CvEntry {
  return { type, title: '', organization: null, start_date: null, end_date: null, description: null, url: null };
}

@Component({
  selector: 'app-cv',
  imports: [
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  template: `
    <section class="page">
      <div class="title">
        <h1>Mi currículum</h1>
        <button mat-flat-button type="button" [disabled]="downloading()" (click)="download()">
          <mat-icon>download</mat-icon>
          Descargar PDF
        </button>
      </div>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      } @else if (cv(); as c) {
        <mat-card>
          <mat-card-content class="block">
            <h2>{{ c.name }}</h2>
            <p class="muted">{{ c.career }}, {{ c.email }}</p>
            <p>Avance: {{ c.progress.approved_credits }} de {{ c.progress.total_credits }} créditos ({{ c.progress.percent }} %)</p>
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-content class="block">
            <div class="row-title">
              <h2>Resumen profesional</h2>
              <button mat-stroked-button type="button" [disabled]="generating()" (click)="generate()">
                <mat-icon>auto_awesome</mat-icon>
                {{ generating() ? 'Escribiendo...' : 'Generar con IA' }}
              </button>
            </div>
            <mat-form-field appearance="outline" class="full">
              <mat-label>Resumen</mat-label>
              <textarea matInput rows="4" maxlength="1200" [(ngModel)]="summary"></textarea>
            </mat-form-field>
            <div class="actions">
              <button mat-flat-button type="button" (click)="run(cvs.saveSummary(summary.trim() || null), 'Resumen guardado.')">Guardar resumen</button>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-content class="block">
            <div class="row-title">
              <h2>Habilidades y enlaces</h2>
              <a mat-button routerLink="/app/profile">Editar en Mi perfil</a>
            </div>
            <p>{{ c.skills.length ? c.skills.join(', ') : 'Aún no eliges habilidades.' }}</p>
            @for (link of links(c); track link.label) {
              <p class="muted">{{ link.label }}: {{ link.url }}</p>
            }
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-content class="block">
            <h2>Proyectos académicos</h2>
            @for (p of c.projects; track $index) {
              <div class="item">
                <strong>{{ p.group }}</strong>
                <span class="muted">{{ p.subject }}, {{ p.period }}, {{ p.role === 'leader' ? 'líder' : 'integrante' }}</span>
                @if (p.description) {
                  <span>{{ p.description }}</span>
                }
              </div>
            } @empty {
              <p class="muted">Aparecerán aquí los grupos en los que participes.</p>
            }
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-content class="block">
            <h2>Formación</h2>
            @for (a of c.education; track a.area) {
              <p><strong>{{ a.area }}:</strong> {{ a.subjects.join(', ') }}</p>
            }
          </mat-card-content>
        </mat-card>

        @for (s of sections; track s.type) {
          <mat-card>
            <mat-card-content class="block">
              <h2>{{ s.title }}</h2>
              @for (e of c.entries[s.type]; track e.id) {
                <div class="item entry">
                  <div>
                    <strong>{{ e.title }}</strong>
                    @if (e.organization) {
                      <span class="muted">{{ e.organization }}</span>
                    }
                    @if (e.start_date) {
                      <span class="muted">{{ e.start_date }} a {{ e.end_date ?? 'la fecha' }}</span>
                    }
                    @if (e.description) {
                      <span>{{ e.description }}</span>
                    }
                    @if (e.url) {
                      <span class="muted">{{ e.url }}</span>
                    }
                  </div>
                  <button mat-icon-button type="button" aria-label="Eliminar" (click)="run(cvs.deleteEntry(e.id!), 'Eliminado.')">
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              }

              <div class="new-entry">
                <mat-form-field appearance="outline">
                  <mat-label>{{ s.titleLabel }}</mat-label>
                  <input matInput maxlength="150" [(ngModel)]="drafts[s.type].title" />
                </mat-form-field>
                @if (s.orgLabel) {
                  <mat-form-field appearance="outline">
                    <mat-label>{{ s.orgLabel }}</mat-label>
                    <input matInput maxlength="150" [(ngModel)]="drafts[s.type].organization" />
                  </mat-form-field>
                }
                @if (s.dates) {
                  <mat-form-field appearance="outline">
                    <mat-label>Desde</mat-label>
                    <input matInput type="date" [(ngModel)]="drafts[s.type].start_date" />
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>Hasta</mat-label>
                    <input matInput type="date" [(ngModel)]="drafts[s.type].end_date" />
                  </mat-form-field>
                }
                @if (s.url) {
                  <mat-form-field appearance="outline">
                    <mat-label>Enlace</mat-label>
                    <input matInput type="url" [(ngModel)]="drafts[s.type].url" />
                  </mat-form-field>
                }
                <mat-form-field appearance="outline" class="wide">
                  <mat-label>Descripción</mat-label>
                  <textarea matInput rows="2" maxlength="1000" [(ngModel)]="drafts[s.type].description"></textarea>
                </mat-form-field>
              </div>
              <div class="actions">
                <button mat-stroked-button type="button" [disabled]="!drafts[s.type].title.trim()" (click)="add(s.type)">Agregar</button>
              </div>
            </mat-card-content>
          </mat-card>
        }
      }
    </section>
  `,
  styles: [
    `
      .page {
        display: grid;
        gap: 1rem;
      }

      .title,
      .row-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }

      h1 {
        margin: 0;
        font-size: 20px;
        font-weight: 600;
      }

      h2 {
        margin: 0 0 0.5rem;
        font-size: 1.1rem;
      }

      .block p {
        margin: 0.2rem 0;
      }

      .muted {
        color: var(--mat-sys-on-surface-variant);
      }

      .full {
        width: 100%;
      }

      .item {
        display: grid;
        gap: 0.1rem;
        padding: 0.5rem 0;
        border-bottom: 1px solid var(--mat-sys-outline-variant);
      }

      .entry {
        grid-template-columns: 1fr auto;
        align-items: start;
      }

      .entry > div {
        display: grid;
        gap: 0.1rem;
      }

      .new-entry {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 0 1rem;
        margin-top: 1rem;
      }

      .wide {
        grid-column: 1 / -1;
      }

      .actions {
        display: flex;
        justify-content: flex-end;
      }
    `,
  ],
})
export class CvComponent implements OnInit {
  readonly cvs = inject(CvService);
  private readonly snackBar = inject(MatSnackBar);

  readonly sections = SECTIONS;
  readonly cv = signal<Cv | null>(null);
  readonly loading = signal(true);
  readonly generating = signal(false);
  readonly downloading = signal(false);

  summary = '';
  drafts: Record<CvEntryType, CvEntry> = {
    experience: emptyEntry('experience'),
    course: emptyEntry('course'),
    project: emptyEntry('project'),
  };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.cvs.get().subscribe({
      next: (response) => {
        this.cv.set(response.data);
        this.summary = response.data.summary ?? '';
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notify(extractApiError(error, 'No se pudo cargar tu currículum.'));
      },
    });
  }

  links(c: Cv): { label: string; url: string }[] {
    const all = [
      { label: 'GitHub', url: c.links.github_url },
      { label: 'LinkedIn', url: c.links.linkedin_url },
      { label: 'Portafolio', url: c.links.portfolio_url },
    ];
    return all.filter((l): l is { label: string; url: string } => !!l.url);
  }

  generate(): void {
    this.generating.set(true);
    this.cvs.generateSummary().subscribe({
      next: (response) => {
        this.summary = response.data.summary;
        this.generating.set(false);
        this.notify('Resumen generado y guardado. Puedes editarlo.');
      },
      error: (error: unknown) => {
        this.generating.set(false);
        this.notify(extractApiError(error, 'La IA no está disponible, intenta en un minuto.'));
      },
    });
  }

  add(type: CvEntryType): void {
    const draft = this.drafts[type];
    const clean = (v: string | null) => (v && v.trim() !== '' ? v.trim() : null);
    const entry: CvEntry = {
      type,
      title: draft.title.trim(),
      organization: clean(draft.organization),
      start_date: clean(draft.start_date),
      end_date: clean(draft.end_date),
      description: clean(draft.description),
      url: clean(draft.url),
    };
    this.run(this.cvs.addEntry(entry), 'Agregado.', () => (this.drafts[type] = emptyEntry(type)));
  }

  download(): void {
    this.downloading.set(true);
    this.cvs.pdf().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'curriculum.pdf';
        link.click();
        URL.revokeObjectURL(url);
        this.downloading.set(false);
      },
      error: () => {
        this.downloading.set(false);
        this.notify('No se pudo generar el PDF.');
      },
    });
  }

  run(request: Observable<unknown>, message: string, after?: () => void): void {
    request.subscribe({
      next: () => {
        after?.();
        this.notify(message);
        this.load();
      },
      error: (error: unknown) => this.notify(extractApiError(error, 'No se pudo guardar.')),
    });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 4000 });
  }
}
