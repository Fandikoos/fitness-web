# Preparar el front para producción con Docker

> Tarea de Trello: *"Preparar las imágenes Docker para producción"* (parte frontend).
> La parte del backend está en `fitness-api/docs/setup-prod.md`.

Esta nota explica **qué hemos hecho para que la app Angular pueda funcionar en un servidor**,
en qué orden y por qué. Se irá completando a medida que avance la tarea.

## Índice

1. [La idea general](#1-la-idea-general)
2. [Qué es `ng build` y por qué no vale `ng serve`](#2-qué-es-ng-build-y-por-qué-no-vale-ng-serve)
3. [El Dockerfile, paso a paso](#3-el-dockerfile-paso-a-paso)
4. [`.dockerignore`: lo que no entra](#4-dockerignore-lo-que-no-entra)
5. [Nginx: el "camarero" que sirve los ficheros](#5-nginx-el-camarero-que-sirve-los-ficheros)
6. [Seguridad y salud del contenedor](#6-seguridad-y-salud-del-contenedor)
7. [Cómo probarlo en tu PC](#7-cómo-probarlo-en-tu-pc)
8. [La URL del API: relativa y con proxy](#8-la-url-del-api-relativa-y-con-proxy)
9. [Todo junto: MySQL + API + front + Caddy](#9-todo-junto-mysql--api--front--caddy)
10. [Publicar la imagen en GHCR](#10-publicar-la-imagen-en-ghcr)
11. [Lo que falta](#11-lo-que-falta)
12. [Chuleta de comandos](#12-chuleta-de-comandos)

---

## 1. La idea general

En tu PC, para ver la app haces `ng serve` y listo. En un servidor eso no sirve: queremos algo
que **se construya siempre igual**, que arranque con un solo comando y que funcione igual en tu
PC que en el servidor de Oracle. Para eso está Docker.

Tres palabras que salen todo el rato:

| Palabra | Qué es, en sencillo |
|---|---|
| **Dockerfile** | Una receta: "parte de este sistema, copia esto, ejecuta aquello". |
| **Imagen** | El resultado de seguir la receta: un paquete cerrado con todo lo necesario para que la app funcione. Se construye una vez y se puede llevar a cualquier máquina. |
| **Contenedor** | Una imagen **en marcha**. Puedes arrancar, parar y borrar contenedores sin tocar la imagen. |

El camino completo de nuestro front:

```
Tu código (src/, package.json…)
        │
        │  docker build
        ▼
┌──────────── Etapa 1: "build" ────────────┐
│ Node 26                                  │
│  npm ci       → instala dependencias     │
│  ng build     → genera ficheros estáticos│
└──────────────────────┬───────────────────┘
                       │ solo copia dist/fitness-web/browser
                       ▼
┌──────────── Etapa 2: la imagen final ────┐
│ Nginx                                    │
│  index.html + main-XXXX.js + styles.css  │
│  nginx.conf (cómo servirlos)             │
└──────────────────────┬───────────────────┘
                       │ docker run
                       ▼
          El navegador pide http://…/ y Nginx responde
```

---

## 2. Qué es `ng build` y por qué no vale `ng serve`

- **`ng serve`** es para desarrollar: compila en memoria, vigila tus ficheros y recarga el
  navegador cuando guardas. Consume bastante y no está pensado para recibir visitas de verdad.
- **`ng build`** compila **una sola vez** y deja el resultado en `dist/fitness-web/browser/`:

```
dist/fitness-web/browser/
├── index.html            ← la única página HTML
├── main-BL2327K6.js      ← tu código, optimizado y comprimido
├── chunk-3TvMm9tg.js     ← trozos que se cargan bajo demanda (las páginas lazy)
├── styles-WD5Z353G.css   ← Tailwind + DaisyUI, solo las clases que usas
└── favicon.ico
```

Son **ficheros estáticos**: ya no hace falta Node para nada. Cualquier servidor web que sepa
entregar ficheros puede servirlos. Por eso la imagen final lleva Nginx y no Node.

> **¿Qué es ese código raro en el nombre (`BL2327K6`)?** Un *hash*: una "huella" calculada a
> partir del contenido del fichero. Si cambias una línea, cambia la huella y, con ella, el nombre.
> Lo vamos a aprovechar para la caché (sección 5).

---

## 3. El Dockerfile, paso a paso

Fichero: [`Dockerfile`](../Dockerfile). Tiene **dos etapas** (*multi-stage build*).

### ¿Por qué dos etapas?

Para compilar necesitas Node y cientos de MB de `node_modules`. Para **servir** la app no necesitas
nada de eso. Con dos etapas, la primera hace el trabajo sucio y se tira; la imagen final solo
lleva el resultado.

Es como una cocina: en la cocina hay ollas, cuchillos y restos de verdura, pero al cliente solo
le llega el plato. Resultado: nuestra imagen final pesa **unos 90 MB** (Nginx + la app), y en el
servidor no hay ni código fuente ni herramientas que un atacante pueda aprovechar.

### Etapa 1: compilar

```dockerfile
FROM node:26-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx ng build
```

| Línea | Qué hace | Por qué así |
|---|---|---|
| `FROM node:26-alpine AS build` | Parte de una imagen que ya trae Node 26. | La **misma versión** que usas en local y en la CI: si compila en un sitio, compila en todos. *Alpine* es una versión de Linux muy pequeña. `AS build` le da nombre a la etapa para usarla luego. |
| `WORKDIR /app` | "Entra" en la carpeta `/app` (la crea si no existe). | Todo lo que sigue pasa ahí dentro. |
| `COPY package.json package-lock.json ./` | Copia **solo** los dos ficheros de dependencias. | Ver "el truco de la caché" abajo. |
| `RUN npm ci` | Instala exactamente lo que dice `package-lock.json`. | `npm ci` (no `npm install`) nunca actualiza versiones por su cuenta: el build es reproducible. |
| `COPY . .` | Copia el resto del proyecto. | Menos lo que excluye `.dockerignore` (sección 4). |
| `RUN npx ng build` | Compila en modo producción. | Igual que en la CI. |

#### El truco de la caché

Docker **recuerda el resultado de cada paso**. Si al volver a construir los ficheros de un paso
no han cambiado, se salta ese paso y reutiliza lo que tenía guardado.

- Si copiáramos todo de golpe y luego hiciéramos `npm ci`, **cualquier** cambio en un componente
  obligaría a reinstalar todas las dependencias (más de un minuto).
- Copiando primero solo `package.json` y `package-lock.json`, `npm ci` solo se repite cuando
  cambian las dependencias. Si tocas un `.html`, Docker reutiliza las dependencias y solo repite
  `ng build`.

### Etapa 2: la imagen final

```dockerfile
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/fitness-web/browser /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK … CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
```

| Línea | Qué hace |
|---|---|
| `FROM nginxinc/nginx-unprivileged:stable-alpine` | Empieza **de cero** con una imagen que solo trae Nginx. Todo lo de la etapa 1 se queda fuera. Por qué esta y no `nginx` a secas: sección 6. |
| `COPY nginx.conf …` | Pone nuestra configuración en lugar de la de ejemplo (sección 5). |
| `COPY --from=build …` | Coge **de la etapa 1** solo la carpeta compilada y la deja donde Nginx busca los ficheros. |
| `EXPOSE 8080` | Apunta en qué puerto escucha Nginx. Es solo informativo: no abre nada. |
| `HEALTHCHECK` | Sección 6. |

---

## 4. `.dockerignore`: lo que no entra

Fichero: [`.dockerignore`](../.dockerignore).

Al hacer `docker build .`, Docker empaqueta **toda la carpeta** (el "contexto") y se la pasa al
motor de Docker antes de empezar. Sin `.dockerignore`, eso incluiría `node_modules` (cientos de
MB), `dist`, `.git`…

Lo que excluimos y por qué:

| Qué | Por qué |
|---|---|
| `.env`, `*.env` | Secretos. Ahora no tenemos ninguno en el front, pero es una red de seguridad: con `COPY . .` acabarían dentro de la imagen y cualquiera que la descargue podría leerlos. |
| `node_modules` | Pesa mucho y la imagen instala los suyos. Además, los de tu PC son **de Windows**, y algunas piezas (el compilador de Tailwind, esbuild…) no funcionan en Linux. |
| `dist`, `.angular`, `coverage` | Resultados de compilar o testear en tu PC. La imagen genera los suyos. |
| `.git`, `.github`, `.vscode`, `.idea`, `.claude` | Herramientas de desarrollo: no pintan nada en producción. |
| `notes`, `*.md`, `Dockerfile`, `.dockerignore` | Documentación y ficheros de Docker: no se necesitan para compilar. |

> `.gitignore` y `.dockerignore` no tienen nada que ver entre sí: que git ignore algo **no**
> impide que Docker lo copie. Hay que ponerlo en los dos.

---

## 5. Nginx: el "camarero" que sirve los ficheros

Fichero: [`nginx.conf`](../nginx.conf).

Nginx es un servidor web muy ligero y muy usado. Su trabajo aquí es sencillo: el navegador pide
un fichero (`/main-BL2327K6.js`) y Nginx lo entrega. Pero hay dos detalles que una SPA necesita.

### 5.1 El fallback de SPA (el 404 al recargar)

Angular es una **SPA** (*Single Page Application*): solo hay **un** `index.html`. Cuando vas a
`/programs` desde el menú, no se pide ninguna página nueva al servidor: es el router de Angular,
dentro del navegador, quien cambia lo que ves.

El problema aparece al **recargar** en `/programs` (o al abrir un enlace directo):

```
Navegador: "dame /programs"
Nginx:     busca un fichero llamado "programs"… no existe → 404 ❌
```

La solución es una línea:

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

Se lee así: *"intenta servir el fichero que piden (`$uri`); si no, una carpeta con ese nombre
(`$uri/`); y si tampoco existe, sirve `index.html`"*. Entonces Angular arranca, mira la URL
(`/programs`) y muestra la página correcta. ✅

> Nginx **no le dice nada a Angular** ni sabe qué es un router: solo entrega `index.html`.
> Es Angular quien, al arrancar, lee la URL de la barra y decide qué componente pintar.

#### Ejemplo: un usuario de principio a fin

La clave es distinguir **cuándo se pide algo al servidor** (ahí trabaja Nginx) y **cuándo todo
pasa dentro del navegador** (ahí trabaja solo el router de Angular).

**1. Primer acceso: entra en `https://tuapp/`**

```
Navegador → Nginx:  "dame /"
Nginx:              "/" es la carpeta raíz → sirve index.html (existe, no hace falta fallback)
Navegador:          carga index.html → descarga main-XXXX.js → arranca Angular
Angular:            ruta '' = dashboard, protegida por authGuard
authGuard:          no hay token → redirige a /login?returnUrl=%2F
Router:             pinta LoginComponent en el <router-outlet>
```

La redirección al login **no la hace Nginx**: la hace el `authGuard`, dentro del navegador,
sin pedir nada al servidor.

**2. Hace login y luego va a programas**

```
LoginComponent:  login correcto → guarda el token en localStorage → navega a returnUrl ("/")
Router:          cambia la URL de la barra (sin recargar) y pinta el dashboard
Usuario:         pulsa "Programas" en el menú
Router:          cambia la URL a /programs (sin recargar) y pinta ProgramsComponent
Navegador → Nginx:  "dame chunk-XXXX.js"   ← solo si la página es lazy y aún no se había descargado
```

**Nginx no se entera de que has cambiado de página.** Como mucho le piden el JS de la página
nueva, y eso es servir un fichero normal, no una ruta.

**3. Pulsa F5 estando en `/programs`**

```
Navegador → Nginx:  "dame /programs"
Nginx:              ¿existe el fichero "programs"? No. ¿Y la carpeta "programs/"? Tampoco.
                    → fallback: sirve index.html   ← esto es el try_files
Navegador:          carga index.html → JS (desde la caché, sección 5.2) → arranca Angular DE CERO
AuthService:        lee el token de localStorage → hay sesión
Router:             lee la URL (/programs) → authGuard deja pasar → pinta ProgramsComponent
```

Sin el `try_files`, en este paso Nginx habría respondido **404** y Angular ni llegaría a arrancar.

**4. Consecuencia del F5: Angular empieza de cero**

Recargar es como abrir la app por primera vez en esa URL: **todo lo que estaba en memoria se
pierde** (signals, estado de los servicios…). Solo sobrevive lo que está guardado en el navegador.

| Qué | ¿Sobrevive al F5? | Por qué |
|---|---|---|
| La sesión | ✅ Sí | El token está en `localStorage`; `AuthService` lo vuelve a leer al arrancar. |
| El wizard de rutinas a medias | ❌ No | `CreateRoutineStateService` solo vive en memoria. Si recargas en el paso 2, el `step2Guard` ve que no hay `programId` y te devuelve al paso 1. |

Esto pasa igual con `ng serve`: el servidor de desarrollo de Angular ya hace por dentro el mismo
fallback, por eso en local nunca has visto el 404 al recargar. Nginx solo replica ese
comportamiento en producción.

### 5.2 La caché: qué puede guardar el navegador y qué no

Para que la app cargue rápido, el navegador guarda ficheros (caché) y no los vuelve a descargar.
Esto lo controla la cabecera `Cache-Control` que manda Nginx. Hay dos tipos de ficheros:

**Los JS y CSS (con hash en el nombre) → caché de un año.**
`main-BL2327K6.js` **nunca** va a cambiar: si cambias el código, el nuevo se llamará
`main-OTROHASH.js`. Así que el navegador puede guardarlo para siempre sin miedo.

```nginx
location ~* \.(?:js|css)$ {
    add_header Cache-Control "public, max-age=31536000, immutable";
    try_files $uri =404;
}
```

- `max-age=31536000`: un año, en segundos.
- `immutable`: "ni siquiera preguntes si ha cambiado".
- `try_files $uri =404`: si piden un JS que no existe, se responde 404 de verdad. Si aquí
  devolviéramos `index.html` (como en el fallback), el navegador intentaría ejecutar HTML como
  si fuera JavaScript y daría un error muy confuso.

**`index.html` → sin caché.**
Es el fichero que dice *"carga `main-BL2327K6.js`"*. Si el navegador lo guardara, después de
desplegar una versión nueva seguiría pidiendo los JS antiguos y **tus usuarios nunca verían los
cambios** (o la app se rompería porque esos ficheros ya no existen).

```nginx
location = /index.html {
    add_header Cache-Control "no-cache";
}
```

`no-cache` **no** significa "no guardes": significa "puedes guardarlo, pero pregunta siempre
al servidor si ha cambiado antes de usarlo". Si no ha cambiado, el servidor responde "sigue igual"
sin reenviarlo, así que es casi gratis.

Resultado al desplegar una versión nueva:

```
1. El usuario abre la app → pide index.html (siempre pregunta) → recibe el nuevo
2. El nuevo index.html dice "carga main-NUEVO.js" → no está en caché → lo descarga
3. Los JS que no han cambiado mantienen su nombre → salen de la caché, sin descargar nada
```

> El fallback de la 5.1 también acaba en `index.html`, así que `/programs` tampoco se cachea.

### 5.3 Otros detalles

- **`gzip on`**: Nginx comprime los ficheros de texto antes de enviarlos. Un JS suele viajar
  ocupando 3 o 4 veces menos. El navegador los descomprime solo.
- **`server_tokens off`**: Nginx no dice qué versión es. Si un día una versión tiene un fallo
  conocido, no le ponemos fácil a nadie saber si la nuestra es vulnerable.

---

## 6. Seguridad y salud del contenedor

### Sin root

Por defecto, lo que corre dentro de un contenedor lo hace como **root** (el administrador).
Si alguien encontrara un fallo en Nginx, tendría permisos de administrador dentro del contenedor.
La regla es dar a cada programa **solo los permisos que necesita** (*mínimo privilegio*), igual
que en el backend.

Por eso usamos **`nginxinc/nginx-unprivileged`**, la variante oficial de Nginx que ya viene
preparada para correr con un usuario normal (`nginx`).

**¿Y por qué el puerto 8080 y no el 80?** En Linux, los puertos por debajo del 1024 solo puede
abrirlos root. Sin root, Nginx escucha en el 8080. No importa: desde fuera nadie entra
directamente a este contenedor, entrará a través del proxy (Caddy), que es quien estará en el
80/443 y le pasará las peticiones al 8080.

### `HEALTHCHECK`: ¿la app responde de verdad?

Que un contenedor esté "en marcha" no significa que funcione. Con `HEALTHCHECK`, Docker hace una
petición cada 30 segundos y marca el contenedor como `healthy` (sano) o `unhealthy` (enfermo).
Se ve en `docker ps`, y Docker Compose puede esperar a que esté sano antes de arrancar lo que
dependa de él.

```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
```

- `wget --spider`: pregunta si la página existe, sin descargarla.
- `--retries=3`: hacen falta 3 fallos seguidos para marcarlo como enfermo (un fallo suelto no cuenta).
- `|| exit 1`: Docker solo entiende `0` (bien) o `1` (mal).

### Servidor ARM

El servidor gratuito de Oracle usa procesadores **ARM**, distintos de los de tu PC (x86). Una
imagen preparada solo para x86 no arranca en ARM. Las dos imágenes que usamos (`node` y
`nginx-unprivileged`) existen para los dos tipos, así que al construir la imagen **en el propio
servidor** Docker elegirá la correcta automáticamente.

---

## 7. Cómo probarlo en tu PC

```bash
# Construir la imagen (desde fitness-web/)
docker build -t fitness-web:prod .

# Arrancar un contenedor: el 4300 de tu PC → el 8080 del contenedor
docker run --rm -d --name fitness-web-test -p 4300:8080 fitness-web:prod
```

Comprobaciones (las hicimos al crear la imagen y todas pasan):

| Qué comprobar | Cómo | Resultado esperado |
|---|---|---|
| La app carga | Abrir `http://localhost:4300/` | Se ve la app |
| Fallback de SPA | Ir a `http://localhost:4300/programs` y recargar | No da 404 |
| Caché de `index.html` | `curl -I http://localhost:4300/` | `Cache-Control: no-cache` |
| Caché de los JS | `curl -I http://localhost:4300/main-XXXX.js` | `Cache-Control: public, max-age=31536000, immutable` |
| JS que no existe | `curl -I http://localhost:4300/chunk-NOEXISTE.js` | `404` |
| No corre como root | `docker exec fitness-web-test whoami` | `nginx` |
| Está sano | `docker ps` | `(healthy)` |

```bash
# Pararlo (con --rm se borra solo al pararlo)
docker stop fitness-web-test
```

> Ojo: este contenedor **solo** sirve el front. Las llamadas al API (`/api/...`) no funcionan
> aquí porque no hay nadie que las lleve al backend: Nginx las trata como una ruta más y devuelve
> `index.html`. Para eso hace falta el proxy (secciones 8 y 9).

---

## 8. La URL del API: relativa y con proxy

Ficheros: [`environment.ts`](../src/environments/environment.ts),
[`environment.development.ts`](../src/environments/environment.development.ts),
[`proxy.conf.json`](../proxy.conf.json) y `angular.json` (`serve.options.proxyConfig`).

### El problema

Antes, los dos `environment` decían:

```ts
const baseUrl = 'http://localhost:8080/api/workout-service/';
```

`localhost` significa **"esta misma máquina"**, y quien hace la petición es **el navegador**, no
el servidor. En tu PC funciona porque el backend está en tu PC. Pero cuando tu amigo abra la app
en su móvil, su navegador buscará el API en **su móvil**, donde no hay nada. ❌

Además, aunque pusiéramos la dirección real del servidor (`https://tuapp.duckdns.org:8080/...`),
el front y el API estarían en **orígenes distintos** (cambia el puerto), y el navegador exigiría
CORS para cada petición.

> **Origen** = protocolo + dominio + puerto. `https://tuapp.org` y `https://tuapp.org:8080`
> son orígenes distintos. Si una página llama a un origen distinto del suyo, el navegador pide
> permiso al servidor antes (eso es **CORS**).

### La solución: mismo dominio y URL relativa

En producción habrá un **proxy** (Caddy) en la puerta del servidor que reparte las peticiones
según cómo empiece la URL:

```
                          ┌──────────── servidor ────────────┐
Navegador                 │                                  │
https://tuapp/programs ───┼─▶ Caddy ──▶ front (Nginx :8080)  │  todo lo demás
https://tuapp/api/... ────┼─▶ Caddy ──▶ API (Spring :8080)   │  lo que empieza por /api
                          └──────────────────────────────────┘
```

Para el navegador **todo viene del mismo sitio** (`https://tuapp`), así que:

- La URL del API puede ser **relativa**: `/api/workout-service/`. El navegador la completa con
  el dominio en el que está la página, sea cual sea (`localhost`, `tuapp.duckdns.org`…).
- **No hace falta CORS**: es el mismo origen.

```ts
const baseUrl = '/api/workout-service/';
```

> El `authInterceptor` sigue funcionando igual: añade el token si la URL empieza por
> `environment.apiUrl`, ahora `/api/workout-service/`. Una URL de otra web (`https://...`) no
> empieza así, así que el token nunca se le manda.

### ¿Y en desarrollo? El proxy de `ng serve`

Con una URL relativa, en local el navegador pediría `http://localhost:4200/api/...`, es decir, al
servidor de Angular, que no sabe nada del API. Para que funcione igual que en producción,
`ng serve` hace también de proxy:

```json
// proxy.conf.json
{
  "/api": {
    "target": "http://localhost:8080",
    "secure": false
  }
}
```

*"Todo lo que empiece por `/api`, reenvíalo al backend en el 8080"*. Se activa en `angular.json`
(`"proxyConfig": "proxy.conf.json"`), así que `ng serve` lo usa siempre sin hacer nada más.

```
Desarrollo:   navegador → localhost:4200 (ng serve) ──/api──▶ localhost:8080 (backend)
Producción:   navegador → tuapp (Caddy)            ──/api──▶ API (contenedor)
```

**Ventajas:** el código es igual en los dos entornos, en desarrollo tampoco hay CORS y, si
algo de rutas falla, lo verás ya en local y no al desplegar.

> El `proxy.conf.json` **solo** lo usa `ng serve`. En la imagen de producción no pinta nada:
> allí el reparto lo hace Caddy.

### Cómo comprobarlo

| Qué | Cómo | Resultado esperado |
|---|---|---|
| El build ya no lleva `localhost:8080` | `ng build` y buscar `localhost:8080` en `dist/` | No aparece |
| El proxy reenvía `/api` | Con `ng serve`, abrir DevTools → *Network* | Las peticiones van a `localhost:4200/api/...` y responden con datos del backend |
| Sin errores de CORS | Consola de DevTools | Nada en rojo sobre CORS |

> Si el backend está apagado, las peticiones a `/api` dan **502** (el proxy no tiene a quién
> reenviarlas) en vez de un error de CORS.

---

## 9. Todo junto: MySQL + API + front + Caddy

El "stack" completo vive en el repo del backend, en `fitness-api/workout-service/compose.prod.yaml`,
porque es el mismo fichero que se usará en el servidor. Allí está explicado a fondo
(`fitness-api/docs/setup-prod.md` § 8); aquí va lo que importa desde el punto de vista del front.

### Qué es Caddy

Caddy es **el portero del servidor**: lo único que se ve desde fuera. Mira cada petición y se la
pasa a quien corresponda:

```
http://localhost/programs              → Caddy → "no empieza por /api" → web (Nginx, el front)
http://localhost/api/workout-service/… → Caddy → "empieza por /api"    → api (Spring)
```

Hace falta por dos razones:

1. **Un solo origen.** El navegador ve todo en el mismo sitio, así que no hay CORS y la URL
   relativa del front funciona.
2. **HTTPS.** En el servidor, Caddy pide y renueva el certificado él solo (ver abajo). Ni Nginx
   ni Spring tienen que preocuparse de eso.

Ojo, hay **dos "repartidores"** según el entorno, y hacen el mismo trabajo:

| | Quién reparte `/api` | Dónde |
|---|---|---|
| Desarrollo | `ng serve` (con `proxy.conf.json`) | Tu PC, `localhost:4200` |
| Producción | Caddy | El servidor (y tu PC, al probar `compose.prod.yaml`) |

### HTTPS y el certificado

- **Qué aporta HTTPS:** con HTTP todo viaja "a la vista". En el wifi de un gimnasio, cualquiera
  en esa red podría leer la contraseña del login o el token JWT y hacerse pasar por el usuario.
  HTTPS **cifra** lo que va entre el navegador y el servidor.
- **Para qué el certificado:** cifrar no basta; hay que saber que hablas con **tu** servidor y no
  con un impostor en medio. El certificado es como el DNI del dominio, firmado por una entidad en
  la que el navegador confía. Sin él (o si no coincide), sale la pantalla roja de
  *"Tu conexión no es privada"*.
- **Lo que hace Caddy:** pide el certificado a **Let's Encrypt** (gratis y automático), lo
  **renueva solo** antes de que caduque (duran 90 días) y redirige `http://` → `https://`.
- **Lo que necesita:** un **dominio** que apunte al servidor (a una IP suelta no se le da
  certificado) y los **puertos 80 y 443 abiertos**, porque Let's Encrypt comprueba por ahí que el
  dominio es tuyo.

> Al probar con `SITE_ADDRESS=localhost`, el navegador avisa: Let's Encrypt no da certificados
> para `localhost` (no es de nadie), así que Caddy se fabrica uno propio que el navegador no reconoce.

### "Producción" en tu PC no es la producción real

Con `compose.prod.yaml` usas la **configuración** de producción, pero en tu PC. La producción
real será lo mismo corriendo en el servidor, con tu dominio. Y es **otra base de datos**:

| | Desarrollo (`compose.yaml`) | Prod en local (`compose.prod.yaml`) |
|---|---|---|
| Contenedor de MySQL | `workout-service-mysql-1` | `workout-prod-mysql-1` |
| Tablas | Las mismas (mismas migraciones) | Las mismas |
| Datos | Los de desarrollo; se pierden con `down` | Solo lo creado en `http://localhost`; se guardan en el volumen (sobreviven a `down`) |
| Puerto de MySQL | `3307` (IntelliJ conecta) | Ninguno |

Para mirarla, como MySQL no publica puerto, se entra en el contenedor (desde `fitness-api/workout-service`):

```bash
docker compose -f compose.prod.yaml -f compose.build.yaml exec mysql mysql -u workout -p --default-character-set=utf8mb4 workout_db
# contraseña: WORKOUT_DB_PASSWORD del .env
```

`--default-character-set=utf8mb4` hace que las tildes se vean bien en la terminal de Windows.

### Cómo se monta

```
Navegador
   │  http://localhost   (en el servidor: https://tuapp.duckdns.org)
   ▼
 Caddy  ← la única puerta abierta (puertos 80 y 443)
   ├── /api/*  ─────────▶  api  (Spring, 8080)  ──▶  mysql
   └── todo lo demás ───▶  web  (nuestra imagen Nginx, 8080)
```

- En el PC, el servicio `web` se construye con **nuestro Dockerfile**: `compose.build.yaml` le dice a Compose que use `../../fitness-web`
  como carpeta de build. Por eso los dos repos tienen que estar clonados uno al lado del otro.
- Ni `web` ni `api` publican puertos: solo se llega a ellos a través de Caddy.
- Como todo sale por `http://localhost`, la URL relativa `/api/workout-service/` del front
  llega al API sin CORS. Es justo lo que preparamos en la sección 8.

### Cómo arrancarlo

```bash
cd ../fitness-api/workout-service
docker compose -f compose.prod.yaml -f compose.build.yaml up -d --build --wait
# → http://localhost
docker compose -f compose.prod.yaml -f compose.build.yaml down      # pararlo (los datos de MySQL se quedan)
```

> Si cambias algo del front, el mismo `up -d --build` reconstruye su imagen.

> **¿Por qué dos ficheros?** `compose.prod.yaml` es el del servidor, y allí las imágenes ya no
> se construyen: se descargan de GHCR (sección 10). Esas imágenes son para ARM (el servidor) y tu
> PC es x86, así que en el PC no sirven. `compose.build.yaml` añade lo que falta para construirlas
> en tu PC (`build:`). Con dos `-f`, Compose junta los dos ficheros, y el segundo manda.
>
> Para no escribirlo siempre, en PowerShell: `$env:COMPOSE_FILE="compose.prod.yaml;compose.build.yaml"`,
> y desde ahí `docker compose up -d --build` a secas en esa terminal.

### Un bug que salió al probar con HTTPS

Con HTTPS, el API rechazaba **todos** los POST de la app con `403`, aunque front y API estaban en
el mismo dominio. Caddy recibe la petición por HTTPS pero se la pasa al API por HTTP, y Spring
creía que el navegador (que dice `Origin: https://...`) venía de otro sitio. Se arregló en el
backend haciendo que Spring lea las cabeceras `X-Forwarded-*` que añade Caddy
(`server.forward-headers-strategy=native`). Es un buen ejemplo de por qué conviene probar el
stack completo en local antes de subirlo: en `ng serve` esto no pasa nunca.

### Lo que se comprobó

| Qué | Resultado |
|---|---|
| Servicios | `mysql`, `api` y `web` `healthy`; `caddy` `Up` (su imagen no trae healthcheck) |
| `http://localhost/` y F5 en `/programs` | `200`, carga el front |
| Recorrido registro → login → programa → rutina → sesión de hoy (HTTP y HTTPS) | `201` en todo |
| Petición desde otra web (`Origin: https://evil.example`) | `403` |
| `localhost:8080` directo | No conecta (el API no está publicado) |
| `/swagger-ui.html` | Devuelve el front, no Swagger |

---

## 10. Publicar la imagen en GHCR

### El problema

En el primer despliegue, el servidor **construía** las imágenes (`docker compose build`). Eso es
lento, gasta la CPU que también sirve la app, y no dice qué versión exacta está desplegada.

### La idea: un almacén de imágenes

Un **registro de imágenes** es un almacén de imágenes Docker: alguien las sube y otros las
descargan. **GHCR** (GitHub Container Registry, `ghcr.io`) es el de GitHub, gratis para imágenes
públicas. El reparto de trabajo queda así:

```
merge a main ─▶ GitHub Actions: tests ─▶ construye la imagen ─▶ la sube a ghcr.io
                                                                       │
servidor: docker compose pull  ◀────────────────────────────────────────┘ (solo descarga)
```

**Construir** es cosa de la CI; el servidor solo **despliega**.

### Nombre y tags

```
ghcr.io/fandikoos/fitness-web:sha-1a2b3c4
└─┬───┘ └──┬────┘ └───┬─────┘ └───┬─────┘
registro  usuario   imagen     tag (etiqueta)
```

- El nombre va **en minúsculas**: los registros no admiten mayúsculas (el usuario es `Fandikoos`).
- Cada imagen sale con **dos tags**:
  - `sha-1a2b3c4`: los 7 primeros caracteres del commit. Dice **exactamente** qué código hay
    dentro. Es el que se despliega, y para volver atrás basta con desplegar el anterior.
  - `latest`: siempre la última de `main`. Es cómodo, pero no dice qué versión es.

### Cómo está montado (`.github/workflows/ci.yml`)

El workflow de CI tiene un segundo job, `publish`:

| Pieza | Qué hace y por qué |
|---|---|
| `needs: build-and-test` | Solo se ejecuta si el build y los tests pasan. |
| `if: github.event_name == 'push' && …main` | Solo tras un merge a `main`, nunca en un PR (el código de un PR aún no está revisado). |
| `runs-on: ubuntu-24.04-arm` | Máquina ARM de GitHub, gratis en repos públicos. Construye para ARM (el servidor) directamente; desde una máquina x86 habría que emular ARM, que es varias veces más lento. |
| `permissions: packages: write` | El `GITHUB_TOKEN` (un token que GitHub crea para cada ejecución y que caduca al terminar) puede subir imágenes. **No hay que crear ningún secreto.** |
| `docker/login-action` | Inicia sesión en `ghcr.io` con ese token. |
| `docker/metadata-action` | Calcula los tags (`sha-…` y `latest`) y añade etiquetas con el repo y el commit de origen. |
| `docker/build-push-action` | Construye con nuestro `Dockerfile` y sube la imagen. La caché `type=gha` reutiliza capas: si `package-lock.json` no cambia, `npm ci` no se repite. |
| `concurrency: publish` | Si se mergean dos PRs seguidos, se publican uno detrás de otro, así `latest` nunca apunta a una versión anterior. |

### Cómo comprobarlo

- Tras un merge, en la pestaña **Actions**: `build-and-test` y después `publish`, los dos en verde.
- En GitHub → tu perfil → **Packages** aparece `fitness-web` con sus tags. La primera vez hay que
  hacerlo **público** (*Package settings → Change visibility*) para que el servidor lo descargue
  sin iniciar sesión.
- `docker manifest inspect ghcr.io/fandikoos/fitness-web:latest` muestra `"architecture": "arm64"`.

---

## 11. Lo que falta

- [x] Imagen del front (Dockerfile + `nginx.conf` + `.dockerignore`).
- [x] URL relativa del API y proxy de desarrollo.
- [x] Stack completo en local con Caddy.
- [x] Recorrido completo **en el navegador** (`http://localhost`): registro → programa → dashboard.
- [x] Desplegar en el servidor (`fitness-api/docs/runbook-servidor.md` § 11).
- [x] Publicar la imagen en GHCR (sección 10).
- [x] Desplegar automáticamente al hacer merge en `main`: job `deploy` + `.github/workflows/deploy.yml` (explicado en `fitness-api/docs/runbook-servidor.md` § 13).

---

## 12. Chuleta de comandos

Todos los comandos de `docker compose` se lanzan **desde `fitness-api/workout-service/`**, que es
donde están los compose. Sin `-f`, Compose usa `compose.yaml` (desarrollo); con
`-f compose.prod.yaml -f compose.build.yaml`, el stack de producción construido en tu PC.

### Desarrollo (lo del día a día)

| Qué | Comando | Dónde |
|---|---|---|
| Arrancar solo MySQL (Spring desde IntelliJ) | `docker compose up -d` | `workout-service/` |
| Arrancar MySQL + API en contenedor | `docker compose --profile app up -d` | `workout-service/` |
| Arrancar el front | `ng serve` → `http://localhost:4200` | `fitness-web/` |
| Ver estado | `docker compose ps` | `workout-service/` |
| Ver logs del API | `docker compose --profile app logs -f springboot` | `workout-service/` |
| Pausar (los datos se quedan) | `docker compose --profile app stop` | `workout-service/` |
| Reanudar lo pausado | `docker compose --profile app start` | `workout-service/` |
| Parar y borrar contenedores (**los datos de dev se pierden**) | `docker compose --profile app down` | `workout-service/` |

> Más detalle en `fitness-api/docs/setup-local.md`.

### Stack de producción en local

| Qué | Comando |
|---|---|
| Construir y arrancar todo (espera a que esté sano) | `docker compose -f compose.prod.yaml -f compose.build.yaml up -d --build --wait` |
| Ver estado | `docker compose -f compose.prod.yaml -f compose.build.yaml ps` |
| Logs de un servicio (`api`, `web`, `caddy`, `mysql`) | `docker compose -f compose.prod.yaml -f compose.build.yaml logs -f api` |
| Reconstruir solo el front tras cambiarlo | `docker compose -f compose.prod.yaml -f compose.build.yaml up -d --build web` |
| Reconstruir solo el API tras cambiarlo | `docker compose -f compose.prod.yaml -f compose.build.yaml up -d --build api` |
| Entrar en la BD | `docker compose -f compose.prod.yaml -f compose.build.yaml exec mysql mysql -u workout -p --default-character-set=utf8mb4 workout_db` |
| Probar con HTTPS (`https://localhost`) | `SITE_ADDRESS=localhost docker compose -f compose.prod.yaml -f compose.build.yaml up -d caddy` |
| Volver a HTTP | `docker compose -f compose.prod.yaml -f compose.build.yaml up -d caddy` |
| Parar y borrar contenedores (**los datos se quedan** en el volumen) | `docker compose -f compose.prod.yaml -f compose.build.yaml down` |
| ⚠️ Borrar también la BD (empezar de cero) | `docker compose -f compose.prod.yaml -f compose.build.yaml down -v` |

> `SITE_ADDRESS=localhost docker compose …` es sintaxis de Git Bash. En PowerShell:
> `$env:SITE_ADDRESS="localhost"; docker compose -f compose.prod.yaml -f compose.build.yaml up -d caddy`
> (y `Remove-Item Env:SITE_ADDRESS` para quitarla).

### Solo la imagen del front (desde `fitness-web/`)

| Qué | Comando |
|---|---|
| Construirla | `docker build -t fitness-web:prod .` |
| Arrancarla suelta en el 4300 | `docker run --rm -d --name fitness-web-test -p 4300:8080 fitness-web:prod` |
| Pararla (con `--rm` se borra sola) | `docker stop fitness-web-test` |

### Mirar y limpiar (desde cualquier carpeta)

| Qué | Comando |
|---|---|
| Todos los contenedores, también los parados | `docker ps -a` |
| Cuánto ocupa Docker (imágenes, volúmenes, caché) | `docker system df` |
| Borrar un contenedor concreto | `docker rm -f <nombre>` |
| Borrar imágenes que ya no usa nadie (las viejas tras reconstruir) | `docker image prune` |
| Borrar la caché de builds | `docker builder prune` |
| Listar volúmenes (aquí viven los datos de MySQL) | `docker volume ls` |

> ⚠️ Evita `docker system prune -a --volumes`: borra **todo** lo que no esté en marcha, incluidos
> los volúmenes, es decir, la BD de producción local.

### `stop`, `down` y `down -v`: qué se pierde

| Comando | Contenedores | Datos en desarrollo (`compose.yaml`, sin volumen) | Datos en prod local (volumen) |
|---|---|---|---|
| `stop` | Se paran, no se borran | Se quedan | Se quedan |
| `down` | Se borran | **Se pierden** | Se quedan |
| `down -v` | Se borran | **Se pierden** | **Se pierden** |
