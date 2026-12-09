import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private authService = inject(AuthService);

  // Query param ?returnUrl=/programs → llega como input() gracias a withComponentInputBinding().
  // Lo rellenan el authGuard (página protegida sin sesión) y el errorInterceptor (sesión caducada)
  returnUrl = input<string>();

  // true mientras la petición está en curso: desactiva el botón para no enviar dos veces
  submitting = signal(false);

  // Formulario TIPADO: con nonNullable, getRawValue() es { email: string; password: string }
  // (sin "| null"), que encaja directamente con LoginRequest
  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  onSubmit(): void {
    if (this.form.invalid) {
      // Marca todos los campos como tocados para que se vean los mensajes de error
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.authService
      .login(this.form.getRawValue())
      // finalize() se ejecuta al terminar, tanto si va bien como si falla
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        // El token ya lo ha guardado el servicio; aquí solo se navega.
        // Si falla (401), el errorInterceptor ya muestra "Email o contraseña incorrectos"
        next: () => this.router.navigateByUrl(this.safeReturnUrl()),
      });
  }

  /**
   * Solo acepta rutas internas ("/programs"). Si no, alguien podría compartir un enlace
   * /login?returnUrl=https://web-falsa.com y tras entrar el usuario acabaría en otra web
   * (ataque "open redirect"). "//web-falsa.com" también es una URL externa.
   */
  private safeReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/') && !url.startsWith('//') ? url : '/';
  }
}
