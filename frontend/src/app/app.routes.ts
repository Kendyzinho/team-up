import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards';
import { confirmLeave } from './core/pending-changes';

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
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'unauthorized',
        loadComponent: () =>
          import('./pages/unauthorized/unauthorized.component').then(
            (m) => m.UnauthorizedComponent,
          ),
      },
      {
        path: 'subjects',
        loadComponent: () =>
          import('./pages/subjects/subjects.component').then((m) => m.SubjectsComponent),
      },
      {
        path: 'subjects/:subjectId/sections/:sectionId',
        loadComponent: () =>
          import('./pages/section/section-detail.component').then(
            (m) => m.SectionDetailComponent,
          ),
      },
      {
        path: 'groups/:groupId',
        loadComponent: () =>
          import('./pages/group/group-detail.component').then(
            (m) => m.GroupDetailComponent,
          ),
      },
      {
        path: 'my-groups',
        loadComponent: () =>
          import('./pages/my-groups/my-groups.component').then((m) => m.MyGroupsComponent),
        canActivate: [roleGuard('student')],
      },
      {
        path: 'my-applications',
        loadComponent: () =>
          import('./pages/my-applications/my-applications.component').then(
            (m) => m.MyApplicationsComponent,
          ),
        canActivate: [roleGuard('student')],
      },
      {
        path: 'curriculum',
        loadComponent: () =>
          import('./pages/curriculum/curriculum.component').then((m) => m.CurriculumComponent),
        canActivate: [roleGuard('student')],
      },
      {
        path: 'profile',
        loadComponent: () => import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
        canActivate: [roleGuard('student')],
      },
      {
        path: 'coevaluation',
        loadComponent: () =>
          import('./pages/coevaluation/coevaluation.component').then((m) => m.CoevaluationComponent),
        canActivate: [roleGuard('student')],
      },
      {
        path: 'cv',
        loadComponent: () => import('./pages/cv/cv.component').then((m) => m.CvComponent),
        canActivate: [roleGuard('student')],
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
        canDeactivate: [confirmLeave],
      },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'app' },
  { path: '**', redirectTo: 'app' },
];
