import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { BreadcrumbService } from '../core/breadcrumb.service';
import { Role } from '../core/models';
import { NotificationService } from '../core/notification.service';
import { NotificationBellComponent } from '../shared/notification-bell.component';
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
    label: 'Asignaturas',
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
  { label: 'Coevaluación', icon: 'rate_review', route: '/app/coevaluation', roles: ['student'] },
  { label: 'Mi malla', icon: 'school', route: '/app/curriculum', roles: ['student'] },
  { label: 'Mi perfil', icon: 'badge', route: '/app/profile', roles: ['student'] },
  { label: 'Mi currículum', icon: 'description', route: '/app/cv', roles: ['student'] },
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
];

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    RoleLabelPipe,
    NotificationBellComponent,
  ],
  template: `
    <mat-sidenav-container class="shell">
      <mat-sidenav
        [mode]="isMobile() ? 'over' : 'side'"
        [opened]="sidenavOpen()"
        [fixedInViewport]="isMobile()"
        class="side"
      >
        <div class="brand">
          <img src="logos/uta-escudo-blanco.png" alt="Universidad de Tarapacá" />
          <div>
            <strong>Grupos Académicos</strong>
            <span>Universidad de Tarapacá</span>
          </div>
        </div>

        <nav>
          @for (item of menuItems(); track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="on"
              [routerLinkActiveOptions]="{ exact: item.route === '/app' }"
              (click)="onNavigate()"
            >
              <mat-icon>{{ item.icon }}</mat-icon>
              {{ item.label }}
            </a>
          }
        </nav>

        @if (user(); as currentUser) {
          <div class="me">
            <strong>{{ currentUser.name }}</strong>
            <span>{{ currentUser.role | roleLabel }}</span>
          </div>
        }
      </mat-sidenav>

      <mat-sidenav-content>
        <header class="top">
          @if (isMobile()) {
            <button mat-icon-button type="button" aria-label="Menú" (click)="toggleSidenav()">
              <mat-icon>menu</mat-icon>
            </button>
          }
          <div class="crumbs" aria-label="Ubicación">
            @for (c of crumbs(); track $index; let last = $last) {
              @if (c.link && !last) {
                <a [routerLink]="c.link">{{ c.label }}</a>
                <span class="sep">›</span>
              } @else {
                <span>{{ c.label }}</span>
              }
            }
          </div>
          <span class="spacer"></span>
          <app-notification-bell />
          @if (user(); as currentUser) {
            <button mat-icon-button type="button" [matMenuTriggerFor]="userMenu" aria-label="Cuenta">
              <mat-icon>account_circle</mat-icon>
            </button>
            <mat-menu #userMenu="matMenu" xPosition="before">
              <div class="menu-header">
                <strong>{{ currentUser.name }}</strong>
                <span>{{ currentUser.email }}</span>
              </div>
              <button mat-menu-item type="button" (click)="logout()">
                <mat-icon>logout</mat-icon>
                <span>Cerrar sesión</span>
              </button>
            </mat-menu>
          }
        </header>

        <main class="content">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [
    `
      .shell {
        height: 100vh;
        background: var(--canvas);
      }

      .side {
        width: 240px;
        border: 0;
        border-radius: 0;
        background: var(--uta-navy);
        color: #c9d1e3;
        display: flex;
      }

      .side ::ng-deep .mat-drawer-inner-container {
        display: flex;
        flex-direction: column;
        padding: 14px 10px;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 2px 8px 18px;
      }

      .brand img {
        width: 28px;
        height: auto;
      }

      .brand strong {
        display: block;
        color: #fff;
        font-size: 14px;
        font-weight: 600;
      }

      .brand span {
        display: block;
        color: #8e9ab5;
        font-size: 12px;
      }

      nav {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      nav a {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 6px 10px;
        border-left: 2px solid transparent;
        border-radius: 6px;
        color: #c9d1e3;
        text-decoration: none;
        font-size: 14px;
      }

      nav a:hover {
        background: rgba(255, 255, 255, 0.05);
      }

      nav a.on {
        background: rgba(255, 255, 255, 0.08);
        border-left-color: var(--uta-gold);
        color: #fff;
      }

      nav mat-icon {
        width: 20px;
        height: 20px;
        font-size: 20px;
        color: #8e9ab5;
      }

      nav a.on mat-icon {
        color: #fff;
      }

      .me {
        margin-top: auto;
        padding: 12px 10px 4px;
        border-top: 1px solid rgba(255, 255, 255, 0.1);
      }

      .me strong {
        display: block;
        color: #fff;
        font-weight: 500;
      }

      .me span {
        color: #8e9ab5;
        font-size: 12px;
      }

      .top {
        position: sticky;
        top: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        gap: 4px;
        height: 48px;
        padding: 0 12px 0 28px;
        background: #fff;
        border-bottom: 1px solid var(--border);
      }

      .crumbs {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
      }

      .crumbs a {
        color: var(--muted);
        text-decoration: none;
      }

      .crumbs a:hover {
        text-decoration: underline;
      }

      .crumbs .sep {
        color: var(--muted);
      }

      .spacer {
        flex: 1;
      }

      .menu-header {
        display: grid;
        padding: 10px 16px;
      }

      .menu-header span {
        color: var(--muted);
        font-size: 12px;
      }

      .content {
        width: 100%;
        max-width: 1240px;
        padding: 20px 28px 40px;
        box-sizing: border-box;
      }

      @media (max-width: 700px) {
        .content {
          padding: 16px;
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
  private readonly router = inject(Router);

  readonly user = this.auth.user;
  private readonly breadcrumbs = inject(BreadcrumbService);
  readonly crumbs = this.breadcrumbs.crumbs;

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

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.breadcrumbs.clear());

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
