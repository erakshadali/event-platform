import { SECTION_TYPES, FIELD_TYPES } from '../models/Event.js';
import { HEX_COLOR_RE, HttpError, isHttpUrl, str } from './helpers.js';

const FONTS = [
  'Inter, system-ui, sans-serif',
  'Georgia, serif',
  '"Trebuchet MS", sans-serif',
  '"Courier New", monospace',
];

const list = (v, max = 30) => (Array.isArray(v) ? v.slice(0, max) : []);
const url = (v) => (typeof v === 'string' && (v.startsWith('/uploads/') || isHttpUrl(v)) ? v.slice(0, 500) : '');

/** Whitelist the per-section content so nothing unexpected is stored. */
export function sanitizeSectionContent(type, c = {}) {
  switch (type) {
    case 'about':
      return { text: str(c.text, 4000) };
    case 'schedule':
      return {
        items: list(c.items).map((i) => ({ time: str(i?.time, 40), title: str(i?.title, 120), description: str(i?.description, 400) })),
      };
    case 'speakers':
      return {
        items: list(c.items).map((i) => ({ name: str(i?.name, 80), role: str(i?.role, 120), bio: str(i?.bio, 400), photo: url(i?.photo) })),
      };
    case 'sponsors':
      return { items: list(c.items).map((i) => ({ name: str(i?.name, 80), logo: url(i?.logo), link: isHttpUrl(i?.link) ? i.link.slice(0, 500) : '' })) };
    case 'venue':
      return { text: str(c.text, 1000), mapUrl: isHttpUrl(c.mapUrl) ? c.mapUrl.slice(0, 500) : '' };
    case 'faqs':
      return { items: list(c.items).map((i) => ({ q: str(i?.q, 200), a: str(i?.a, 800) })) };
    case 'contact':
      return { email: str(c.email, 160), phone: str(c.phone, 30), text: str(c.text, 400) };
    default:
      return {};
  }
}

export function sanitizeLanding(input = {}) {
  const theme = input.theme || {};
  return {
    template: input.template === 'modern' ? 'modern' : 'classic',
    heading: str(input.heading, 150),
    subheading: str(input.subheading, 300),
    highlights: list(input.highlights, 10).map((h) => str(h, 120)).filter(Boolean),
    theme: {
      primaryColor: HEX_COLOR_RE.test(theme.primaryColor) ? theme.primaryColor : '#4f46e5',
      backgroundColor: HEX_COLOR_RE.test(theme.backgroundColor) ? theme.backgroundColor : '#ffffff',
      fontFamily: FONTS.includes(theme.fontFamily) ? theme.fontFamily : FONTS[0],
    },
    sections: list(input.sections, 20)
      .filter((s) => SECTION_TYPES.includes(s?.type))
      .map((s) => ({
        type: s.type,
        title: str(s.title, 120),
        enabled: s.enabled !== false,
        content: sanitizeSectionContent(s.type, s.content),
      })),
  };
}

const keyify = (label, i) =>
  str(label, 60).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `field_${i + 1}`;

const num = (v) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v));

/** Normalise the form builder output. full_name and email are always present. */
export function sanitizeFormFields(input) {
  const seen = new Set();
  const out = [];

  for (const [i, f] of list(input, 40).entries()) {
    if (!FIELD_TYPES.includes(f?.type)) continue;
    const label = str(f.label, 120);
    if (!label) throw new HttpError(400, 'Every form field needs a label.');
    let key = str(f.key, 60) || keyify(label, i);
    key = key.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    while (seen.has(key)) key = `${key}_${i}`;
    seen.add(key);

    const needsOptions = ['dropdown', 'radio', 'checkbox'].includes(f.type);
    const options = needsOptions ? list(f.options, 30).map((o) => str(o, 80)).filter(Boolean) : [];
    if (needsOptions && options.length < 1) {
      throw new HttpError(400, `Field "${label}" needs at least one option.`);
    }

    out.push({
      key,
      label,
      type: f.type,
      required: Boolean(f.required),
      locked: key === 'full_name' || key === 'email',
      placeholder: str(f.placeholder, 120),
      options,
      minLength: num(f.minLength),
      maxLength: num(f.maxLength),
      min: num(f.min),
      max: num(f.max),
    });
  }

  if (!out.some((f) => f.key === 'full_name')) {
    out.unshift({ key: 'full_name', label: 'Full name', type: 'text', required: true, locked: true, options: [] });
  }
  if (!out.some((f) => f.key === 'email')) {
    out.splice(1, 0, { key: 'email', label: 'Email', type: 'email', required: true, locked: true, options: [] });
  }
  // The two locked fields are always mandatory and have fixed types
  for (const f of out) {
    if (f.key === 'full_name') Object.assign(f, { required: true, type: 'text' });
    if (f.key === 'email') Object.assign(f, { required: true, type: 'email' });
  }
  return out;
}

export const defaultFormFields = () => [
  { key: 'full_name', label: 'Full name', type: 'text', required: true, locked: true, options: [] },
  { key: 'email', label: 'Email', type: 'email', required: true, locked: true, options: [] },
  { key: 'phone', label: 'Phone', type: 'phone', required: false, locked: false, options: [] },
];

export const defaultSections = () => [
  { type: 'about', title: 'About the Event', enabled: true, content: { text: '' } },
  { type: 'schedule', title: 'Event Schedule', enabled: false, content: { items: [] } },
  { type: 'speakers', title: 'Speakers & Guests', enabled: false, content: { items: [] } },
  { type: 'sponsors', title: 'Sponsors', enabled: false, content: { items: [] } },
  { type: 'venue', title: 'Venue Details', enabled: true, content: { text: '', mapUrl: '' } },
  { type: 'faqs', title: 'FAQs', enabled: false, content: { items: [] } },
  { type: 'contact', title: 'Contact Information', enabled: true, content: { email: '', phone: '', text: '' } },
];
