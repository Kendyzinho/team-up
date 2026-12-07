import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { extractApiError } from '../../../core/api-error';
import { engagementText, Proposal, ProposalMember, ROLE_LABELS, Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/confirm-dialog.component';

@Component({
  selector: 'app-proposal-tab',
  imports: [
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    MatSelectModule,
  ],
  template: `
    @if (section().group_mode !== 'assigned') {
      <p class="note">
        Para armar grupos con IA, cambia la sección a "Asignada por el docente" en la pestaña Inscritos.
      </p>
    } @else {
      <div class="toolbar">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Integrantes por grupo</mat-label>
          <mat-select [(ngModel)]="size">
            @for (n of sizes; track n) {
              <mat-option [value]="n">{{ n }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <button mat-flat-button type="button" [disabled]="working()" (click)="propose()">
          <mat-icon>auto_awesome</mat-icon>
          {{ proposal() ? 'Pedir otra propuesta' : 'Armar grupos con IA' }}
        </button>
      </div>

      @if (working()) {
        <p class="note">Armando los grupos, puede tardar unos segundos...</p>
        <mat-progress-bar mode="indeterminate" />
      }

      @if (proposal(); as p) {
        <p class="source">
          @if (p.source === 'ai') {
            Propuesta de la IA. Revisa, mueve alumnos si hace falta y confirma.
          } @else {
            La IA no respondió a tiempo o no cumplió las reglas: esta es una propuesta automática equilibrada por compromiso.
          }
        </p>

        <div class="grid">
          @for (group of p.groups; track $index; let gi = $index) {
            <mat-card class="group">
              <mat-card-content>
                <h3>Grupo {{ gi + 1 }} <small>({{ group.members.length }})</small></h3>
                <p class="reason">{{ group.reason }}</p>
                <ul>
                  @for (m of group.members; track m.id) {
                    <li>
                      <div class="member">
                        <span class="name">
                          {{ m.name }}
                          @if (m.id === group.leader_id) {
                            <span class="leader">líder</span>
                          }
                        </span>
                        <span [class]="'level ' + m.engagement.level">{{ text(m) }}</span>
                        @if (m.preferred_role) {
                          <span class="meta">Prefiere: {{ roles[m.preferred_role] }}</span>
                        }
                        @if (m.skills.length) {
                          <span class="meta">{{ m.skills.join(', ') }}</span>
                        }
                      </div>
                      <button mat-icon-button type="button" [matMenuTriggerFor]="move" aria-label="Mover a otro grupo">
                        <mat-icon>swap_horiz</mat-icon>
                      </button>
                      <mat-menu #move="matMenu">
                        @for (other of p.groups; track $index; let oi = $index) {
                          @if (oi !== gi) {
                            <button mat-menu-item type="button" (click)="moveTo(m, oi)">Mover al grupo {{ oi + 1 }}</button>
                          }
                        }
                      </mat-menu>
                    </li>
                  }
                </ul>
              </mat-card-content>
            </mat-card>
          }
        </div>

        <div class="actions">
          <button mat-flat-button type="button" [disabled]="working()" (click)="confirm()">Confirmar grupos</button>
        </div>
      }
    }
  `,
  styles: [
    `
      .toolbar {
        display: flex;
        align-items: center;
        gap: 1rem;
        margin: 1rem 0;
      }

      .note,
      .source {
        color: var(--mat-sys-on-surface-variant);
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 1rem;
      }

      h3 {
        margin: 0;
        font-size: 1.05rem;
      }

      h3 small {
        font-weight: 400;
        color: var(--mat-sys-on-surface-variant);
      }

      .reason {
        margin: 0.35rem 0 0.75rem;
        font-size: 0.88rem;
      }

      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }

      li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.35rem 0;
        border-top: 1px solid var(--mat-sys-outline-variant);
      }

      .member {
        display: grid;
        gap: 0.1rem;
        font-size: 0.88rem;
      }

      .name {
        font-weight: 600;
      }

      .meta {
        font-size: 0.78rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .leader {
        margin-left: 0.35rem;
        font-weight: 400;
        font-size: 0.75rem;
        color: var(--mat-sys-primary);
      }

      .level {
        font-size: 0.8rem;
      }

      .level.high {
        color: #1b6e3a;
      }

      .level.medium {
        color: #8a5a00;
      }

      .level.low {
        color: var(--mat-sys-error);
      }

      .level.none {
        color: var(--mat-sys-on-surface-variant);
      }

      .actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 1rem;
      }
    `,
  ],
})
export class ProposalTabComponent {
  private readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly section = input.required<Section>();
  readonly changed = output<void>();

  readonly roles = ROLE_LABELS;
  readonly sizes = [2, 3, 4, 5, 6, 7, 8];
  readonly proposal = signal<Proposal | null>(null);
  readonly working = signal(false);

  size = 5;

  text(m: ProposalMember): string {
    return engagementText(m.engagement);
  }

  propose(): void {
    this.working.set(true);
    this.teacher.propose(this.section().id, this.size).subscribe({
      next: (response) => {
        this.proposal.set(response.data);
        this.working.set(false);
      },
      error: (error: unknown) => {
        this.working.set(false);
        this.notify(extractApiError(error, 'No se pudo armar la propuesta.'));
      },
    });
  }

  moveTo(member: ProposalMember, toGroup: number): void {
    const current = this.proposal();
    if (!current) {
      return;
    }
    this.teacher.moveInProposal(current.id, member.id, toGroup).subscribe({
      next: (response) => this.proposal.set(response.data),
      error: (error: unknown) => this.notify(extractApiError(error, 'No se pudo mover al alumno.')),
    });
  }

  confirm(): void {
    const current = this.proposal();
    if (!current) {
      return;
    }
    const data: ConfirmDialogData = {
      title: 'Confirmar grupos',
      message: `Se crearán ${current.groups.length} grupos y cada alumno recibirá un aviso.`,
      confirmText: 'Confirmar',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((ok: boolean) => {
        if (!ok) {
          return;
        }
        this.working.set(true);
        this.teacher.confirmProposal(current.id).subscribe({
          next: () => {
            this.working.set(false);
            this.proposal.set(null);
            this.notify('Grupos creados.');
            this.changed.emit();
          },
          error: (error: unknown) => {
            this.working.set(false);
            this.notify(extractApiError(error, 'No se pudieron crear los grupos.'));
          },
        });
      });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
