import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { CreateRoutineStateService } from '../../../core/services/create-routine-state.service';

interface NavbarOption {
  label: string;
  route: string;
  exact: boolean;
}

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavbarComponent {

  private router = inject(Router);
  private createRoutineState = inject(CreateRoutineStateService);
  private authService = inject(AuthService);
  private document = inject(DOCUMENT);

  // Usuario de la sesión (o null). Es la signal computed del servicio: al hacer login o logout
  // cambia y el navbar se repinta solo, sin que este componente tenga que enterarse de nada
  readonly currentUser = this.authService.currentUser;

  // Inicial del nombre para el avatar ("josé" → "J")
  readonly initial = computed(() => this.currentUser()?.displayName.charAt(0).toUpperCase() ?? '');

  readonly navbarOptions: NavbarOption[] = [
    { label: 'Hoy', route: '/', exact: true },
    { label: 'Programas', route: '/programs', exact: false },
    { label: 'Historial', route: '/workout-sessions', exact: false },
    { label: 'Progreso', route: '/progress', exact: false },
  ];

  startNewProgram(): void {
    this.createRoutineState.reset();
    this.router.navigate(['/routines/create/step-1']);
  }

  // Los dropdown de DaisyUI se muestran mientras algo de dentro tiene el foco (:focus-within).
  // Al pulsar una opción la navbar no se destruye y el foco sigue dentro, así que el menú
  // se quedaría abierto en la página nueva: quitar el foco lo cierra
  closeMenu(): void {
    (this.document.activeElement as HTMLElement | null)?.blur();
  }

  logout(): void {
    // El servicio borra el token (signal + localStorage) y navega a /login
    this.authService.logout();
  }
}
