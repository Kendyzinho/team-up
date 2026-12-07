import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AdminService } from '../../../core/admin.service';
import { extractApiError } from '../../../core/api-error';
import { Role, User } from '../../../core/models';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../../shared/confirm-dialog.component';
import { RoleLabelPipe } from '../../../shared/role-label.pipe';
import {
  UserFormData,
  UserFormDialogComponent,
  UserFormResult,
} from '../../../shared/user-form-dialog.component';

@Component({
  selector: 'app-admin-users',
  imports: [
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    RoleLabelPipe,
  ],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <h1>Usuarios</h1>
          <p>Gestiona cuentas de estudiantes, docentes y administradores.</p>
        </div>
        <button mat-flat-button type="button" (click)="openCreate()">
          <mat-icon>person_add</mat-icon>
          Nuevo usuario
        </button>
      </header>

      <div class="filters">
        <mat-form-field appearance="outline">
          <mat-label>Buscar</mat-label>
          <input
            matInput
            [value]="search()"
            (input)="search.set($any($event.target).value)"
            placeholder="Nombre o correo"
          />
          <mat-icon matPrefix>search</mat-icon>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Rol</mat-label>
          <mat-select [value]="roleFilter()" (selectionChange)="roleFilter.set($event.value)">
            <mat-option value="all">Todos</mat-option>
            <mat-option value="student">Estudiantes</mat-option>
            <mat-option value="teacher">Docentes</mat-option>
            <mat-option value="admin">Administradores</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (loading()) {
        <div class="state">
          <mat-progress-spinner mode="indeterminate" diameter="46" />
          <p>Cargando usuarios...</p>
        </div>
      } @else if (errorMessage()) {
        <mat-card class="state-card error">
          <mat-icon>error_outline</mat-icon>
          <p>{{ errorMessage() }}</p>
          <button mat-stroked-button type="button" (click)="load()">Reintentar</button>
        </mat-card>
      } @else {
        <mat-card class="table-card">
          <table mat-table [dataSource]="filteredUsers()" class="full-width">
            <ng-container matColumnDef="name">
              <th mat-header-cell *matHeaderCellDef>Nombre</th>
              <td mat-cell *matCellDef="let user">
                <strong>{{ user.name }}</strong>
              </td>
            </ng-container>

            <ng-container matColumnDef="email">
              <th mat-header-cell *matHeaderCellDef>Correo</th>
              <td mat-cell *matCellDef="let user">{{ user.email }}</td>
            </ng-container>

            <ng-container matColumnDef="role">
              <th mat-header-cell *matHeaderCellDef>Rol</th>
              <td mat-cell *matCellDef="let user">{{ user.role | roleLabel }}</td>
            </ng-container>

            <ng-container matColumnDef="career">
              <th mat-header-cell *matHeaderCellDef>Carrera</th>
              <td mat-cell *matCellDef="let user">{{ user.career ?? '—' }}</td>
            </ng-container>

            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Estado</th>
              <td mat-cell *matCellDef="let user">
                <mat-chip-set>
                  <mat-chip [class.inactive]="!user.is_active">
                    {{ user.is_active ? 'Activa' : 'Inactiva' }}
                  </mat-chip>
                </mat-chip-set>
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="actions-header">Acciones</th>
              <td mat-cell *matCellDef="let user" class="actions-cell">
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Editar"
                  (click)="openEdit(user)"
                >
                  <mat-icon>edit</mat-icon>
                </button>
                <button
                  mat-icon-button
                  type="button"
                  color="warn"
                  matTooltip="Eliminar"
                  (click)="deleteUser(user)"
                >
                  <mat-icon>delete</mat-icon>
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>

          @if (filteredUsers().length === 0) {
            <p class="empty">No se encontraron usuarios.</p>
          }
        </mat-card>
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

      .page-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
      }

      .page-header h1 {
        margin: 0 0 0.25rem;
        font-size: 1.6rem;
      }

      .page-header p {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
      }

      .filters {
        display: flex;
        gap: 1rem;
        flex-wrap: wrap;
      }

      .filters mat-form-field {
        flex: 1 1 220px;
        max-width: 360px;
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

      .table-card {
        overflow: auto;
      }

      .full-width {
        width: 100%;
      }

      .actions-header,
      .actions-cell {
        text-align: right;
      }

      mat-chip.inactive {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }

      .empty {
        padding: 1.5rem;
        margin: 0;
        text-align: center;
        color: var(--mat-sys-on-surface-variant);
      }
    `,
  ],
})
export class AdminUsersComponent implements OnInit {
  private readonly admin = inject(AdminService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly users = signal<User[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly search = signal('');
  readonly roleFilter = signal<Role | 'all'>('all');
  readonly columns = ['name', 'email', 'role', 'career', 'status', 'actions'];

  readonly filteredUsers = computed(() => {
    const term = this.search().trim().toLowerCase();
    const role = this.roleFilter();

    return this.users().filter((user) => {
      const matchesRole = role === 'all' || user.role === role;
      const matchesSearch =
        !term ||
        user.name.toLowerCase().includes(term) ||
        user.email.toLowerCase().includes(term);

      return matchesRole && matchesSearch;
    });
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.admin.getUsers().subscribe({
      next: (response) => {
        this.users.set(response.data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(extractApiError(error, 'No se pudieron cargar los usuarios.'));
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.dialog
      .open<UserFormDialogComponent, UserFormData, UserFormResult>(
        UserFormDialogComponent,
        {
          width: '520px',
          maxWidth: '95vw',
          data: {},
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.admin.createUser(result).subscribe({
          next: () => {
            this.notify('Usuario creado correctamente.');
            this.load();
          },
          error: (error: unknown) => this.notifyError(error),
        });
      });
  }

  openEdit(user: User): void {
    this.dialog
      .open<UserFormDialogComponent, UserFormData, UserFormResult>(
        UserFormDialogComponent,
        {
          width: '520px',
          maxWidth: '95vw',
          data: { user },
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.admin.updateUser(user.id, result).subscribe({
          next: () => {
            this.notify('Usuario actualizado correctamente.');
            this.load();
          },
          error: (error: unknown) => this.notifyError(error),
        });
      });
  }

  deleteUser(user: User): void {
    const data: ConfirmDialogData = {
      title: 'Eliminar usuario',
      message: `¿Eliminar la cuenta de ${user.name}? Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar',
      danger: true,
    };

    this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        width: '420px',
        maxWidth: '95vw',
        data,
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.admin.deleteUser(user.id).subscribe({
          next: () => {
            this.notify('Usuario eliminado.');
            this.load();
          },
          error: (error: unknown) => this.notifyError(error),
        });
      });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 3000 });
  }

  private notifyError(error: unknown): void {
    this.snackBar.open(extractApiError(error, 'No se pudo completar la acción.'), 'Cerrar', {
      duration: 5000,
    });
  }
}
