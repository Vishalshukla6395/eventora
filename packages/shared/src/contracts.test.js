import { describe, it, expect } from 'vitest';
import { answersSchema, defaultForm, formSchema, newSection, landingSchema } from './index.js';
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
