import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { extractApiError } from '../../core/api-error';
import { Curriculum } from '../../core/models';
import { ProfileService } from '../../core/profile.service';

@Component({
  selector: 'app-curriculum',
  imports: [MatProgressBarModule, MatButtonModule, MatTooltipModule],
  template: `
    <section class="page">
      <h1>Mi malla</h1>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      } @else if (errorMessage()) {
        <p class="error">{{ errorMessage() }}</p>
        <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
      } @else if (curriculum(); as c) {
        <div class="progress">
          <strong>{{ c.approved_credits }} de {{ c.total_credits }} créditos ({{ c.percent }} %)</strong>
          <mat-progress-bar mode="determinate" [value]="c.percent" />
        </div>

        <div class="grid">
          @for (semester of c.semesters; track semester.number) {
            <div class="column">
              <h2>Semestre {{ semester.number }}</h2>
              @for (subject of semester.subjects; track subject.id) {
                <div
                  class="subject"
                  [class.approved]="subject.approved"
                  [matTooltip]="subject.approved ? 'Aprobado' : 'Pendiente'"
                >
                  <span class="code">{{ subject.code }}</span>
                  <span class="name">{{ subject.name }}</span>
                  <span class="credits">{{ subject.credits }} créditos</span>
                </div>
              }
            </div>
          }
        </div>
      }
    </section>
  `,
  styles: [
    `
      h1 {
        margin: 0 0 1rem;
        font-size: 20px;
        font-weight: 600;
      }

      .progress {
        display: grid;
        gap: 0.5rem;
        max-width: 520px;
        margin-bottom: 1.5rem;
      }

      .grid {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 150px;
        gap: 0.5rem;
        overflow-x: auto;
        padding-bottom: 1rem;
      }

      .column h2 {
        margin: 0 0 0.5rem;
        font-size: 0.8rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--mat-sys-on-surface-variant);
      }

      .subject {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        min-height: 78px;
        margin-bottom: 0.5rem;
        padding: 0.5rem 0.6rem;
        border: 1px solid var(--mat-sys-outline-variant);
        border-radius: 8px;
        background: var(--mat-sys-surface);
        font-size: 0.8rem;
      }

      .subject.approved {
        background: var(--mat-sys-primary-container);
        border-color: var(--mat-sys-primary);
        color: var(--mat-sys-on-primary-container);
      }

      .code {
        font-weight: 700;
      }

      .name {
        line-height: 1.25;
      }

      .credits {
        margin-top: auto;
        font-size: 0.72rem;
        opacity: 0.8;
      }

      .error {
        color: var(--mat-sys-error);
      }
    `,
  ],
})
export class CurriculumComponent implements OnInit {
  private readonly profiles = inject(ProfileService);

  readonly curriculum = signal<Curriculum | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.profiles.curriculum().subscribe({
      next: (c) => {
        this.curriculum.set(c);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudo cargar tu malla.'));
        this.loading.set(false);
      },
    });
  }
}
