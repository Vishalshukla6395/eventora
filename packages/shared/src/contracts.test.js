import { describe, it, expect } from 'vitest';
import {
  answersSchema,
  defaultForm,
  formSchema,
  newSection,
  landingSchema,
  organizationSchema,
  eventInputSchema,
  phoneSchema,
  mediaUrl,
} from './index.js';
const field = (type, extras = {}) => ({
  id: type,
  type,
  label: type,
  required: true,
  placeholder: '',
  help: '',
  options: ['A', 'B'],
  defaultValue: '',
  ...extras,
});
describe('stored form definitions', () => {
  it('shares phone rules across signup, profile, event contacts, sections and registration answers', () => {
    const signup = {
      name: 'Phone studio',
      email: 'phone@example.test',
      password: 'Long-password-99',
    };
    const profile = organizationSchema.omit({ email: true, password: true });
    for (const phone of [
      'abcdefg',
      '-------',
      '() () ()',
      '123456',
      '+1234567890123456',
      '123+4567890',
      '1234567 ext 8',
    ]) {
      expect(phoneSchema.safeParse(phone).success).toBe(false);
      expect(organizationSchema.safeParse({ ...signup, phone }).success).toBe(false);
      expect(profile.safeParse({ name: signup.name, phone }).success).toBe(false);
      expect(eventInputSchema.safeParse({ name: 'Phone event', contactPhone: phone }).success).toBe(
        false,
      );
      expect(answersSchema([field('phone')]).safeParse({ phone }).success).toBe(false);
      expect(
        landingSchema.safeParse({
          template: 'conference',
          accent: '#123456',
          font: 'sans',
          sections: [{ ...newSection('contact'), phone }],
        }).success,
      ).toBe(false);
    }
    for (const phone of ['+91 99999 99999', '+1 (202) 555-0123', '020-123-4567', ' 1234567 ']) {
      expect(organizationSchema.parse({ ...signup, phone }).phone).toBe(phone.trim());
      expect(profile.parse({ name: signup.name, phone }).phone).toBe(phone.trim());
      expect(
        eventInputSchema.parse({ name: 'Phone event', contactPhone: phone }).contactPhone,
      ).toBe(phone.trim());
    }
    expect(
      eventInputSchema.parse({ name: 'Optional phone', contactPhone: '   ' }).contactPhone,
    ).toBe('');
    expect(organizationSchema.safeParse({ ...signup, phone: '' }).success).toBe(false);
  });
  it('allows optional or removed full name, keeps email required and preserves identity types', () => {
    expect(formSchema.safeParse([defaultForm()[1]]).success).toBe(true);
    expect(
      formSchema.safeParse([
        { ...defaultForm()[0], label: 'Preferred name', required: false },
        defaultForm()[1],
      ]).success,
    ).toBe(true);
    expect(
      formSchema.safeParse([{ ...defaultForm()[0], type: 'number' }, defaultForm()[1]]).success,
    ).toBe(false);
    expect(formSchema.safeParse([{ ...defaultForm()[1], required: false }]).success).toBe(false);
    expect(formSchema.safeParse([{ ...defaultForm()[1], type: 'text' }]).success).toBe(false);
  });
  it('only accepts opaque local asset URLs for images, while video links remain HTTPS-only', () => {
    const asset = `/api/v1/media/assets/${'a'.repeat(64)}`;
    expect(mediaUrl.safeParse(asset).success).toBe(true);
    for (const value of [
      '/private/file',
      asset + '?x=1',
      asset + '/../secret',
      'javascript:alert(1)',
      '//example.com/image',
    ])
      expect(mediaUrl.safeParse(value).success).toBe(false);
    expect(
      eventInputSchema.safeParse({ name: 'Video event', banner: asset, videoUrl: asset }).success,
    ).toBe(false);
  });
  it('validates every field type and range on actual answers', () => {
    const fields = [
      ...defaultForm(),
      field('textarea', { min: 3 }),
      field('phone'),
      field('number', { min: 18, max: 99 }),
      field('select'),
      field('radio'),
      field('checkbox'),
      field('date'),
    ];
    expect(formSchema.safeParse(fields).success).toBe(true);
    const answers = {
      fullName: 'Alex',
      email: 'alex@example.com',
      textarea: 'hello',
      phone: '+91 99999 99999',
      number: '24',
      select: 'A',
      radio: 'B',
      checkbox: ['A'],
      date: '2027-01-14',
    };
    expect(answersSchema(fields).parse(answers).number).toBe(24);
    for (const [key, bad] of Object.entries({
      fullName: '',
      email: 'bad',
      textarea: 'ab',
      phone: 'ABC',
      number: '12',
      select: 'C',
      radio: 'C',
      checkbox: ['C'],
      date: '2027-02-30',
    }))
      expect(answersSchema(fields).safeParse({ ...answers, [key]: bad }).success).toBe(false);
  });
  it('requires actual numeric input and permits optional empty fields', () => {
    expect(answersSchema([field('number')]).safeParse({ number: '' }).success).toBe(false);
    expect(
      answersSchema([field('phone', { required: false })]).safeParse({ phone: '' }).success,
    ).toBe(true);
  });
  it('rejects duplicate IDs, reserved IDs and identity removal', () => {
    expect(formSchema.safeParse([defaultForm()[0]]).success).toBe(false);
    expect(formSchema.safeParse([...defaultForm(), { ...defaultForm()[0] }]).success).toBe(false);
    expect(
      formSchema.safeParse([...defaultForm(), field('text', { id: '__proto__' })]).success,
    ).toBe(false);
  });
  it('supports all ten section types and rejects duplicate section IDs', () => {
    const sections = [
      'hero',
      'about',
      'highlights',
      'schedule',
      'speakers',
      'sponsors',
      'venue',
      'faq',
      'contact',
      'registration',
    ].map((type) => newSection(type));
    const landing = { template: 'conference', font: 'sans', accent: '#5345da', sections };
    expect(landingSchema.safeParse(landing).success).toBe(true);
    expect(
      landingSchema.safeParse({ ...landing, sections: [...sections, sections[0]] }).success,
    ).toBe(false);
  });
});
