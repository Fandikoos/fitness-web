# Imagen de PRODUCCIÓN del front. Explicación paso a paso en notes/docker-produccion.md.
#
#   docker build -t fitness-web:prod .
#   docker run --rm -p 4300:8080 fitness-web:prod     → http://localhost:4300

# === Etapa 1: compilar Angular ===
# Node 26, la misma versión que en local y en la CI (.github/workflows/ci.yml).
# Alpine = imagen base muy pequeña; aquí solo importa que compile, se descarta al terminar.
FROM node:26-alpine AS build
WORKDIR /app

# Primero solo package.json y package-lock.json: Docker guarda cada paso en caché y solo lo
# repite si cambian sus ficheros. Así `npm ci` (lo lento) solo se repite al cambiar dependencias.
COPY package.json package-lock.json ./
RUN npm ci

# Ahora el resto del código (lo que no excluye .dockerignore) y el build de producción.
COPY . .
RUN npx ng build

# === Etapa 2: servir los ficheros con Nginx ===
# Variante "unprivileged" de la imagen oficial de Nginx: corre como el usuario "nginx" y no como
# root (mismo motivo que el USER app del backend). Por eso escucha en el 8080 y no en el 80:
# sin root no se pueden abrir puertos por debajo del 1024. Publicada para amd64 y arm64.
FROM nginxinc/nginx-unprivileged:stable-alpine

# Nuestra configuración sustituye a la de ejemplo (fallback de SPA y caché).
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Solo el resultado del build: ni Node, ni node_modules, ni el código fuente llegan a esta imagen.
COPY --from=build /app/dist/fitness-web/browser /usr/share/nginx/html

# Documenta el puerto en el que escucha Nginx (no lo publica: eso lo hace `-p` o el compose).
EXPOSE 8080

# Docker comprueba cada 30 s que Nginx responde. wget viene incluido en Alpine.
# --spider: solo pregunta si existe, no descarga nada. `|| exit 1`: Docker solo entiende 0 o 1.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
