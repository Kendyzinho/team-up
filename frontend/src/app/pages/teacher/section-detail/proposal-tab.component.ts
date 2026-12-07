import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { extractApiError } from '../../../core/api-error';
import { ENGAGEMENT_LABELS, Proposal, ProposalMember, ROLE_LABELS, Section } from '../../../core/models';
import { TeacherService } from '../../../core/teacher.service';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../../shared/confirm-dialog.component';

@Component({
  selector: 'app-proposal-tab',
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    MatSelectModule,
  ],
  template: `
    @if (section().group_mode !== 'assigned') {
      <p class="muted">Para armar grupos con IA, cambia la sección a "Asignada por el docente" en la pestaña Inscritos.</p>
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
        <button mat-flat-button type="button" [class.secondary]="!!proposal()" [disabled]="working()" (click)="propose()">
          <mat-icon>auto_awesome</mat-icon>
          {{ proposal() ? 'Otra propuesta' : 'Armar grupos con IA' }}
        </button>
        @if (proposal()) {
          <span class="spacer"></span>
          <button mat-flat-button type="button" [disabled]="working()" (click)="confirm()">Confirmar grupos</button>
        }
      </div>

      @if (working()) {
        <p class="muted">Armando los grupos...</p>
        <mat-progress-bar mode="indeterminate" />
      }

      @if (proposal(); as p) {
        <p class="muted">
          @if (p.source === 'ai') {
            Propuesta de la IA, {{ p.groups.length }} grupos.
          } @else {
            Propuesta automática equilibrada por compromiso (la IA no respondió o no cumplió las reglas), {{ p.groups.length }} grupos.
          }
        </p>

        <div class="grid">
          @for (group of p.groups; track $index; let gi = $index) {
            <div class="box group">
              <div class="box-header">
                <strong>Grupo {{ gi + 1 }}</strong>
                <span class="spacer"></span>
                <span class="muted small">{{ group.members.length }} integrantes</span>
              </div>
              <div class="group-body">
                <p class="reason">{{ group.reason }}</p>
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
                        <span [class]="'level ' + m.engagement.level">{{ levelText(m) }}</span>
                        @if (m.engagement.count > 0) {
                          <span class="muted small">&nbsp;({{ m.engagement.count }})</span>
                        }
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
      }
    }
  `,
  styles: [
    `
      .toolbar {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 8px 0 12px;
      }

      .secondary {
        --mdc-filled-button-container-color: #fff;
        --mdc-filled-button-label-text-color: #1f2328;
        border: 1px solid var(--border);
      }

      .spacer {
        flex: 1;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
        gap: 14px;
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

  levelText(m: ProposalMember): string {
    return m.engagement.value === null
      ? 'Sin datos'
      : `${ENGAGEMENT_LABELS[m.engagement.level]} ${m.engagement.value.toFixed(1).replace('.', ',')}`;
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
