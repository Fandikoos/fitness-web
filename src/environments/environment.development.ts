const baseUrl = 'http://localhost:8080/api/workout-service/';
export const environment = {
    production: false,
    apiUrl: baseUrl,
    exerciseTemplatesUrl: baseUrl + 'exercise-templates',
    routinesUrl: baseUrl + 'routines',
    programUrl: baseUrl + 'programs',
    workoutSessionsUrl: baseUrl + 'workout-sessions',
    authUrl: baseUrl + 'auth',
};
