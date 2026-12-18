---
name: angular-auth
description: Úsala al crear rutas, páginas o servicios que llamen al API en fitness-web, o al tocar autenticación (AuthService, authInterceptor, errorInterceptor, authGuard, guestGuard, login, registro, JWT, roles). Explica qué pieza resuelve cada cosa (token, rutas protegidas, 401/403) para no duplicarla en componentes o servicios, y los errores típicos que hay que evitar.
---

# Autenticación en fitness-web

La autenticación ya está resuelta en **cuatro piezas**. Una página o un servicio nuevo no tiene que
hacer nada de autenticación: solo colgar de la ruta correcta y usar `HttpClient` normal.

| Pieza | Fichero | Qué resuelve |
|---|---|---|
| `AuthService` | `core/services/auth.service.ts` | Estado de la sesión (token, usuario), login, registro, logout |
| `authInterceptor` | `core/interceptors/auth.interceptor.ts` | Añade `Authorization: Bearer <token>` a las peticiones al API |
| `errorInterceptor` | `core/interceptors/error.interceptor.ts` | 401 → logout y `/login?returnUrl`; resto de errores → toast |
| `authGuard` / `guestGuard` | `core/guards/` | Rutas solo con sesión / solo sin sesión (`canMatch`) |

Utilidades: `shared/utils/jwt.ts` (leer el payload, `isJwtExpired`) y `shared/interfaces/auth.interface.ts`.
Explicaciones largas: `notes/auth-token-storage.md`, `notes/route-guards.md`, `notes/http-interceptors.md`.

## Receta: página nueva que llama al API

1. **Ruta:** si es una feature nueva, añade su prefijo en `app.routes.ts` **con `canMatch: [authGuard]`**.
   Si cuelga de un prefijo que ya existe (`programs`, `routines`, `workout-sessions`), ya está protegida:
   en su `<feature>.routes.ts` no hace falta repetir el guard.
2. **Servicio:** `inject(HttpClient)` y la URL de `environment` (`environment.xxxUrl`, que empieza por `apiUrl`).
   Sin cabeceras ni `catchError`.
3. **Componente:** `rxResource` para las GET y `.subscribe({ next })` para POST/PUT/DELETE, tratando
   solo el éxito. Si necesita al usuario, lee `authService.currentUser()`.

```ts
// app.routes.ts — feature nueva, protegida
{
    path: 'stats',
    canMatch: [authGuard],
    loadChildren: () => import('./features/stats/stats.routes'),
},
```

```ts
// core/services/stats.service.ts — sin token ni gestión de errores: lo hacen los interceptores
@Service()
export class StatsService {
  private http = inject(HttpClient);
  private url = environment.statsUrl; // = baseUrl + 'stats', en environment.ts y environment.development.ts

  getMonthly(): Observable<MonthlyStats> {
    return this.http.get<MonthlyStats>(`${this.url}/monthly`);
  }
}
```

---

## Reglas

### A1 · `AuthService`: el token es la única fuente de verdad

- `_token` (signal privada) es el estado; `token` es su versión de solo lectura y `currentUser` es un
  `computed` derivado del token. No hay más estado de sesión: **no guardes el usuario en otra signal,
  servicio o `localStorage`**.
- Signal y `localStorage` se escriben siempre juntos, y solo desde `saveToken`/`clearToken`
  (la signal primero). Ningún otro sitio lee o escribe la clave `fitness.accessToken`.
- `isTokenValid()` es un **método, no un `computed`**, a propósito: depende de `Date.now()`, que no es una
  signal, así que un `computed` se quedaría con el primer resultado y nunca se enteraría de que el token ha
  caducado. Se llama en el momento de decidir (guards). No lo conviertas en `computed` ni lo uses en
  una plantilla esperando que se actualice solo.
- Para saber si hay sesión en una plantilla (p. ej. el navbar), usa `currentUser()`. Si el token caduca
  con la página abierta, la siguiente petición devuelve 401 y el `errorInterceptor` cierra la sesión.
- `login()` y `register()` devuelven Observables fríos: sin `subscribe()` no se hace la petición.
  `register()` encadena el login con `switchMap`; no hagas un segundo login en el componente.

### A2 · El token lo pone el interceptor, y solo hacia nuestro API

- `authInterceptor` añade la cabecera **solo si la URL empieza por `environment.apiUrl`**. Así nunca se
  manda el token a un dominio de terceros.
- 🚩 Nunca poner `Authorization` a mano (`headers: { Authorization: ... }`, `setHeaders`) en un servicio
  o componente, ni leer `authService.token()` para construir peticiones.
- Una URL nueva del API va en `environment.ts` **y** `environment.development.ts`, construida desde `baseUrl`.
  Una URL escrita a mano con otro host o puerto no recibe el token (y el backend responde 401).
