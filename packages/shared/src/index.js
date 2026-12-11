import { z } from 'zod';
export const idSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/);
const httpsUrl = z.union([
  z.literal(''),
  z.url().refine((url) => url.startsWith('https://'), 'Use an HTTPS image URL'),
]);
export const mediaUrl = z.union([
  httpsUrl,
  z
    .string()
    .regex(/^\/api\/v1\/media\/assets\/[a-f0-9]{64}$/, 'Use an uploaded image or HTTPS image URL'),
]);
export const phoneSchema = z
  .string()
  .trim()
  .max(25)
  .refine(
    (value) => /^\+?[0-9 ()-]+$/.test(value) && /^[0-9]{7,15}$/.test(value.replace(/\D/g, '')),
    'Enter a valid phone number with 7–15 digits',
  );
export const optionalPhoneSchema = z
  .string()
  .trim()
  .pipe(z.union([z.literal(''), phoneSchema]));
const title = z.string().max(180);
const body = z.string().max(8000);
const base = { id: idSchema, enabled: z.boolean().default(true) };
const person = z.object({ name: title, role: title, image: mediaUrl.default('') });
export const sectionSchema = z.discriminatedUnion('type', [
  z.object({
    ...base,
    type: z.literal('hero'),
    title,
    subtitle: body,
    image: mediaUrl,
    eyebrow: title,
    buttonLabel: z.string().max(60),
  }),
  z.object({ ...base, type: z.literal('about'), title, body }),
  z.object({
    ...base,
    type: z.literal('highlights'),
    title,
    items: z.array(z.object({ title, description: body })).max(12),
  }),
  z.object({
    ...base,
    type: z.literal('schedule'),
    title,
    items: z.array(z.object({ time: z.string().max(80), title, description: body })).max(40),
  }),
  z.object({ ...base, type: z.literal('speakers'), title, items: z.array(person).max(30) }),
  z.object({
    ...base,
    type: z.literal('sponsors'),
    title,
    items: z.array(z.object({ name: title, image: mediaUrl })).max(30),
  }),
  z.object({ ...base, type: z.literal('venue'), title, address: body, image: mediaUrl }),
  z.object({
    ...base,
    type: z.literal('faq'),
    title,
    items: z.array(z.object({ question: title, answer: body })).max(30),
  }),
  z.object({
    ...base,
    type: z.literal('contact'),
    title,
    email: z.union([z.literal(''), z.email()]),
    phone: optionalPhoneSchema,
  }),
  z.object({ ...base, type: z.literal('registration'), title, description: body }),
]);
export const sectionLabels = {
  hero: 'Hero',
  about: 'About the event',
  highlights: 'Event highlights',
  schedule: 'Schedule',
  speakers: 'Speakers & guests',
  sponsors: 'Sponsors',
  venue: 'Venue',
  faq: 'Frequently asked questions',
  contact: 'Contact',
  registration: 'Registration',
};
export function newSection(type, id = crypto.randomUUID()) {
  const common = { id, enabled: true, title: sectionLabels[type] };
  switch (type) {
    case 'hero':
      return {
        ...common,
        type,
        title: 'A gathering worth being part of.',
        subtitle: 'Bring curious minds together. Make something memorable.',
        eyebrow: 'An experience by your community',
        image: '',
        buttonLabel: 'Reserve your place',
      };
    case 'about':
      return {
        ...common,
        type,
        body: 'Great things happen when the right people come together. Join us for a thoughtful day of ideas, conversations and new connections.',
      };
    case 'highlights':
      return {
        ...common,
        type,
        items: [
          {
            title: 'Fresh perspectives',
            description: 'Learn from people moving their craft forward.',
          },
          { title: 'Real connections', description: 'Find your people and start a conversation.' },
          {
            title: 'Ideas to take home',
            description: 'Leave inspired, with something you can put into practice.',
          },
        ],
      };
    case 'schedule':
      return {
        ...common,
        type,
        items: [
          {
            time: '09:00',
            title: 'Doors open & coffee',
            description: 'Settle in and meet the community.',
          },
          {
            time: '10:00',
            title: 'Opening conversation',
            description: 'A fresh perspective to start the day.',
          },
        ],
      };
    case 'speakers':
      return {
        ...common,
        type,
        items: [{ name: 'Your first speaker', role: 'Add their title or expertise', image: '' }],
      };
    case 'sponsors':
      return { ...common, type, items: [{ name: 'Community partner', image: '' }] };
    case 'venue':
      return {
        ...common,
        type,
        address: 'Add your venue address and arrival information.',
        image: '',
      };
    case 'faq':
      return {
        ...common,
        type,
        items: [
          {
            question: 'Is the event free?',
            answer: 'Yes. All tickets are free. Reserve your place while seats are available.',
          },
        ],
      };
    case 'contact':
      return { ...common, type, email: '', phone: '' };
    case 'registration':
      return {
        ...common,
        type,
        title: 'Your next great connection starts here.',
        description: 'Choose your ticket and join us. Every ticket is free.',
      };
  }
}
export const landingSchema = z
  .object({
    template: z.enum(['conference', 'gathering']),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    font: z.enum(['sans', 'serif']),
    sections: z.array(sectionSchema).max(30),
  })
  .superRefine((v, ctx) => {
    if (new Set(v.sections.map((s) => s.id)).size !== v.sections.length)
      ctx.addIssue({ code: 'custom', message: 'Section IDs must be unique', path: ['sections'] });
  });
