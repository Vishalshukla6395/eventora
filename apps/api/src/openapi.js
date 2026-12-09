const secured = [{ bearerAuth: [] }];
const response = { '200': { description: 'Success; resource or paginated result in data' }, '401': { description: 'Session expired or missing' }, '403': { description: 'Origin or CSRF rejected' }, '404': { description: 'Resource absent or belongs to another organization' }, '409': { description: 'Conflict, duplicate or unavailable capacity' }, '422': { description: 'Invalid input, details in error.issues' } };
const operation = (summary, auth = true) => ({ summary, ...(auth ? { security: secured } : {}), responses: response });
export const openapi = {
    openapi: '3.0.3', info: { title: 'Eventora API', version: '1.0.0', description: 'REST API. Writes require exact Origin and x-csrf-token matching the eventora_csrf cookie. Fetch /auth/csrf first. Private routes also require an access JWT. See docs/API.md for request contracts.' }, servers: [{ url: '/api/v1' }],
    components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
    paths: {
        '/health': { get: operation('Database readiness', false) }, '/auth/csrf': { get: operation('Initialize CSRF cookie', false) },
        '/auth/signup': { post: operation('Create organization and session', false) }, '/auth/login': { post: operation('Sign in', false) }, '/auth/refresh': { post: operation('Rotate refresh token', false) }, '/auth/logout': { post: operation('Revoke session', false) }, '/auth/me': { get: operation('Current organization') },
        '/organizations/me': { put: operation('Update organization profile') }, '/dashboard': { get: operation('Organization statistics and 30-day trend') },
        '/events': { get: operation('Paginated organization events'), post: operation('Create draft') },
        '/events/{eventId}': { parameters: [{ name: 'eventId', in: 'path', required: true, schema: { type: 'string' } }], get: operation('Event configuration and tickets'), put: operation('Save using revision and input'), delete: operation('Delete event without participants') },
        '/events/{eventId}/actions': { post: operation('Publish, unpublish, open, close or cancel') }, '/events/{eventId}/analytics': { get: operation('Event statistics') },
        '/events/{eventId}/tickets': { post: operation('Create free ticket category') }, '/events/{eventId}/tickets/{ticketId}': { put: operation('Edit category'), delete: operation('Delete unused category') },
        '/events/{eventId}/participants': { get: operation('Search, filter, sort and paginate participants') }, '/events/{eventId}/participants/export': { get: operation('Stream filtered CSV') }, '/events/{eventId}/participants/{participantId}/email': { post: operation('Retry failed confirmation email') },
        '/media': { post: operation('Upload JPEG, PNG or WebP to Cloudinary') },
        '/public/events/{slug}': { get: operation('Published event and availability', false) }, '/public/events/{slug}/registrations': { post: operation('Atomically register participant', false) }, '/public/tickets/{token}': { get: operation('Read ticket using bearer-secret token', false) }, '/public/tickets/{token}/download': { get: operation('Download QR ticket SVG', false) },
    },
};
