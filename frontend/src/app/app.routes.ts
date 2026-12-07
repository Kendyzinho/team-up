import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/auth/login.component').then((m) => m.LoginComponent),
    canActivate: [guestGuard],
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./pages/auth/register.component').then((m) => m.RegisterComponent),
    canActivate: [guestGuard],
  },
  {
    path: 'app',
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'unauthorized',
        loadComponent: () =>
          import('./pages/unauthorized/unauthorized.component').then(
            (m) => m.UnauthorizedComponent,
          ),
      },
      {
        path: 'admin/subjects',
        loadComponent: () =>
          import('./pages/admin/subjects/admin-subjects.component').then(
            (m) => m.AdminSubjectsComponent,
          ),
        canActivate: [roleGuard('admin')],
      },
      {
        path: 'admin/sections',
        loadComponent: () =>
          import('./pages/admin/sections/admin-sections.component').then(
            (m) => m.AdminSectionsComponent,
          ),
        canActivate: [roleGuard('admin')],
      },
      {
        path: 'admin/users',
        loadComponent: () =>
          import('./pages/admin/users/admin-users.component').then(
            (m) => m.AdminUsersComponent,
          ),
        canActivate: [roleGuard('admin')],
      },
      {
        path: 'teacher/sections',
        loadComponent: () =>
          import('./pages/teacher/sections/teacher-sections.component').then(
            (m) => m.TeacherSectionsComponent,
          ),
        canActivate: [roleGuard('teacher')],
      },
      {
        path: 'teacher/sections/:sectionId',
        loadComponent: () =>
          import('./pages/teacher/section-detail/teacher-section-detail.component').then(
            (m) => m.TeacherSectionDetailComponent,
          ),
        canActivate: [roleGuard('teacher')],
      },
      { path: '**', redirectTo: '' },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'app' },
  { path: '**', redirectTo: 'app' },
];
