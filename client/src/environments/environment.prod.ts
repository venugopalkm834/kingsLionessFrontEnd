// Production build (used by `npm run build`, i.e. when you push and the host builds the site).
// The API is reached through the website address: https://kingslioness.com/api/... (the website host forwards /api/* and /uploads/* to the API, see render.yaml).
export const environment = { api: 'https://kingslioness.com/api', fileBase: 'https://kingslioness.com' };
