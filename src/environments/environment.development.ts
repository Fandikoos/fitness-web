// Relativa también en desarrollo: `ng serve` reenvía /api/* a http://localhost:8080 (proxy.conf.json),
// igual que hará el proxy en producción. Ver notes/docker-produccion.md.
const baseUrl = '/api/workout-service/';
export const environment = {
    production: false,
    apiUrl: baseUrl,
    exerciseTemplatesUrl: baseUrl + 'exercise-templates',
    routinesUrl: baseUrl + 'routines',
    programUrl: baseUrl + 'programs',
    workoutSessionsUrl: baseUrl + 'workout-sessions',
    authUrl: baseUrl + 'auth',
    measureUrl: baseUrl + 'measures',
};
