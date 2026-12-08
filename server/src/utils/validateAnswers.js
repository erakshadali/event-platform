import { EMAIL_RE, PHONE_RE } from './helpers.js';

/**
 * Validate a participant's submitted answers against the event's form definition.
 * Returns { clean, errors }. Only keys that exist in the form are kept.
 */
export function validateAnswers(fields, answers = {}) {
  const clean = {};
  const errors = {};

  for (const f of fields) {
    const raw = answers[f.key];
    const empty =
      raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '') || (Array.isArray(raw) && raw.length === 0);

    if (empty) {
      if (f.required) errors[f.key] = `${f.label} is required.`;
      continue;
    }

    switch (f.type) {
      case 'text':
      case 'textarea': {
        if (typeof raw !== 'string') { errors[f.key] = `${f.label} must be text.`; break; }
        const v = raw.trim();
        const maxLen = f.maxLength ?? (f.type === 'textarea' ? 2000 : 300);
        if (f.minLength && v.length < f.minLength) errors[f.key] = `${f.label} must be at least ${f.minLength} characters.`;
        else if (v.length > maxLen) errors[f.key] = `${f.label} must be at most ${maxLen} characters.`;
        else clean[f.key] = v;
        break;
      }
      case 'email': {
        const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
        if (!EMAIL_RE.test(v) || v.length > 160) errors[f.key] = `${f.label} must be a valid email address.`;
        else clean[f.key] = v;
        break;
      }
      case 'phone': {
        const v = typeof raw === 'string' ? raw.trim() : '';
        if (!PHONE_RE.test(v)) errors[f.key] = `${f.label} must be a valid phone number.`;
        else clean[f.key] = v;
        break;
      }
      case 'number': {
        const n = Number(raw);
        if (!Number.isFinite(n)) errors[f.key] = `${f.label} must be a number.`;
        else if (f.min !== undefined && f.min !== null && n < f.min) errors[f.key] = `${f.label} must be at least ${f.min}.`;
        else if (f.max !== undefined && f.max !== null && n > f.max) errors[f.key] = `${f.label} must be at most ${f.max}.`;
        else clean[f.key] = n;
        break;
      }
      case 'dropdown':
      case 'radio': {
        if (typeof raw !== 'string' || !f.options.includes(raw)) errors[f.key] = `Choose a valid option for ${f.label}.`;
        else clean[f.key] = raw;
        break;
      }
      case 'checkbox': {
        const arr = Array.isArray(raw) ? raw : [raw];
        if (!arr.every((v) => typeof v === 'string' && f.options.includes(v))) errors[f.key] = `Choose valid options for ${f.label}.`;
        else clean[f.key] = [...new Set(arr)];
        break;
      }
      case 'date': {
        const d = typeof raw === 'string' ? new Date(raw) : null;
        if (!d || Number.isNaN(d.getTime())) errors[f.key] = `${f.label} must be a valid date.`;
        else clean[f.key] = raw.slice(0, 10);
        break;
      }
      default:
        break;
    }
  }

  return { clean, errors };
}
