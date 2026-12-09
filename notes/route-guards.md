# Guards de rutas en Angular

> Escrito para Angular 22. Usamos guards **funcionales** (`CanMatchFn`, `CanActivateFn`), que es la forma recomendada hoy; los de clase (`implements CanActivate`) son el estilo antiguo.

---

## Qué es un guard

Una función que el **router ejecuta antes de entrar en una ruta** para decidir si se puede entrar.

Puede devolver:

| Devuelve | Qué pasa |
|---|---|
| `true` | Se entra en la ruta |
| `false` | Se cancela la navegación (te quedas donde estabas) |
| `UrlTree` | Se cancela y se **redirige** a esa otra ruta |
| `Observable` / `Promise` de lo anterior | Igual, pero esperando (p. ej. a una petición HTTP) |

Casi siempre interesa `UrlTree` en vez de `false`: el usuario acaba en una página que tiene sentido (el login) en lugar de quedarse sin saber qué ha pasado.

---

## Nuestros guards (`core/guards/`)

```ts
// auth.guard.ts — solo con sesión
export const authGuard: CanMatchFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isTokenValid()) return true;

  const returnUrl = router.currentNavigation()?.extractedUrl.toString();
  return router.createUrlTree(['/login'], { queryParams: { returnUrl } });
};

// guest.guard.ts — solo SIN sesión (login, registro)
export const guestGuard: CanMatchFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  return authService.isTokenValid() ? router.createUrlTree(['/']) : true;
};
```

Se registran en `app.routes.ts`:

```ts
{ path: 'programs', canMatch: [authGuard], loadChildren: () => import('./features/program/program.routes') },
{ path: '',         canMatch: [guestGuard], loadChildren: () => import('./features/auth/auth.routes') },
```

### Detalles

- **`inject()` funciona** porque el router ejecuta el guard dentro de un contexto de inyección.
- **`router.url` no sirve para el `returnUrl`**: durante el guard la navegación aún no ha terminado, así que `router.url` es la página **anterior**. La URL pedida está en `router.currentNavigation()?.extractedUrl` (con sus query params).
- **`isTokenValid()` es un método, no un `computed`**: comprueba la caducidad en el momento, cada vez que se navega.

---

## No solo para la sesión: `step2Guard`

Un guard sirve para cualquier condición previa de una página, no solo para el login.
El paso 2 del asistente de rutinas necesita el programa elegido en el paso 1:

```ts
// features/routine/create/step-2.guard.ts
export const step2Guard: CanMatchFn = () => {
  const createRoutineState = inject(CreateRoutineStateService);
  const router = inject(Router);
  return createRoutineState.programId() !== null
    ? true
    : router.createUrlTree(['/routines/create/step-1']);
};
```

Antes esta comprobación estaba en el `ngOnInit` del componente: se creaba el componente, se pintaba
un instante y luego se redirigía. Con el guard, **el componente ni se crea** y el componente solo
se ocupa de mostrar datos. Como el guard es específico del asistente, vive junto a él en
`features/routine/create/` y no en `core/guards/`.

---

## `canActivate` vs `canMatch` vs `canActivateChild`

| Guard | Cuándo se ejecuta | Si falla... |
|---|---|---|
| `canMatch` | Al **emparejar** la URL con la ruta, antes de cargar nada | No se descarga el código lazy. Con `false`, el router prueba la **siguiente** ruta que encaje |
| `canActivate` | Cuando la ruta ya ha encajado (y su código lazy ya se ha descargado) | No se entra |
| `canActivateChild` | Antes de entrar en **cualquier hija** de la ruta | No se entra en la hija |
| `canDeactivate` | Al intentar **salir** de la ruta | Te quedas (útil para "¿descartar cambios?") |

Con rutas lazy (`loadChildren`, `loadComponent`) **`canMatch` es la mejor opción**: si no tienes sesión, el navegador ni siquiera descarga el JavaScript de `/programs`.

---

## Guards vs interceptor: se complementan

| | Guard (`authGuard`) | Interceptor (401 en `errorInterceptor`) |
|---|---|---|
| Cuándo actúa | Al **navegar** a una página | Al recibir una **respuesta** del backend |
| Qué detecta | No hay token, o ha caducado según su fecha | El backend rechaza el token (manipulado, caducado mientras estabas en la página…) |
| Resultado | `/login?returnUrl=...` | `/login?returnUrl=...` |

El guard evita la mayoría de los casos **sin hacer ninguna petición**. El interceptor cubre lo que el guard no puede saber: que el backend ya no acepta el token.

> Un guard solo protege la **interfaz**. La seguridad de verdad está en el backend: cualquiera puede saltarse un guard desde DevTools, pero sin un token válido la API responde 401.

---

## Cómo comprobarlo

- Sin sesión, escribe `/programs` → acabas en `/login?returnUrl=%2Fprograms`. Al entrar, vuelves a `/programs`.
- Con sesión, escribe `/login` → te lleva a `/`.
