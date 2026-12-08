import { Component, inject, input, model, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { extractApiError } from '../../../core/api-error';
import { ENGAGEMENT_LABELS, Proposal, ProposalMember, ROLE_LABELS } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/confirm-dialog.component';

@Component({
  selector: 'app-proposal-panel',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatProgressBarModule, MatTooltipModule],
  template: `
    @if (proposal(); as p) {
      <div class="box">
        <div class="box-header">
          <mat-icon class="spark">auto_awesome</mat-icon>
          <strong>{{ p.source === 'ai' ? 'Propuesta de la IA' : 'Propuesta automática' }}</strong>
          <span class="muted">{{ p.groups.length }} grupos para {{ total(p) }} alumnos</span>
          <span class="spacer"></span>
          <button mat-stroked-button type="button" [disabled]="working() || busy()" (click)="discard.emit()">Descartar</button>
          <button mat-stroked-button type="button" [disabled]="working() || busy()" (click)="again.emit()">
            <mat-icon>refresh</mat-icon>
            Otra propuesta
          </button>
          <button mat-flat-button type="button" [disabled]="working() || busy()" (click)="confirm()">Confirmar grupos</button>
        </div>
        @if (working() || busy()) {
          <mat-progress-bar mode="indeterminate" />
        }
        @if (p.source !== 'ai') {
          <p class="fallback">
            La IA no respondió o su propuesta no cumplió las reglas, así que se usó el reparto automático:
            equilibra el compromiso, pero no considera habilidades ni horarios. Puedes pedir otra propuesta.
          </p>
        }
        <div class="grid">
          @for (group of p.groups; track $index; let gi = $index) {
            <div class="box group">
              <div class="box-header">
                <strong>Grupo {{ gi + 1 }}</strong>
                <span class="spacer"></span>
                <span class="muted small">{{ group.members.length }} integrantes</span>
              </div>
              <div class="group-body">
                @if (group.reason) {
                  <p class="reason">{{ group.reason }}</p>
                }
                <ul>
                  @for (m of group.members; track m.id) {
                    <li>
                      <div class="member">
                        <span>
                          {{ m.name }}
                          @if (m.id === group.leader_id) {
                            <span class="leader">líder</span>
                          }
                        </span>

                        @if (m.preferred_role) {
                          <span class="meta">{{ roles[m.preferred_role] }}</span>
                        }
                      </div>
                      <span class="right">
                        <span [class]="'level ' + m.engagement.level" [matTooltip]="countText(m)">{{ levelText(m) }}</span>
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
                      </span>
                    </li>
                  }
                </ul>
              </div>
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: [
    `
      .spacer {
        flex: 1;
      }

      .spark {
        color: var(--uta-blue);
      }

      .fallback {
        margin: 10px 14px 0;
        color: var(--muted);
        font-size: 13px;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
        gap: 14px;
        padding: 14px;
      }

      .group-body {
        padding: 10px 14px;
      }

      .reason {
        margin: 0 0 6px;
        color: var(--muted);
        font-size: 13px;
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
        gap: 8px;
        padding: 6px 0;
        border-top: 1px solid var(--border-soft);
      }

      li:first-child {
        border-top: 0;
      }

      .member {
        display: grid;
      }

      .meta {
        font-size: 12px;
        color: var(--muted);
      }

      .right {
        display: flex;
        align-items: center;
        gap: 2px;
        white-space: nowrap;
        font-size: 13px;
      }

      .leader {
        margin-left: 6px;
        font-size: 12px;
        font-weight: 500;
        color: var(--uta-blue);
      }
    `,
  ],
})
/** Propuesta de grupos (IA o respaldo): se revisa, se ajusta moviendo alumnos y se confirma. */
export class ProposalPanelComponent {
  private readonly teacher = inject(TeacherService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly proposal = model<Proposal | null>(null);
  /** La lista está pidiendo otra propuesta. */
  readonly busy = input(false);
  readonly confirmed = output<void>();
  readonly discard = output<void>();
  readonly again = output<void>();

  readonly roles = ROLE_LABELS;
  readonly working = signal(false);

  total(p: Proposal): number {
    return p.groups.reduce((sum, g) => sum + g.members.length, 0);
  }

  levelText(m: ProposalMember): string {
    return m.engagement.value === null
      ? 'Sin datos'
      : `${ENGAGEMENT_LABELS[m.engagement.level]} ${m.engagement.value.toFixed(1).replace('.', ',')}`;
  }

  countText(m: ProposalMember): string {
    return m.engagement.count === 0
      ? 'Sin evaluaciones en los últimos 2 años'
      : `Mediana de ${m.engagement.count} evaluaciones de los últimos 2 años`;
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
            this.confirmed.emit();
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
