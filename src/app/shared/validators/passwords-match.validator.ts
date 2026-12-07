import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Validador de GRUPO: comprueba que "password" y "confirmPassword" coinciden.
 *
 * Va en el FormGroup y no en un control porque necesita ver DOS campos a la vez.
 * Angular lo vuelve a ejecutar cada vez que cambia cualquier campo del grupo, así que
 * también detecta el caso "repito la contraseña y luego cambio la primera".
 *
 * Si no coinciden, el error queda en el GRUPO (form.errors), no en confirmPassword.
 */
export const passwordsMatchValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
    const password = group.get('password')?.value;
    const confirmPassword = group.get('confirmPassword')?.value;

    // Si aún no ha escrito la repetición, no hay nada que comparar (de eso ya avisa "required")
    if (!confirmPassword) {
        return null;
    }

    // null = válido; un objeto = la "clave" del error, que la plantilla consulta con hasError()
    return password === confirmPassword ? null : { passwordsMismatch: true };
};
