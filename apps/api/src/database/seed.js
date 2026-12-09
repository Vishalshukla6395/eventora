import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { eventInputSchema, newSection, defaultForm } from '@eventora/shared';
import { env } from '../config/env.js';
import { connectDatabase } from './connect.js';
import { OrganizationModel } from '../modules/organizations/organization.model.js';
import { EventModel } from '../modules/events/event.model.js';
import { TicketModel } from '../modules/tickets/ticket.model.js';
import { RegistrationModel } from '../modules/registrations/registration.model.js';
import { EmailDeliveryModel } from '../integrations/email.model.js';

await connectDatabase();
if (
  env.NODE_ENV === 'production' ||
  process.env.SEED_DEMO !== 'true' ||
  !mongoose.connection.name.endsWith('_demo')
) {
  await mongoose.disconnect();
  throw new Error(
    'Seed refused. Set SEED_DEMO=true and use a dedicated database ending in _demo outside production.',
  );
}
const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 10)
  throw new Error(
    'Set DEMO_PASSWORD to a unique password with at least 10 characters in your ignored .env file.',
  );
const email = 'hello@eventora.demo';
const org = await OrganizationModel.findOneAndUpdate(
  { email },
  {
    $setOnInsert: {
      name: 'The Creative Collective',
      email,
      phone: '+910000000000',
      passwordHash: await bcrypt.hash(password, 12),
      description:
        'A demonstration workspace for people who make, create and bring communities together.',
      logo: '',
    },
  },
  { upsert: true, returnDocument: 'after' },
);
await Promise.all([
  EventModel.init(),
  TicketModel.init(),
  RegistrationModel.init(),
  EmailDeliveryModel.init(),
]);
const dateAt = (days, hour = 9) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};
const samples = [
  {
    name: 'Design Matters Summit',
    slug: 'design-matters-summit-demo',
    category: 'Conference',
    days: 7,
    capacity: 360,
    count: 38,
    status: 'published',
    venue: 'The Glasshouse, Bengaluru',
    title: 'Good design starts with a conversation.',
    subtitle:
      'A day for curious minds, bold ideas and the people shaping what comes next. Join a community that believes design can make a difference.',
  },
  {
    name: 'The Makers Workshop',
    slug: 'the-makers-workshop-demo',
    category: 'Workshop',
    days: 14,
    capacity: 80,
    count: 12,
    status: 'published',
    venue: 'Studio 16, Mumbai',
    title: 'Less scrolling. More making.',
    subtitle:
      'Roll up your sleeves and create something with a room full of people who care about their craft.',
  },
  {
    name: 'Sunday Social',
    slug: 'sunday-social-demo',
    category: 'Community',
    days: 21,
    capacity: 60,
    count: 0,
    status: 'draft',
    venue: 'Cubbon Park, Bengaluru',
    title: 'Find your kind of Sunday.',
    subtitle:
      'Slow mornings, new friends, good coffee. A simple gathering to make the city feel a little more like home.',
  },
  {
    name: 'Product People Meetup',
    slug: 'product-people-meetup-demo',
    category: 'Meetup',
    days: 10,
    capacity: 150,
    count: 21,
    status: 'published',
    venue: 'The Hive, Hyderabad',
    title: 'People behind the products.',
    subtitle:
      'An evening of honest stories, lessons learned and new connections with the people building what’s next.',
  },
  {
    name: 'Creative Mornings',
    slug: 'creative-mornings-demo',
    category: 'Community',
    days: -10,
    capacity: 80,
    count: 55,
    status: 'published',
    venue: 'Third Space, Delhi',
    title: 'Start the day with a different idea.',
    subtitle: 'Coffee, creativity and conversations that stay with you.',
  },
  {
    name: 'Founders Circle',
    slug: 'founders-circle-demo',
    category: 'Meetup',
    days: -35,
    capacity: 50,
    count: 16,
    status: 'unpublished',
    venue: 'WeWork, Pune',
    title: 'Building is better, together.',
    subtitle: 'A small, thoughtful circle for founders on the same journey.',
  },
];
const names = [
  'Mira Shah',
  'Arjun Mehta',
  'Ananya Rao',
  'Kabir Sethi',
  'Zoya Khan',
  'Rohan Iyer',
  'Isha Verma',
  'Dev Patel',
  'Aisha Nair',
  'Neel Desai',
  'Tara Kapoor',
  'Vihaan Joshi',
  'Meera Reddy',
  'Aarav Singh',
  'Sara Menon',
  'Kian Dutta',
  'Diya Bose',
  'Aditya Jain',
  'Naina Roy',
  'Rehan Ali',
];
for (const sample of samples) {
  const input = eventInputSchema.parse({
    name: sample.name,
    category: sample.category,
    description: sample.subtitle,
    startsAt: dateAt(sample.days),
    endsAt: dateAt(sample.days, 17),
    venue: sample.venue,
    organizerName: org.name,
    contactEmail: 'events@example.com',
    contactPhone: '+910000000000',
    capacity: sample.capacity,
  });
  input.landing.sections[0] = {
    ...input.landing.sections[0],
    title: sample.title,
    subtitle: sample.subtitle,
    eyebrow: `${org.name} presents`,
  };
  input.landing.sections.find((s) => s.type === 'about').body =
    sample.subtitle +
    '\n\nWe believe the best ideas happen when curious people come together. Expect considered conversations, fresh perspectives and a welcoming room. Come as you are. Leave with something new.';
  input.landing.sections.splice(3, 0, {
    ...newSection('speakers'),
    items: [
      { name: 'Mira Shah', role: 'Design director & community builder', image: '' },
      { name: 'Arjun Mehta', role: 'Founder, Studio Tomorrow', image: '' },
    ],
  });
  input.landing.sections.splice(5, 0, {
    ...newSection('venue'),
    address: `${sample.venue}\nDoors open 30 minutes before the first session. Please bring your registration ticket.`,
  });
  input.landing.sections.splice(6, 0, {
    ...newSection('contact'),
    email: 'events@example.com',
    phone: '+910000000000',
  });
  if (['Workshop', 'Community'].includes(sample.category)) {
    input.landing.template = 'gathering';
    input.landing.font = 'serif';
    input.landing.accent = '#6c7154';
  }
  input.form.push({
    id: 'company',
    type: 'text',
    label: 'Company / community',
    required: false,
    placeholder: 'Where you spend your days',
    help: '',
    options: [],
    defaultValue: '',
  });
  const event = await EventModel.findOneAndUpdate(
    { organizationId: org._id, slug: sample.slug },
    {
      $setOnInsert: {
        ...input,
        organizationId: org._id,
        slug: sample.slug,
        status: sample.status,
        ...(sample.status !== 'draft' ? { publishedAt: dateAt(-45) } : {}),
      },
    },
    { upsert: true, returnDocument: 'after' },
  );
  const ticket = await TicketModel.findOneAndUpdate(
    { organizationId: org._id, eventId: event._id, name: 'General admission' },
    {
      $setOnInsert: {
        organizationId: org._id,
        eventId: event._id,
        name: 'General admission',
        description: 'The full experience. Ideas, conversations and a place in the room.',
        capacity: sample.capacity,
      },
    },
    { upsert: true, returnDocument: 'after' },
  );
  if (sample.category === 'Conference')
    await TicketModel.updateOne(
      { organizationId: org._id, eventId: event._id, name: 'Student pass' },
      {
        $setOnInsert: {
          organizationId: org._id,
          eventId: event._id,
          name: 'Student pass',
          description: 'For the next generation of creative minds.',
          capacity: 60,
        },
      },
      { upsert: true },
    );
  for (let i = 0; i < sample.count; i++) {
    const name = names[i % names.length],
      participantEmail = `${name.toLowerCase().replaceAll(' ', '.')}.${i}@demo.invalid`;
    const createdAt = dateAt(sample.days < 0 ? sample.days - 3 - (i % 4) : -(i % 28), 7 + (i % 10));
    const form = event.form || defaultForm();
    const values = {
      fullName: name,
      email: participantEmail,
      company: ['Studio Tomorrow', 'Independent', 'Design Guild', 'Product House'][i % 4],
    };
    const registration = await RegistrationModel.findOneAndUpdate(
      { eventId: event._id, email: participantEmail },
      {
        $setOnInsert: {
          organizationId: org._id,
          eventId: event._id,
          ticketId: ticket._id,
          email: participantEmail,
          name,
          phone: '',
          registrationId: `DEMO-${event._id.toString().slice(-6).toUpperCase()}-${String(i + 1).padStart(3, '0')}`,
          idempotencyKey: randomUUID(),
          payloadHash: randomBytes(32).toString('hex'),
          qrToken: randomBytes(32).toString('hex'),
          eventName: event.name,
          ticketName: ticket.name,
          eventStartsAt: event.startsAt,
          eventVenue: event.venue,
          answers: form
            .filter((f) => values[f.id] !== undefined)
            .map((f) => ({ id: f.id, label: f.label, type: f.type, value: values[f.id] })),
          createdAt,
        },
      },
      { upsert: true, returnDocument: 'after', timestamps: false },
    );
    // Seed never sends email, even if SMTP is configured. Demo addresses are deliberately undeliverable.
    await EmailDeliveryModel.updateOne(
      { registrationId: registration._id },
      {
        $setOnInsert: {
          organizationId: org._id,
          registrationId: registration._id,
          status: 'failed',
          attempts: 0,
        },
      },
      { upsert: true },
    );
  }
  await mongoose.connection.transaction(async (session) => {
    const eventTotal = await RegistrationModel.countDocuments({
      eventId: event._id,
      organizationId: org._id,
    }).session(session);
    const categories = await TicketModel.find({
      eventId: event._id,
      organizationId: org._id,
    }).session(session);
    for (const category of categories) {
      const count = await RegistrationModel.countDocuments({
        ticketId: category._id,
        eventId: event._id,
        organizationId: org._id,
      }).session(session);
      await TicketModel.updateOne(
        { _id: category._id, organizationId: org._id },
        { $set: { registered: count } },
        { session },
      );
    }
    await EventModel.updateOne(
      { _id: event._id, organizationId: org._id },
      { $set: { registered: eventTotal } },
      { session },
    );
  });
}
const local = resolve('../../.local');
mkdirSync(local, { recursive: true });
writeFileSync(
  resolve(local, 'demo-access.txt'),
  `LOCAL DEMONSTRATION ONLY\nURL: ${env.WEB_URL}/login\nEmail: ${email}\nPassword: ${password}\nDatabase: ${mongoose.connection.name}\nSeed participants are fictional and emails are never sent by the seed.\n`,
);
console.info(
  'Demo workspace seeded idempotently. Credentials are in the ignored .local/demo-access.txt file.',
);
await mongoose.disconnect();
