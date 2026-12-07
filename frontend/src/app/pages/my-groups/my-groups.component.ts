import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { extractApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { GroupService } from '../../core/group.service';
import { Group } from '../../core/models';

@Component({
  selector: 'app-my-groups',
  imports: [RouterLink, MatButtonModule, MatProgressBarModule],
  template: `
    <h1 class="page-title">Mis grupos</h1>
    <p class="page-meta"></p>

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (errorMessage()) {
      <p class="error">{{ errorMessage() }}</p>
      <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
    } @else if (groups().length === 0) {
      <p class="muted">Todavía no perteneces a ningún grupo.</p>
      <a mat-flat-button routerLink="/app/subjects">Ver asignaturas</a>
    } @else {
      <div class="box">
        <table class="data">
          <thead>
            <tr>
              <th>Grupo</th>
              <th>Asignatura</th>
              <th>Tu rol</th>
              <th>Integrantes</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (group of groups(); track group.id) {
              <tr>
                <td>
                  <strong>{{ group.name }}</strong>
                  @if (group.description) {
                    <div class="muted small">{{ group.description }}</div>
                  }
                </td>
                <td>
                  {{ group.section?.subject?.name }}
                  <div class="muted small">{{ group.section?.subject?.code }}, sección {{ group.section?.code }}, {{ group.section?.period }}</div>
                </td>
                <td>{{ isLeader(group) ? 'Líder' : 'Integrante' }}</td>
                <td>{{ group.members_count }} de {{ group.max_members }}</td>
                <td><span class="label">{{ group.status === 'open' ? 'Abierto' : 'Cerrado' }}</span></td>
                <td class="right"><a mat-stroked-button [routerLink]="['/app/groups', group.id]">Ver</a></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: [
    `
      .right {
        text-align: right;
      }

      .error {
        color: var(--low);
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