- Orden en `app.config.ts`: `withInterceptors([authInterceptor, errorInterceptor])`. No lo cambies.

### A3 · Rutas: protegidas por defecto

- Toda ruta va bajo `authGuard` **salvo que sea pública a propósito** (hoy solo `/login` y `/register`,
  que usan `guestGuard`). Una ruta pública nueva lleva un comentario explicando por qué.
- Se usa **`canMatch`**, no `canActivate`: en rutas lazy, `canMatch` se ejecuta antes de descargar el
  código de la página. Se pone una vez en el prefijo de `app.routes.ts`, no en cada hija.
- Los guards son funciones (`CanMatchFn`) con `inject()`, y para redirigir devuelven un `UrlTree`
  (`router.createUrlTree(...)`), nunca `router.navigate()` + `false`.
- `authGuard` guarda la URL pedida en `?returnUrl=`. El login solo acepta rutas internas
  (`safeReturnUrl()`: empieza por `/` y no por `//`) para evitar un *open redirect*. Si otra
  pantalla navega a una URL que viene de la query, aplica la misma comprobación.
- Guards de otro tipo (como `step2Guard`) protegen el flujo, no la sesión: se suman al `authGuard`
  del prefijo, no lo sustituyen.

### A4 · Errores: los trata el `errorInterceptor`, no el componente

- **401** (fuera de `/auth`) → `authService.logout(router.url)` y vuelta a `/login?returnUrl=...`, sin toast.
  Solo la primera petición fallida cierra sesión (comprueba `authService.token()`).
- **401 en `/auth`** (contraseña mala) → toast con el mensaje del backend, sin redirigir.
- **403** y resto de errores → toast con `message` (+ `errors`) del `ErrorResponse` del backend.
  Incluye el 403 del registro con código de invitación incorrecto.
- **429 en `/auth`** (más de 10 intentos por minuto desde la misma IP) → toast con el mensaje del
  backend, que ya dice cuántos segundos esperar; si llegara sin cuerpo, se usa la cabecera `Retry-After`.
  El registro gasta 2 intentos (registro + login automático).
- El interceptor **relanza siempre** el error, así que el `subscribe` del componente recibe el `error`
  y no ejecuta `next`. El componente solo trata el éxito; si necesita limpiar estado (spinner), usa
  `finalize()`.
- 🚩 Señales de alarma:
  - `if (error.status === 401)` o `router.navigate(['/login'])` en un componente o servicio.
  - Un `toastService.error(...)` en el `error:` de un `subscribe` → toast duplicado.
  - `catchError` en un servicio que muestre el error, lo cambie por otro (`throwError(() => new Error(...))`)
    o lo trague (`of([])`). **Deuda conocida:** `program.service.ts` y `routine.service.ts` todavía lo
    hacen; no copies ese patrón en servicios nuevos (y si tocas esos métodos, quítalo).

### A5 · Qué no hacer con el token y los roles

- **El front no protege nada: quien protege es el backend.** El front no puede comprobar la firma del
  JWT (no tiene el secreto), así que el payload se puede falsificar en DevTools. `roles` y `currentUser`
  sirven para **mostrar u ocultar** botones o menús, nunca como única barrera: el endpoint del API debe
  exigir el rol igualmente.
- No pongas datos sensibles en el payload del JWT (va firmado, no cifrado: cualquiera lo lee con `atob`).
  Si el backend añade un claim, actualiza `JwtPayload`, `isJwtPayload()` y `toCurrentUser()` en `jwt.ts`.
- No decodifiques el token en componentes ni servicios (`atob`, `split('.')`, `jwtDecode`): usa
  `authService.currentUser()`. La decodificación vive solo en `shared/utils/jwt.ts`.
- No guardes el token en otro sitio (cookie, `sessionStorage`, otra signal). La decisión está razonada
  en `notes/auth-token-storage.md`.
- No pintes HTML sin escapar (`[innerHTML]` con datos del usuario, `bypassSecurityTrust*`): con el token
  en `localStorage`, un XSS podría robarlo.
- `logout()` no llama al backend: un JWT no se puede invalidar, se borra en el cliente.

---

## Checklist rápido antes de terminar

- [ ] La ruta nueva cuelga de un prefijo con `canMatch: [authGuard]` (o es pública a propósito y lo dice un comentario).
- [ ] El servicio usa una URL de `environment` que empieza por `apiUrl`, sin cabeceras `Authorization` a mano.
- [ ] Ni el servicio ni el componente tratan 401/403 ni muestran toasts de error HTTP.
- [ ] Los datos del usuario salen de `authService.currentUser()`, no de decodificar el token.
- [ ] Ocultar algo por rol en el front tiene detrás una comprobación de rol en el backend.