export const defaultLanding = () => ({
  template: 'conference',
  accent: '#5345da',
  font: 'sans',
  sections: ['hero', 'about', 'highlights', 'schedule', 'faq', 'registration'].map((t) =>
    newSection(t),
  ),
});
export const fieldTypes = [
  'text',
  'textarea',
  'email',
  'phone',
  'number',
  'select',
  'radio',
  'checkbox',
  'date',
  'file',
];
export const fieldLabels = {
  text: 'Short text',
  textarea: 'Long text',
  email: 'Email',
  phone: 'Phone',
  number: 'Number',
  select: 'Dropdown',
  radio: 'Radio',
  checkbox: 'Checkbox',
  date: 'Date',
  file: 'File upload',
};
export const uploadMimeTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const fieldSchema = z
  .object({
    id: idSchema,
    type: z.enum(fieldTypes),
    label: z.string().min(1).max(120),
    required: z.boolean(),
    placeholder: z.string().max(200).default(''),
    help: z.string().max(400).default(''),
    options: z.array(z.string().min(1).max(120)).max(40).default([]),
    defaultValue: z.string().max(2000).default(''),
    min: z.number().min(-1e9).max(1e9).optional(),
    max: z.number().min(-1e9).max(1e9).optional(),
    acceptedTypes: z.array(z.enum(uploadMimeTypes)).min(1).max(4).default(uploadMimeTypes),
    maxFileSizeMB: z.number().int().min(1).max(5).default(5),
  })
  .superRefine((v, ctx) => {
    if (
      ['select', 'radio', 'checkbox'].includes(v.type) &&
      (!v.options.length || new Set(v.options).size !== v.options.length)
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Provide unique, nonempty options',
        path: ['options'],
      });
    if (v.min !== undefined && v.max !== undefined && v.min > v.max)
      ctx.addIssue({ code: 'custom', message: 'Minimum must not exceed maximum', path: ['min'] });
    if (['text', 'textarea'].includes(v.type)) {
      const limit = v.type === 'textarea' ? 8000 : 2000;
      for (const key of ['min', 'max'])
        if (v[key] !== undefined && (!Number.isInteger(v[key]) || v[key] < 0 || v[key] > limit))
          ctx.addIssue({
            code: 'custom',
            message: `Length must be an integer from 0 to ${limit}`,
            path: [key],
          });
    }
  });
export const formSchema = z
  .array(fieldSchema)
  .min(1)
  .max(40)
  .superRefine((fields, ctx) => {
    if (new Set(fields.map((f) => f.id)).size !== fields.length)
      ctx.addIssue({ code: 'custom', message: 'Field IDs must be unique' });
    if (fields.some((f) => f.id === 'fullName' && f.type !== 'text'))
      ctx.addIssue({ code: 'custom', message: 'The full name field must use short text' });
    if (!fields.some((f) => f.id === 'email' && f.type === 'email' && f.required))
      ctx.addIssue({
        code: 'custom',
        message: 'A required email field is necessary for confirmation',
      });
    if (fields.some((f) => ['__proto__', 'constructor', 'prototype'].includes(f.id)))
      ctx.addIssue({ code: 'custom', message: 'Reserved field ID' });
  });
