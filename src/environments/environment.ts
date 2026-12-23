// URL relativa: el front y el API se sirven desde el mismo dominio (el proxy reparte /api/* al API),
// así que vale para cualquier dominio y el navegador no necesita CORS. Ver notes/docker-produccion.md.
const baseUrl = '/api/workout-service/';
export const environment = {
    production: true,
    apiUrl: baseUrl,
    exerciseTemplatesUrl: baseUrl + 'exercise-templates',
    routinesUrl: baseUrl + 'routines',
    programUrl: baseUrl + 'programs',
    workoutSessionsUrl: baseUrl + 'workout-sessions',
    authUrl: baseUrl + 'auth',
    measureUrl: baseUrl + 'measures',
};
