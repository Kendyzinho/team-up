import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { CoevaluationService } from '../../core/coevaluation.service';
import { AdminDashboard, DashboardService, StudentDashboard } from '../../core/dashboard.service';
import { MyRound, Section } from '../../core/models';
import { TeacherService } from '../../core/teacher.service';

/** Inicio: datos útiles según el rol, sin textos de relleno. */
@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink, MatButtonModule],
  template: `
    <h1 class="page-title">Inicio</h1>
    <p class="page-meta">{{ user()?.name }}</p>

    @if (role() === 'student') {
      @if (hasPending()) {
        <h2>Pendientes</h2>
        <div class="box">
          <table class="data">
            <tbody>
              @for (r of rounds(); track r.round_id) {
                <tr>
                  <td>Coevaluación de <strong>{{ r.subject }}</strong>, {{ r.pending.length }} compañero(s) por evaluar</td>
                  <td class="muted">cierra el {{ r.closes_at | date: 'dd-MM-yyyy' }}</td>
                  <td class="right"><a mat-flat-button routerLink="/app/coevaluation">Evaluar</a></td>
                </tr>
              }
              @for (a of student()?.received_applications ?? []; track a.id) {
                <tr>
                  <td>{{ a.applicant }} postuló a <strong>{{ a.group }}</strong></td>
                  <td class="muted">{{ a.subject }}</td>
                  <td class="right"><a mat-stroked-button [routerLink]="['/app/groups', a.group_id]">Revisar</a></td>
                </tr>
              }
              @if (student()?.pending_sent; as sent) {
                <tr>
                  <td>{{ sent === 1 ? 'Tienes 1 postulación en espera' : 'Tienes ' + sent + ' postulaciones en espera' }}</td>
                  <td></td>
                  <td class="right"><a mat-stroked-button routerLink="/app/my-applications">Ver</a></td>
                </tr>
              }
              @if ((student()?.profile_missing ?? []).length > 0) {
                <tr>
                  <td>Tu perfil no tiene {{ missingText() }}</td>
                  <td></td>
                  <td class="right"><a mat-stroked-button routerLink="/app/profile">Completar perfil</a></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <h2>Mis ramos del semestre</h2>
      <div class="box">
        <table class="data">
          <thead>
            <tr>
              <th>Asignatura</th>
              <th>Sección</th>
              <th>Grupo</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (s of student()?.sections ?? []; track s.id) {
              <tr>
                <td><strong>{{ s.subject }}</strong><div class="muted small">{{ s.subject_code }}</div></td>
                <td>{{ s.code }}, {{ s.period }}</td>
                @if (s.group; as g) {
                  <td>{{ g.name }}@if (g.is_leader) {<span class="leader">líder</span>}</td>
                  <td class="right"><a mat-stroked-button [routerLink]="['/app/groups', g.id]">Ver grupo</a></td>
                } @else if (s.group_mode === 'assigned') {
                  <td class="muted">Sin grupo: el docente armará los grupos</td>
                  <td></td>
                } @else {
                  <td class="muted">Sin grupo</td>
                  <td class="right"><a mat-flat-button [routerLink]="['/app/subjects', s.subject_id, 'sections', s.id]">Buscar grupo</a></td>
                }
              </tr>
            } @empty {
              <tr><td class="muted" colspan="4">No estás inscrito en ninguna sección este semestre.</td></tr>
            }
          </tbody>
        </table>
      </div>
    } @else if (role() === 'teacher') {
      <h2>Secciones del semestre</h2>
      <div class="box">
        <table class="data">
          <tbody>
            @for (s of activeSections(); track s.id) {
              <tr>
                <td><strong>{{ s.subject?.name }}</strong></td>
                <td>Sección {{ s.code }}, {{ s.period }}</td>
                <td class="muted">{{ s.groups_count ?? 0 }} grupos</td>
                <td class="right"><a mat-stroked-button [routerLink]="['/app/teacher/sections', s.id]">Ver grupos</a></td>
              </tr>
            } @empty {
              <tr><td class="muted">No tienes secciones activas.</td></tr>
            }
          </tbody>
        </table>
      </div>
    } @else if (role() === 'admin') {
      @if (admin(); as a) {
        <div class="stats">
          <div class="stat"><b>{{ a.students }}</b><span>Alumnos</span></div>
          <div class="stat"><b>{{ a.teachers }}</b><span>Docentes</span></div>
          <div class="stat"><b>{{ a.subjects }}</b><span>Asignaturas</span></div>
          <div class="stat"><b>{{ a.sections.length }}</b><span>Secciones activas</span></div>
        </div>

        @if (attention().length > 0) {
          <h2>Requieren atención</h2>
          <div class="box">
            <table class="data">
              <tbody>
                @for (s of attention(); track s.id) {
                  <tr>
                    <td><strong>{{ s.subject }}</strong>, sección {{ s.code }}</td>
                    <td class="muted">
                      {{ s.students_count === 0 ? 'Sin alumnos inscritos' : s.students_count + ' inscritos, ninguno con grupo' }}
                    </td>
                    <td class="right"><a mat-stroked-button routerLink="/app/admin/sections">Ver secciones</a></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        <h2>Secciones del semestre</h2>
        <div class="box">
          <table class="data">
            <thead>
              <tr>
                <th>Asignatura</th>
                <th>Sección</th>
                <th>Docente</th>
                <th>Formación</th>
                <th>Inscritos</th>
                <th>Con grupo</th>
                <th>Grupos</th>
              </tr>
            </thead>
            <tbody>
              @for (s of a.sections; track s.id) {
                <tr>
                  <td><strong>{{ s.subject }}</strong><div class="muted small">{{ s.subject_code }}</div></td>
                  <td>{{ s.code }}, {{ s.period }}</td>
                  <td>{{ s.teacher ?? 'Sin docente' }}</td>
                  <td>{{ s.group_mode === 'assigned' ? 'Asignada' : 'Libre' }}</td>
                  <td>{{ s.students_count }}</td>
                  <td>{{ s.students_with_group }}</td>
                  <td>{{ s.groups_count }}</td>
                </tr>
              } @empty {
                <tr><td class="muted" colspan="7">No hay secciones activas.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
  styles: [
    `
      h2 {
        margin: 8px 0 10px;
        font-size: 15px;
        font-weight: 600;
      }

      .box + h2 {
        margin-top: 24px;
      }

      .right {
        text-align: right;
      }

      .leader {
        margin-left: 6px;
        font-size: 12px;
        font-weight: 500;
        color: var(--uta-blue);
      }

      .stats {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 12px;
        margin-bottom: 8px;
      }

      .stat {
        padding: 12px 14px;
        background: #fff;
        border: 1px solid var(--border);
        border-radius: 6px;
      }

      .stat b {
        display: block;
        font-size: 22px;
        font-weight: 600;
      }

      .stat span {
        color: var(--muted);
        font-size: 13px;
      }

      @media (max-width: 700px) {
        .stats {
          grid-template-columns: repeat(2, 1fr);
        }
      }
    `,
  ],
})
export class DashboardComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly dashboard = inject(DashboardService);
  private readonly coevaluations = inject(CoevaluationService);
  private readonly teacher = inject(TeacherService);

  readonly user = this.auth.user;
  readonly role = this.auth.role;
  readonly student = signal<StudentDashboard | null>(null);
  readonly admin = signal<AdminDashboard | null>(null);
  readonly hasPending = computed(() => {
    const d = this.student();
    return this.rounds().length > 0 || (!!d && (d.received_applications.length > 0 || d.pending_sent > 0 || d.profile_missing.length > 0));
  });
  readonly missingText = computed(() => (this.student()?.profile_missing ?? []).join(' ni '));
  /** Secciones activas sin alumnos, o con alumnos pero ninguno con grupo. */
  readonly attention = computed(() =>
    (this.admin()?.sections ?? []).filter((s) => s.students_count === 0 || s.students_with_group === 0),
  );
  readonly rounds = signal<MyRound[]>([]);
  readonly sections = signal<Section[]>([]);
  readonly activeSections = computed(() => this.sections().filter((s) => s.is_active));

  ngOnInit(): void {
    const role = this.role();
    if (role === 'student') {
      this.dashboard.student().subscribe({ next: (r) => this.student.set(r.data), error: () => undefined });
      this.coevaluations.myRounds().subscribe({ next: (r) => this.rounds.set(r.data), error: () => undefined });
    } else if (role === 'teacher') {
      this.teacher.getSections().subscribe({ next: (r) => this.sections.set(r.data), error: () => undefined });
    } else if (role === 'admin') {
      this.dashboard.admin().subscribe({ next: (r) => this.admin.set(r.data), error: () => undefined });
    }
  }
}
