import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { RegisterRequest } from '../../../shared/interfaces/auth.interface';
import { passwordsMatchValidator } from '../../../shared/validators/passwords-match.validator';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);

  submitting = signal(false);

  // Mismas reglas que RegisterRequest del backend (@Email, @Size...), para avisar antes de enviar
  form = this.fb.nonNullable.group(
    {
      displayName: ['', [Validators.required, Validators.maxLength(255)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
      confirmPassword: ['', Validators.required],
      inviteCode: ['', [Validators.required, Validators.maxLength(255)]],
    },
    // Segundo argumento de group(): opciones del GRUPO. Aquí va el validador que compara dos campos
    { validators: passwordsMatchValidator },
  );

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    // confirmPassword solo existe en el front: el backend no lo espera, así que no se envía
    const { displayName, email, password, inviteCode } = this.form.getRawValue();
    // trim(): al copiar y pegar el código es fácil arrastrar un espacio, y el backend compara exacto
    const request: RegisterRequest = { displayName, email, password, inviteCode: inviteCode.trim() };

    this.submitting.set(true);
    this.authService
      .register(request)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        // register() ya ha hecho el login automático: hay sesión iniciada
        next: () => {
          this.toastService.success(`¡Hola, ${displayName}! Tu cuenta se ha creado correctamente`);
          this.router.navigateByUrl('/');
        },
      });
  }
}
