import { z } from 'zod';
import {
  eventInputSchema,
  organizationSchema,
  loginSchema,
  ticketInputSchema,
  landingSchema,
  formSchema,
} from '@eventora/shared';
import { registrationInput } from './modules/registrations/registration.service.js';
const secured = [{ bearerAuth: [] }];
const response = {
  200: { description: 'Success; resource or paginated result in data' },
  401: { description: 'Session expired or missing' },
  403: { description: 'Origin or CSRF rejected' },
  404: { description: 'Resource absent or belongs to another organization' },
  409: { description: 'Conflict, duplicate or unavailable capacity' },
  422: { description: 'Invalid input, details in error.issues' },
};
const operation = (summary, auth = true) => ({
  summary,
  ...(auth ? { security: secured } : {}),
  responses: response,
});
export const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'Eventora API',
    version: '1.0.0',
    description:
      'REST API. Writes require exact Origin and x-csrf-token matching the eventora_csrf cookie. Fetch /auth/csrf first. Private routes also require an access JWT. See docs/API.md for request contracts.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: Object.fromEntries(
      Object.entries({
        EventInput: eventInputSchema,
        OrganizationSignup: organizationSchema,
        Login: loginSchema,
        TicketInput: ticketInputSchema,
        Landing: landingSchema,
        RegistrationForm: formSchema,
        ParticipantInput: registrationInput,
      }).map(([key, schema]) => [key, z.toJSONSchema(schema, { io: 'input' })]),
    ),
  },
  paths: {
    '/health': { get: operation('Database readiness', false) },
    '/auth/csrf': { get: operation('Initialize CSRF cookie', false) },
    '/auth/session': {
      get: operation('Check for an active refresh session without rotating it', false),
    },
    '/auth/signup': { post: operation('Create organization and session', false) },
    '/auth/login': { post: operation('Sign in', false) },
    '/auth/refresh': { post: operation('Rotate refresh token', false) },
    '/auth/logout': { post: operation('Revoke session', false) },
    '/auth/me': { get: operation('Current organization') },
    '/organizations/me': { put: operation('Update organization profile') },
    '/dashboard': { get: operation('Organization statistics and 30-day trend') },
    '/events': { get: operation('Paginated organization events'), post: operation('Create draft') },
    '/events/{eventId}': {
      parameters: [{ name: 'eventId', in: 'path', required: true, schema: { type: 'string' } }],
      get: operation('Event configuration and tickets'),
      put: operation('Save using revision and input'),
      delete: operation('Delete event without participants'),
    },
    '/events/{eventId}/actions': { post: operation('Publish, unpublish, open, close or cancel') },
    '/events/{eventId}/analytics': { get: operation('Event statistics') },
    '/events/{eventId}/tickets': { post: operation('Create free ticket category') },
    '/events/{eventId}/tickets/{ticketId}': {
      put: operation('Edit category'),
      delete: operation('Delete unused category'),
    },
    '/events/{eventId}/participants': {
      get: operation('Search, filter, sort and paginate participants'),
    },
    '/events/{eventId}/participants/export': { get: operation('Stream filtered CSV') },
    '/events/{eventId}/participants/{participantId}/email': {
      post: operation('Retry failed confirmation email'),
    },
    '/media': { post: operation('Upload JPEG, PNG or WebP to local storage or Cloudinary') },
    '/media/assets/{assetId}': {
      get: {
        ...operation('Read public local artwork; participant attachments are excluded', false),
        parameters: [
          {
            name: 'assetId',
            in: 'path',
            required: true,
            schema: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          },
        ],
        responses: {
          200: {
            description: 'Public raster image',
            content: Object.fromEntries(
              ['image/jpeg', 'image/png', 'image/webp'].map((type) => [
                type,
                { schema: { type: 'string', format: 'binary' } },
              ]),
            ),
          },
          404: response[404],
        },
      },
    },
    '/public/events/{slug}': { get: operation('Published event and availability', false) },
    '/public/events/{slug}/registrations': {
      post: operation('Atomically register participant', false),
    },
    '/public/tickets/{token}': { get: operation('Read ticket using bearer-secret token', false) },
    '/public/tickets/{token}/download': { get: operation('Download QR ticket SVG', false) },
    '/public/tickets/{token}/qr': { get: operation('Render ticket QR SVG', false) },
  },
};
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const jsonRequest = (schema) => ({ required: true, content: { 'application/json': { schema } } });
for (const [path, pathItem] of Object.entries(openapi.paths)) {
  const parameters = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => ({
    name: match[1],
    in: 'path',
    required: true,
    schema: {
      type: 'string',
      ...(match[1].endsWith('Id') ? { pattern: '^[a-fA-F0-9]{24}$' } : {}),
    },
  }));
  if (parameters.length) pathItem.parameters = parameters;
  for (const [method, op] of Object.entries(pathItem)) {
    if (!['post', 'put', 'delete'].includes(method)) continue;
    op.parameters = [
      {
        name: 'x-csrf-token',
        in: 'header',
        required: true,
        schema: { type: 'string' },
        description: 'Value returned by GET /auth/csrf; matching browser cookie is required.',
      },
    ];
    if (method === 'post' && !['/auth/login', '/auth/refresh', '/auth/logout'].includes(path))
      op.responses = {
        ...op.responses,
        201: {
          description: 'Created; resource in data. Idempotent registration replay returns 200.',
        },
      };
    if (method === 'delete' || path === '/auth/logout')
      op.responses = { ...op.responses, 204: { description: 'Completed without response body' } };
  }
}
for (const [path, method, schema] of [
  ['/auth/signup', 'post', ref('OrganizationSignup')],
  ['/auth/login', 'post', ref('Login')],
  ['/events', 'post', ref('EventInput')],
  [
    '/events/{eventId}',
    'put',
    {
      type: 'object',
      required: ['revision', 'input'],
      properties: { revision: { type: 'integer', minimum: 0 }, input: ref('EventInput') },
    },
  ],
  ['/events/{eventId}/tickets', 'post', ref('TicketInput')],
  ['/events/{eventId}/tickets/{ticketId}', 'put', ref('TicketInput')],
  [
    '/events/{eventId}/actions',
    'post',
    {
      type: 'object',
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['publish', 'unpublish', 'open', 'close', 'cancel'] },
      },
    },
  ],
  ['/public/events/{slug}/registrations', 'post', ref('ParticipantInput')],
])
  openapi.paths[path][method].requestBody = jsonRequest(schema);
