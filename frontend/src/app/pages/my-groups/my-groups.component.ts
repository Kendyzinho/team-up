import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { extractApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { GroupService } from '../../core/group.service';
import { Group } from '../../core/models';

@Component({
  selector: 'app-my-groups',
  imports: [
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <section class="page">
      <header class="page-header">
        <h1>Mis grupos</h1>
        <p>Equipos de trabajo a los que perteneces actualmente.</p>
      </header>

      @if (loading()) {
        <div class="state">
          <mat-progress-spinner mode="indeterminate" diameter="46" />
          <p>Cargando tus grupos...</p>
        </div>
      } @else if (errorMessage()) {
        <mat-card class="state-card error">
          <mat-icon>error_outline</mat-icon>
          <p>{{ errorMessage() }}</p>
          <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
        </mat-card>
      } @else if (groups().length === 0) {
        <mat-card class="state-card">
          <mat-icon>group_add</mat-icon>
          <p>Todavía no perteneces a ningún grupo.</p>
          <a mat-flat-button routerLink="/app/subjects">Explorar asignaturas</a>
        </mat-card>
      } @else {
        <div class="grid">
          @for (group of groups(); track group.id) {
            <mat-card class="group-card">
              <mat-card-header>
                <div mat-card-avatar class="avatar">
                  <mat-icon>groups</mat-icon>
                </div>
                <mat-card-title>{{ group.name }}</mat-card-title>
                <mat-card-subtitle>
                  {{ group.section?.subject?.code }} · Sección {{ group.section?.code }} ·
                  {{ group.section?.period }}
                </mat-card-subtitle>
              </mat-card-header>

              <mat-card-content>
                <div class="chips">
                  <mat-chip-set>
                    <mat-chip [class.leader]="isLeader(group)">
                      {{ isLeader(group) ? 'Líder' : 'Integrante' }}
                    </mat-chip>
                    <mat-chip>
                      {{ group.members_count }} / {{ group.max_members }} integrantes
                    </mat-chip>
                  </mat-chip-set>
                </div>

                <p class="subject">{{ group.section?.subject?.name }}</p>

                @if (group.description) {
                  <p class="description">{{ group.description }}</p>
                }

                <div class="capacity">
                  <span>Cupos disponibles: {{ group.available_slots }}</span>
                  <span>{{ group.status === 'open' ? 'Abierto' : 'Cerrado' }}</span>
                </div>
                <mat-progress-bar
                  mode="determinate"
                  [value]="(group.members_count / group.max_members) * 100"
                />
              </mat-card-content>

              <mat-card-actions align="end">
                <a mat-flat-button [routerLink]="['/app/groups', group.id]">Ver grupo</a>
              </mat-card-actions>
            </mat-card>
          }
        </div>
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

      .page-header h1 {
        margin: 0 0 0.25rem;
        font-size: 1.6rem;
      }

      .page-header p {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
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

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 1rem;
      }

      .avatar {
        display: grid;
        place-items: center;
        border-radius: 12px;
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
      }

      .chips {
        margin-bottom: 0.5rem;
      }

      .chips mat-chip {
        font-size: 0.72rem;
        min-height: 24px;
      }

      .chips mat-chip.leader {
        background: var(--mat-sys-tertiary-container);
        color: var(--mat-sys-on-tertiary-container);
      }

      .subject {
        margin: 0 0 0.25rem;
        font-weight: 600;
      }

      .description {
        margin: 0 0 0.75rem;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.88rem;
        line-height: 1.45;
      }

      .capacity {
        display: flex;
        justify-content: space-between;
        font-size: 0.8rem;
        color: var(--mat-sys-on-surface-variant);
        margin: 0.5rem 0 0.35rem;
      }
    `,
  ],
})
export class MyGroupsComponent implements OnInit {
  private readonly groupService = inject(GroupService);
  private readonly auth = inject(AuthService);

  readonly groups = signal<Group[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.groupService.myGroups().subscribe({
      next: (response) => {
        this.groups.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudieron cargar tus grupos.'));
        this.loading.set(false);
      },
    });
  }

  isLeader(group: Group): boolean {
    return group.leader?.id === this.auth.user()?.id;
  }
}
