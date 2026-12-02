import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { Role } from '../core/models';
import { NotificationService } from '../core/notification.service';
import { RoleLabelPipe } from '../shared/role-label.pipe';

interface MenuItem {
  label: string;
  icon: string;
  route: string;
  roles: Role[];
}

const MENU_ITEMS: MenuItem[] = [
  { label: 'Inicio', icon: 'space_dashboard', route: '/app', roles: ['student', 'teacher', 'admin'] },
  {
    label: 'Asignaturas y secciones',
    icon: 'menu_book',
    route: '/app/subjects',
    roles: ['student'],
  },
  { label: 'Mis grupos', icon: 'groups', route: '/app/my-groups', roles: ['student'] },
  {
    label: 'Mis postulaciones',
    icon: 'assignment_turned_in',
    route: '/app/my-applications',
    roles: ['student'],
  },
  {
    label: 'Mis secciones',
    icon: 'co_present',
    route: '/app/teacher/sections',
    roles: ['teacher'],
  },
  {
    label: 'Asignaturas',
    icon: 'menu_book',
    route: '/app/admin/subjects',
    roles: ['admin'],
  },
  {
    label: 'Secciones',
    icon: 'meeting_room',
    route: '/app/admin/sections',
    roles: ['admin'],
  },
  {
    label: 'Usuarios',
    icon: 'manage_accounts',
    route: '/app/admin/users',
    roles: ['admin'],
  },
  {
    label: 'Notificaciones',
    icon: 'notifications',
    route: '/app/notifications',
    roles: ['student', 'teacher', 'admin'],
  },
];

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatBadgeModule,
    MatDividerModule,
    MatTooltipModule,
    RoleLabelPipe,
  ],
  template: `
    <mat-sidenav-container class="shell-container">
      <mat-sidenav
        #sidenav
        [mode]="isMobile() ? 'over' : 'side'"
        [opened]="sidenavOpen()"
        [fixedInViewport]="isMobile()"
        class="shell-sidenav"
      >
        <div class="brand">
          <div class="brand-mark">UTA</div>
          <div>
            <p class="brand-title">Grupos Académicos</p>
            <p class="brand-subtitle">Universidad de Tarapacá</p>
          </div>
        </div>

        <mat-divider />

        <mat-nav-list>
          @for (item of menuItems(); track item.route) {
            <a
              mat-list-item
              [routerLink]="item.route"
              routerLinkActive="active-link"
              [routerLinkActiveOptions]="{ exact: item.route === '/app' }"
              (click)="onNavigate()"
            >
              <mat-icon matListItemIcon>{{ item.icon }}</mat-icon>
              <span matListItemTitle>{{ item.label }}</span>
            </a>
          }
        </mat-nav-list>

        @if (user(); as currentUser) {
          <div class="sidenav-user">
            <mat-divider />
            <p class="user-name">{{ currentUser.name }}</p>
            <p class="user-role">{{ currentUser.role | roleLabel }}</p>
          </div>
        }
      </mat-sidenav>

      <mat-sidenav-content>
        <mat-toolbar class="shell-toolbar">
          <button
            mat-icon-button
            type="button"
            aria-label="Alternar menú"
            (click)="toggleSidenav()"
          >
            <mat-icon>menu</mat-icon>
          </button>

          <span class="toolbar-title">Plataforma de Grupos Académicos</span>

          <span class="spacer"></span>

          <button
            mat-icon-button
            type="button"
            routerLink="/app/notifications"
            matTooltip="Notificaciones"
            [matBadge]="unreadCount()"
            [matBadgeHidden]="unreadCount() === 0"
            matBadgeColor="accent"
          >
            <mat-icon>notifications</mat-icon>
          </button>

          @if (user(); as currentUser) {
            <button mat-button type="button" [matMenuTriggerFor]="userMenu" class="user-button">
              <mat-icon>account_circle</mat-icon>
              <span class="user-button-label">{{ currentUser.name }}</span>
            </button>

            <mat-menu #userMenu="matMenu">
              <div class="menu-header">
                <p>{{ currentUser.name }}</p>
                <small>{{ currentUser.email }}</small>
              </div>
              <button mat-menu-item type="button" (click)="logout()">
                <mat-icon>logout</mat-icon>
                <span>Cerrar sesión</span>
              </button>
            </mat-menu>
          }
        </mat-toolbar>

        <main class="shell-content">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [
    `
      .shell-container {
        height: 100vh;
        background: var(--mat-sys-surface-container-low);
      }

      .shell-sidenav {
        width: 280px;
        border-right: 1px solid var(--mat-sys-outline-variant);
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 1.25rem 1rem;
      }

      .brand-mark {
        display: grid;
        place-items: center;
        width: 46px;
        height: 46px;
        border-radius: 12px;
        background: var(--mat-sys-primary);
        color: var(--mat-sys-on-primary);
        font-weight: 700;
        letter-spacing: 0.05em;
      }

      .brand-title {
        margin: 0;
        font-weight: 600;
        font-size: 1rem;
      }

      .brand-subtitle {
        margin: 0;
        font-size: 0.75rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .active-link {
        background: var(--mat-sys-secondary-container);
        color: var(--mat-sys-on-secondary-container);
        border-radius: 0 999px 999px 0;
      }

      .sidenav-user {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        padding: 1rem;
      }

      .user-name {
        margin: 0.75rem 0 0;
        font-weight: 600;
      }

      .user-role {
        margin: 0;
        font-size: 0.8rem;
        color: var(--mat-sys-on-surface-variant);
      }

      .shell-toolbar {
        position: sticky;
        top: 0;
        z-index: 10;
        background: var(--mat-sys-surface);
        border-bottom: 1px solid var(--mat-sys-outline-variant);
        gap: 0.5rem;
      }

      .toolbar-title {
        font-weight: 600;
        font-size: 1rem;
      }

      .spacer {
        flex: 1 1 auto;
      }

      .user-button-label {
        margin-left: 0.25rem;
      }

      .menu-header {
        padding: 0.75rem 1rem;
      }

      .menu-header p {
        margin: 0;
        font-weight: 600;
      }

      .menu-header small {
        color: var(--mat-sys-on-surface-variant);
      }

      .shell-content {
        padding: 1.5rem;
        max-width: 1280px;
        margin: 0 auto;
        width: 100%;
        box-sizing: border-box;
      }

      @media (max-width: 700px) {
        .toolbar-title {
          display: none;
        }

        .user-button-label {
          display: none;
        }

        .shell-content {
          padding: 1rem;
        }
      }
    `,
  ],
})
export class ShellComponent {
  private readonly auth = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly breakpoint = inject(BreakpointObserver);
  private readonly destroyRef = inject(DestroyRef);

  readonly user = this.auth.user;
  readonly unreadCount = this.notificationService.unreadCount;

  readonly isMobile = signal(false);
  readonly sidenavOpen = signal(!this.breakpoint.isMatched('(max-width: 960px)'));

  readonly menuItems = computed(() => {
    const role = this.auth.role();

    return MENU_ITEMS.filter((item) => role !== null && item.roles.includes(role));
  });

  constructor() {
    this.breakpoint
      .observe('(max-width: 960px)')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        this.isMobile.set(result.matches);
        this.sidenavOpen.set(!result.matches);
      });

    this.notificationService.refreshUnreadCount();
  }

  toggleSidenav(): void {
    this.sidenavOpen.update((open) => !open);
  }

  onNavigate(): void {
    if (this.isMobile()) {
      this.sidenavOpen.set(false);
    }
  }

  logout(): void {
    this.auth.logout();
  }
}