export const defaultForm = () => [
  {
    id: 'fullName',
    type: 'text',
    label: 'Full name',
    required: true,
    placeholder: 'Your name',
    help: '',
    options: [],
    defaultValue: '',
  },
  {
    id: 'email',
    type: 'email',
    label: 'Email address',
    required: true,
    placeholder: 'you@example.com',
    help: 'Your confirmation and ticket will arrive here.',
    options: [],
    defaultValue: '',
  },
];
export function answersSchema(fields) {
  const shape = {};
  for (const f of fields) {
    let value;
    if (f.type === 'file') {
      value = z.string().regex(/^[a-f0-9]{64}$/, 'Upload a file before continuing');
    } else if (f.type === 'checkbox') {
      value = z
        .array(z.enum(f.options))
        .max(f.options.length)
        .refine((a) => new Set(a).size === a.length, 'Choose each option once');
      if (f.required) value = value.refine((a) => a.length > 0, `${f.label} is required`);
    } else if (f.type === 'number') {
      let n = z.number().finite();
      if (f.min !== undefined) n = n.min(f.min);
      if (f.max !== undefined) n = n.max(f.max);
      value = z.preprocess(
        (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : Number(v)) : v),
        n,
      );
    } else {
      let s = z
        .string()
        .trim()
        .max(f.type === 'textarea' ? 8000 : 2000);
      if (f.required) s = s.min(1, `${f.label} is required`);
      if (f.min !== undefined && ['text', 'textarea'].includes(f.type)) s = s.min(f.min);
      if (f.max !== undefined && ['text', 'textarea'].includes(f.type)) s = s.max(f.max);
      value = s;
      if (f.type === 'email')
        value = s.pipe(
          z
            .email()
            .max(254)
            .transform((v) => v.toLowerCase()),
        );
      if (f.type === 'phone') value = s.pipe(phoneSchema);
      if (f.type === 'date')
        value = s.refine(
          (v) =>
            /^\d{4}-\d{2}-\d{2}$/.test(v) &&
            !Number.isNaN(Date.parse(v)) &&
            new Date(v).toISOString().startsWith(v),
          'Enter a valid date',
        );
      if (['select', 'radio'].includes(f.type)) value = s.pipe(z.enum(f.options));
    }
    if (!f.required)
      value = z.preprocess((v) => (v === '' || v === undefined ? undefined : v), value.optional());
    shape[f.id] = value;
  }
  return z.object(shape).strict();
}
export const organizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  phone: phoneSchema,
  password: z
    .string()
    .min(10)
    .max(72)
    .refine((v) => BufferByteLength(v) <= 72, 'Password must fit 72 UTF-8 bytes'),
  logo: mediaUrl.default(''),
  description: z.string().max(2000).default(''),
});
function BufferByteLength(value) {
  return new TextEncoder().encode(value).length;
}
export const loginSchema = z.object({
  email: z.email().transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(200),
});
const dateString = z.union([
  z.literal(''),
  z.iso.datetime().transform((v) => new Date(v).toISOString()),
]);
export const eventInputSchema = z
  .object({
    name: z.string().trim().min(2).max(150),
    description: z.string().max(8000).default(''),
    category: z
      .enum(['Conference', 'Workshop', 'Meetup', 'Community', 'Webinar', 'Other'])
      .default('Conference'),
    startsAt: dateString.default(''),
    endsAt: dateString.default(''),
    timezone: z
      .string()
      .max(80)
      .refine((v) => {
        try {
          new Intl.DateTimeFormat('en', { timeZone: v });
          return true;
        } catch {
          return false;
        }
      })
      .default('Asia/Kolkata'),
    mode: z.enum(['offline', 'online']).default('offline'),
    venue: z.string().max(500).default(''),
    organizerName: z.string().max(150).default(''),
    contactEmail: z.union([z.literal(''), z.email()]).default(''),
    contactPhone: optionalPhoneSchema.default(''),
    banner: mediaUrl.default(''),
    logo: mediaUrl.default(''),
    gallery: z
      .array(
        z.object({
          url: mediaUrl.refine(Boolean, 'Choose an image'),
          alt: z.string().min(1).max(180),
        }),
      )
      .max(12)
      .default([]),
    videoUrl: httpsUrl.default(''),
    capacity: z.number().int().min(1).max(1000000).default(200),
    registrationOpensAt: dateString.default(''),
    registrationClosesAt: dateString.default(''),
    landing: landingSchema.default(defaultLanding),
    form: formSchema.default(defaultForm),
  })
  .superRefine((v, ctx) => {
    if (v.startsAt && v.endsAt && v.startsAt >= v.endsAt)
      ctx.addIssue({ code: 'custom', message: 'End must be after start', path: ['endsAt'] });
    if (
      v.registrationOpensAt &&
      v.registrationClosesAt &&
      v.registrationOpensAt >= v.registrationClosesAt
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Closing must be after opening',
        path: ['registrationClosesAt'],
      });
  });
export const ticketInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().max(1000).default(''),
  capacity: z.number().int().min(1).max(1000000),
});
export function availability(event, now = new Date()) {
  if (event.moderationStatus === 'taken_down') return 'This event is unavailable';
  if (event.status === 'cancelled') return 'This event has been cancelled';
  if (event.status !== 'published') return 'This event is not published';
  if (event.endsAt && new Date(event.endsAt) <= now) return 'This event has ended';
  if (event.registrationState === 'closed') return 'Registrations are closed';
  if (event.registrationOpensAt && new Date(event.registrationOpensAt) > now)
    return 'Registration opens soon';
  if (event.registrationClosesAt && new Date(event.registrationClosesAt) <= now)
    return 'Registrations are closed';
  if (event.registered >= event.capacity) return 'This event is sold out';
  return null;
}