openapi.paths['/organizations/me'].put.requestBody = jsonRequest(
  z.toJSONSchema(organizationSchema.omit({ password: true, email: true }), { io: 'input' }),
);
openapi.paths['/media'].post.requestBody = {
  required: true,
  content: {
    'multipart/form-data': {
      schema: {
        type: 'object',
        required: ['file'],
        properties: { file: { type: 'string', format: 'binary' } },
      },
    },
  },
};
const query = (name, schema, description) => ({ name, in: 'query', schema, description });
const paging = [
  query('page', { type: 'integer', minimum: 1, default: 1 }),
  query('pageSize', { type: 'integer', minimum: 1, maximum: 100, default: 12 }),
  query('search', { type: 'string', maxLength: 150 }, 'Escaped, case-insensitive literal search'),
];
openapi.paths['/events'].get.parameters = [
  ...paging,
  query('status', {
    type: 'string',
    enum: ['all', 'draft', 'published', 'unpublished', 'cancelled'],
  }),
];
const filters = [
  query('ticketId', { type: 'string' }),
  query('from', { type: 'string', format: 'date' }, 'Inclusive UTC date'),
  query('to', { type: 'string', format: 'date' }, 'Inclusive UTC date'),
  query('sort', { type: 'string', enum: ['newest', 'oldest', 'name'] }),
];
openapi.paths['/events/{eventId}/participants'].get.parameters = [...paging, ...filters];
openapi.paths['/events/{eventId}/participants/export'].get.parameters = [paging[2], ...filters];

openapi.components.securitySchemes.adminBearer = {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
  description: 'Administrator audience; organizer tokens are rejected.',
};
const adminOperation = (summary) => ({ ...operation(summary), security: [{ adminBearer: [] }] });
const pathId = (name) => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string', pattern: '^[a-f0-9]{24}$' },
});
for (const [path, summary] of [
  ['/admin/me', 'Current active administrator'],
  ['/admin/overview', 'Platform counts'],
  ['/admin/organizations', 'Paginated organizations'],
  ['/admin/events', 'Paginated events across organizations'],
  ['/admin/audit', 'Paginated moderation decisions'],
])
  openapi.paths[path] = { get: adminOperation(summary) };
for (const action of ['login', 'refresh', 'logout'])
  openapi.paths[`/admin/auth/${action}`] = {
    post: operation(`Administrator ${action}; CSRF required`, false),
  };
openapi.paths['/admin/auth/login'].post.requestBody = jsonRequest(ref('Login'));
openapi.paths['/admin/auth/session'] = {
  get: operation('Check administrator refresh session', false),
};
for (const path of ['/admin/organizations', '/admin/events', '/admin/audit'])
  openapi.paths[path].get.parameters = paging;
openapi.paths['/admin/organizations'].get.parameters = [
  ...paging,
  query('status', { type: 'string', enum: ['all', 'active', 'suspended'] }),
];
openapi.paths['/admin/events'].get.parameters = [
  ...paging,
  query('moderationStatus', { type: 'string', enum: ['all', 'clear', 'taken_down'] }),
];
for (const [path, id, values, summary] of [
  [
    '/admin/organizations/{organizationId}/status',
    'organizationId',
    ['active', 'suspended'],
    'Owner-only organization access change',
  ],
  [
    '/admin/events/{eventId}/moderation',
    'eventId',
    ['clear', 'taken_down'],
    'Owner/moderator event takedown or restoration',
  ],
])
  openapi.paths[path] = {
    parameters: [pathId(id)],
    patch: {
      ...adminOperation(summary),
      requestBody: jsonRequest({
        type: 'object',
        additionalProperties: false,
        required: ['status', 'reason'],
        properties: {
          status: { type: 'string', enum: values },
          reason: { type: 'string', minLength: 10, maxLength: 1000 },
        },
      }),
    },
  };
openapi.paths['/public/events/{slug}/files/{fieldId}'] = {
  parameters: [
    { name: 'slug', in: 'path', required: true, schema: { type: 'string' } },
    { name: 'fieldId', in: 'path', required: true, schema: { type: 'string' } },
  ],
  post: {
    ...operation('Upload an ownership-bound registration file; CSRF required', false),
    requestBody: openapi.paths['/media'].post.requestBody,
  },
};
openapi.paths['/events/{eventId}/participants/{participantId}/files/{fileId}'] = {
  parameters: ['eventId', 'participantId', 'fileId'].map(pathId),
  get: {
    ...operation('Download an attachment owned by this organization'),
    responses: {
      ...response,
      200: {
        description: 'Private attachment',
        content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } },
      },
    },
  },
};
