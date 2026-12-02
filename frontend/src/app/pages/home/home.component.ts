import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth.service';
import { RoleLabelPipe } from '../../shared/role-label.pipe';

@Component({
  selector: 'app-home',
  imports: [RoleLabelPipe],
  template: `
    <main class="home">
      <section class="card">
        <h1>Grupos Académicos UTA</h1>
        <p class="note">Front básico temporal para probar <code>npm start</code>.</p>

        @if (auth.user(); as user) {
          <p class="welcome">
            Sesión iniciada como <strong>{{ user.name }}</strong> ({{ user.role | roleLabel }})
          </p>
        }

        <div class="actions">
          <button type="button" (click)="logout()">Cerrar sesión</button>
        </div>
      </section>
    </main>
  `,
  styles: `
    .home {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 1.5rem;
    }

    .card {
      width: min(100%, 32rem);
      padding: 2rem;
      border-radius: 1rem;
      background: #fff;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08);
    }

    h1 {
      margin: 0 0 0.5rem;
      font-size: 1.75rem;
    }

    .note {
      margin: 0 0 1.5rem;
      color: #5f6368;
    }

    .welcome {
      margin: 0 0 1.5rem;
    }

    .actions {
      display: flex;
      gap: 0.75rem;
    }

    button {
      padding: 0.65rem 1rem;
      border: 0;
      border-radius: 0.5rem;
      background: #1a73e8;
      color: #fff;
      font: inherit;
      cursor: pointer;
    }

    button:hover {
      background: #1765cc;
    }

    code {
      padding: 0.1rem 0.3rem;
      border-radius: 0.25rem;
      background: #f1f3f4;
    }
  `,
})
export class HomeComponent {
  readonly auth = inject(AuthService);

  logout(): void {
    this.auth.logout();
  }
}
