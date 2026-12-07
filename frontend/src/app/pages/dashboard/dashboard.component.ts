import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { Role } from '../../core/models';
import { RoleLabelPipe } from '../../shared/role-label.pipe';

interface QuickAction {
  title: string;
  description: string;
  icon: string;
  route: string;
  roles: Role[];
}

const ACTIONS: QuickAction[] = [
  {
    title: 'Explorar asignaturas',
    description: 'Revisa ramos, secciones y los equipos disponibles.',
    icon: 'menu_book',
    route: '/app/subjects',
    roles: ['student'],
  },
  {
    title: 'Mis grupos',
    description: 'Consulta los equipos a los que perteneces y sus integrantes.',
    icon: 'groups',
    route: '/app/my-groups',
    roles: ['student'],
  },
  {
    title: 'Mis postulaciones',
    description: 'Sigue el estado de las solicitudes que has enviado.',
    icon: 'assignment_turned_in',
    route: '/app/my-applications',
    roles: ['student'],
  },
  {
    title: 'Mis secciones',
    description: 'Supervisa los grupos de las secciones que dictas.',
    icon: 'co_present',
    route: '/app/teacher/sections',
    roles: ['teacher'],
  },
  {
    title: 'Administrar asignaturas',
    description: 'Crea y actualiza los ramos de la plataforma.',
    icon: 'library_books',
    route: '/app/admin/subjects',
    roles: ['admin'],
  },
  {
    title: 'Administrar secciones',
    description: 'Configura secciones, horarios y docentes asignados.',
    icon: 'meeting_room',
    route: '/app/admin/sections',
    roles: ['admin'],
  },
  {
    title: 'Administrar usuarios',
    description: 'Gestiona cuentas de estudiantes, docentes y administradores.',
    icon: 'manage_accounts',
    route: '/app/admin/users',
    roles: ['admin'],
  },
  {
    title: 'Mi perfil',
    description: 'Indica tus habilidades, horarios y el rol que prefieres en un equipo.',
    icon: 'badge',
    route: '/app/profile',
    roles: ['student'],
  },
  {
    title: 'Mi currículum',
    description: 'Arma tu currículum con tus ramos y proyectos y descárgalo en PDF.',
    icon: 'description',
    route: '/app/cv',
    roles: ['student'],
  },
];

@Component({
  selector: 'app-dashboard',
  imports: [MatCardModule, MatIconModule, MatButtonModule, RouterLink, RoleLabelPipe],
  template: `
    <section class="dashboard">
      <header class="hero">
        <div>
          <p class="eyebrow">Bienvenido de vuelta</p>
          <h1>{{ user()?.name ?? 'Usuario' }}</h1>
          <p class="hero-subtitle">
            {{ user()?.role | roleLabel }} · {{ user()?.email }}
          </p>
        </div>
        <div class="hero-icon">
          <mat-icon>school</mat-icon>
        </div>
      </header>

      <div class="actions">
        @for (action of actions(); track action.route) {
          <mat-card class="action-card">
            <mat-card-content>
              <mat-icon class="action-icon">{{ action.icon }}</mat-icon>
              <h2>{{ action.title }}</h2>
              <p>{{ action.description }}</p>
            </mat-card-content>
            <mat-card-actions align="end">
              <a mat-button [routerLink]="action.route">Ir ahora</a>
            </mat-card-actions>
          </mat-card>
        }
      </div>

      <mat-card class="info-card">
        <mat-card-content>
          <mat-icon>info</mat-icon>
          <div>
            <h3>¿Cómo funciona?</h3>
            <p>
              Selecciona una asignatura y su sección para ver los grupos existentes.
              Cada equipo muestra a su líder y los cupos disponibles. Puedes crear tu
              propio grupo o postular a uno con vacantes.
            </p>
          </div>
        </mat-card-content>
      </mat-card>
    </section>
  `,
  styles: [
    `
      .dashboard {
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
      }

      .hero {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.75rem;
        border-radius: 20px;
        color: white;
        background: linear-gradient(120deg, #1565c0, #4527a0);
        box-shadow: 0 12px 30px rgba(21, 101, 192, 0.25);
      }

      .eyebrow {
        margin: 0 0 0.25rem;
        text-transform: uppercase;
        letter-spacing: 0.12em;
        font-size: 0.72rem;
        opacity: 0.85;
      }

      .hero h1 {
        margin: 0 0 0.25rem;
        font-size: 1.8rem;
      }

      .hero-subtitle {
        margin: 0;
        opacity: 0.9;
      }

      .hero-icon {
        display: grid;
        place-items: center;
        width: 72px;
        height: 72px;
        border-radius: 20px;
        background: rgba(255, 255, 255, 0.16);
      }

      .hero-icon mat-icon {
        font-size: 40px;
        width: 40px;
        height: 40px;
      }

      .actions {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
        gap: 1rem;
      }

      .action-card {
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .action-card mat-card-content {
        flex: 1;
      }

      .action-icon {
        display: grid;
        place-items: center;
        width: 48px;
        height: 48px;
        border-radius: 14px;
        margin-bottom: 0.75rem;
        background: var(--mat-sys-secondary-container);
        color: var(--mat-sys-on-secondary-container);
      }

      .action-card h2 {
        margin: 0 0 0.35rem;
        font-size: 1.05rem;
      }

      .action-card p {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.88rem;
        line-height: 1.45;
      }

      .info-card mat-card-content {
        display: flex;
        gap: 1rem;
        align-items: flex-start;
      }

      .info-card mat-icon {
        color: var(--mat-sys-primary);
      }

      .info-card h3 {
        margin: 0 0 0.35rem;
      }

      .info-card p {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
        line-height: 1.5;
      }

      @media (max-width: 600px) {
        .hero-icon {
          display: none;
        }
      }
    `,
  ],
})
export class DashboardComponent {
  private readonly auth = inject(AuthService);

  readonly user = this.auth.user;

  readonly actions = computed(() => {
    const role = this.auth.role();

    return ACTIONS.filter((action) => role !== null && action.roles.includes(role));
  });
}
