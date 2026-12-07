import { KeyValuePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { extractApiError } from '../../core/api-error';
import {
  Day,
  DAY_LABELS,
  GOAL_LABELS,
  ROLE_LABELS,
  Skill,
  Slot,
  SLOT_LABELS,
  StudentProfile,
} from '../../core/models';
import { ProfileService } from '../../core/profile.service';

const EMPTY: StudentProfile = {
  skills: [],
  preferred_role: null,
  availability: {},
  goal: null,
  bio: null,
  github_url: null,
  linkedin_url: null,
  portfolio_url: null,
};

@Component({
  selector: 'app-profile',
  imports: [
    FormsModule,
    KeyValuePipe,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
  ],
  template: `
    <section class="page">
      <h1>Mi perfil</h1>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      } @else {
        <mat-card>
          <mat-card-content class="form">
            <div class="field">
              <h2>Habilidades <small>(hasta 6)</small></h2>
              <mat-chip-listbox multiple [(ngModel)]="profile.skills" aria-label="Habilidades">
                @for (skill of skills(); track skill.id) {
                  <mat-chip-option
                    [value]="skill.id"
                    [disabled]="profile.skills.length >= 6 && !profile.skills.includes(skill.id)"
                  >
                    {{ skill.name }}
                  </mat-chip-option>
                }
              </mat-chip-listbox>
            </div>

            <div class="row">
              <mat-form-field appearance="outline">
                <mat-label>Rol que prefieres en un grupo</mat-label>
                <mat-select [(ngModel)]="profile.preferred_role">
                  <mat-option [value]="null">Sin preferencia</mat-option>
                  @for (role of roles | keyvalue; track role.key) {
                    <mat-option [value]="role.key">{{ role.value }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Tu meta en los ramos</mat-label>
                <mat-select [(ngModel)]="profile.goal">
                  <mat-option [value]="null">Sin indicar</mat-option>
                  @for (goal of goals | keyvalue; track goal.key) {
                    <mat-option [value]="goal.key">{{ goal.value }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            </div>

            <div class="field">
              <h2>Disponibilidad para reunirte</h2>
              <table class="availability">
                <thead>
                  <tr>
                    <th></th>
                    @for (slot of slots; track slot) {
                      <th>{{ slotLabels[slot] }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (day of days; track day) {
                    <tr>
                      <th scope="row">{{ dayLabels[day] }}</th>
                      @for (slot of slots; track slot) {
                        <td>
                          <mat-checkbox
                            [checked]="isAvailable(day, slot)"
                            (change)="toggle(day, slot)"
                            [aria-label]="dayLabels[day] + ' ' + slotLabels[slot]"
                          />
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <mat-form-field appearance="outline" class="full">
              <mat-label>Cuéntale algo a tu futuro grupo</mat-label>
              <textarea matInput rows="3" maxlength="500" [(ngModel)]="profile.bio"></textarea>
              <mat-hint align="end">{{ (profile.bio ?? '').length }}/500</mat-hint>
            </mat-form-field>

            <div class="row three">
              <mat-form-field appearance="outline">
                <mat-label>GitHub</mat-label>
                <input matInput type="url" placeholder="https://github.com/..." [(ngModel)]="profile.github_url" />
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>LinkedIn</mat-label>
                <input matInput type="url" placeholder="https://linkedin.com/in/..." [(ngModel)]="profile.linkedin_url" />
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Portafolio</mat-label>
                <input matInput type="url" placeholder="https://..." [(ngModel)]="profile.portfolio_url" />
              </mat-form-field>
            </div>

            @if (errorMessage()) {
              <p class="error">{{ errorMessage() }}</p>
            }

            <div class="actions">
              <button mat-flat-button type="button" [disabled]="saving()" (click)="save()">
                {{ saving() ? 'Guardando...' : 'Guardar perfil' }}
              </button>
            </div>
          </mat-card-content>
        </mat-card>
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

      .form {
        display: grid;
        gap: 1.25rem;
        padding-top: 0.5rem;
      }

      h2 {
        margin: 0 0 0.5rem;
        font-size: 1rem;
        font-weight: 600;
      }

      h2 small {
        font-weight: 400;
        color: var(--mat-sys-on-surface-variant);
      }

      .row {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
      }

      .row.three {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }

      .availability {
        border-collapse: collapse;
      }

      .availability th,
      .availability td {
        padding: 0.1rem 0.75rem;
        text-align: center;
        font-weight: 500;
      }

      .availability tbody th {
        text-align: left;
      }

      .full {
        width: 100%;
      }

      .actions {
        display: flex;
        justify-content: flex-end;
      }

      .error {
        margin: 0;
        color: var(--mat-sys-error);
      }

      @media (max-width: 800px) {
        .row,
        .row.three {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class ProfileComponent implements OnInit {
  private readonly profiles = inject(ProfileService);
  private readonly snackBar = inject(MatSnackBar);

  readonly roles = ROLE_LABELS;
  readonly goals = GOAL_LABELS;
  readonly dayLabels = DAY_LABELS;
  readonly slotLabels = SLOT_LABELS;
  readonly days = Object.keys(DAY_LABELS) as Day[];
  readonly slots = Object.keys(SLOT_LABELS) as Slot[];

  readonly skills = signal<Skill[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);

  profile: StudentProfile = { ...EMPTY };

  ngOnInit(): void {
    this.profiles.skills().subscribe((response) => this.skills.set(response.data));
    this.profiles.profile().subscribe({
      next: (response) => {
        this.profile = { ...EMPTY, ...response.data, availability: { ...response.data.availability } };
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudo cargar tu perfil.'));
        this.loading.set(false);
      },
    });
  }

  isAvailable(day: Day, slot: Slot): boolean {
    return this.profile.availability[day]?.includes(slot) ?? false;
  }

  toggle(day: Day, slot: Slot): void {
    const current = new Set(this.profile.availability[day] ?? []);
    if (current.has(slot)) {
      current.delete(slot);
    } else {
      current.add(slot);
    }
    const next = { ...this.profile.availability };
    if (current.size === 0) {
      delete next[day];
    } else {
      next[day] = this.slots.filter((s) => current.has(s));
    }
    this.profile.availability = next;
  }

  save(): void {
    this.saving.set(true);
    this.errorMessage.set(null);
    const clean = (value: string | null) => (value && value.trim() !== '' ? value.trim() : null);
    this.profiles
      .saveProfile({
        ...this.profile,
        bio: clean(this.profile.bio),
        github_url: clean(this.profile.github_url),
        linkedin_url: clean(this.profile.linkedin_url),
        portfolio_url: clean(this.profile.portfolio_url),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.snackBar.open('Perfil guardado.', 'Cerrar', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.errorMessage.set(extractApiError(error, 'No se pudo guardar tu perfil.'));
        },
      });
  }
}
