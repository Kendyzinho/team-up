import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { CoevaluationService } from '../../core/coevaluation.service';
import { GroupService } from '../../core/group.service';
import { Group, MyRound, Section } from '../../core/models';
import { TeacherService } from '../../core/teacher.service';

/** Inicio: datos útiles según el rol, sin textos de relleno. */
@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink, MatButtonModule],
  template: `
    <h1 class="page-title">Inicio</h1>
    <p class="page-meta">{{ user()?.name }}</p>

    @if (role() === 'student') {
      @if (rounds().length > 0) {
        <h2>Coevaluaciones pendientes</h2>
        <div class="box">
          <table class="data">
            <tbody>
              @for (r of rounds(); track r.round_id) {
                <tr>
                  <td>{{ r.subject }}, sección {{ r.section }}</td>
                  <td class="muted">{{ r.pending.length }} compañero(s) por evaluar</td>
                  <td class="muted">cierra el {{ r.closes_at | date: 'dd-MM-yyyy' }}</td>
                  <td class="right"><a mat-flat-button routerLink="/app/coevaluation">Evaluar</a></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <h2>Mis grupos</h2>
      @if (groups().length === 0) {
        <p class="muted">Todavía no perteneces a ningún grupo.</p>
      } @else {
        <div class="box">
          <table class="data">
            <tbody>
              @for (g of groups(); track g.id) {
                <tr>
                  <td><strong>{{ g.name }}</strong></td>
                  <td>{{ g.section?.subject?.name }}</td>
                  <td class="muted">{{ g.members_count }} de {{ g.max_members }}</td>
                  <td class="right"><a mat-stroked-button [routerLink]="['/app/groups', g.id]">Ver</a></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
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
      <h2>Administración</h2>
      <div class="box">
        <table class="data">
          <tbody>
            <tr><td><a routerLink="/app/admin/subjects">Asignaturas</a></td></tr>
            <tr><td><a routerLink="/app/admin/sections">Secciones</a></td></tr>
            <tr><td><a routerLink="/app/admin/users">Usuarios</a></td></tr>
          </tbody>
        </table>
      </div>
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
    `,
  ],
})
export class DashboardComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly groupService = inject(GroupService);
  private readonly coevaluations = inject(CoevaluationService);
  private readonly teacher = inject(TeacherService);

  readonly user = this.auth.user;
  readonly role = this.auth.role;
  readonly groups = signal<Group[]>([]);
  readonly rounds = signal<MyRound[]>([]);
  readonly sections = signal<Section[]>([]);
  readonly activeSections = computed(() => this.sections().filter((s) => s.is_active));

  ngOnInit(): void {
    const role = this.role();
    if (role === 'student') {
      this.groupService.myGroups().subscribe({ next: (r) => this.groups.set(r.data), error: () => undefined });
      this.coevaluations.myRounds().subscribe({ next: (r) => this.rounds.set(r.data), error: () => undefined });
    } else if (role === 'teacher') {
      this.teacher.getSections().subscribe({ next: (r) => this.sections.set(r.data), error: () => undefined });
    }
  }
}
