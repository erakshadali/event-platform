import { useState } from 'react';
import LandingView from '../../components/LandingView.jsx';
import SaveBar from '../../components/SaveBar.jsx';
import useSave from '../../components/useSave.js';
import { Field, ImageInput, RowActions, move } from '../../components/ui.jsx';
import SectionEditor from './SectionEditor.jsx';

const SECTION_NAMES = {
  about: 'About the Event', schedule: 'Event Schedule', speakers: 'Speakers & Guests', sponsors: 'Sponsors',
  venue: 'Venue Details', faqs: 'FAQs', contact: 'Contact Information',
};
const FONTS = [
  ['Inter, system-ui, sans-serif', 'Modern sans'], ['Georgia, serif', 'Serif'],
  ['"Trebuchet MS", sans-serif', 'Trebuchet'], ['"Courier New", monospace', 'Monospace'],
];

// React needs a stable key per section, including ones not saved yet
const withKeys = (sections) => sections.map((s) => ({ ...s, key: s._id || crypto.randomUUID() }));

export default function PageBuilder({ event, onSave }) {
  const [page, setPage] = useState(() => ({ ...event.landing, sections: withKeys(event.landing.sections) }));
  const [bannerUrl, setBannerUrl] = useState(event.bannerUrl);
  const [highlights, setHighlights] = useState(event.landing.highlights.join('\n'));

  const draft = { ...page, highlights: highlights.split('\n').map((h) => h.trim()).filter(Boolean) };
  const state = useSave(() => onSave({ ...draft, bannerUrl }));

  const set = (patch) => setPage((p) => ({ ...p, ...patch }));
  const setTheme = (patch) => set({ theme: { ...page.theme, ...patch } });
  const setSections = (sections) => set({ sections });
  const update = (i, patch) => setSections(page.sections.map((s, n) => (n === i ? { ...s, ...patch } : s)));
  const addSection = (type) =>
    setSections([...page.sections, { key: crypto.randomUUID(), type, title: SECTION_NAMES[type], enabled: true, content: {} }]);

  return (
    <div className="builder">
      <div className="card">
        <Field label="Template">
          <select value={page.template} onChange={(e) => set({ template: e.target.value })}>
            <option value="classic">Classic (centred)</option>
            <option value="modern">Modern (left aligned, cards)</option>
          </select>
        </Field>
        <Field label="Heading"><input value={page.heading} onChange={(e) => set({ heading: e.target.value })} /></Field>
        <Field label="Subheading"><input value={page.subheading} onChange={(e) => set({ subheading: e.target.value })} /></Field>
        <Field label="Highlights (one per line)">
          <textarea rows={3} value={highlights} onChange={(e) => setHighlights(e.target.value)} />
        </Field>
        <ImageInput label="Banner image" value={bannerUrl} onChange={setBannerUrl} />
        <div className="cols">
          <Field label="Main colour">
            <input type="color" value={page.theme.primaryColor} onChange={(e) => setTheme({ primaryColor: e.target.value })} />
          </Field>
          <Field label="Background">
            <input type="color" value={page.theme.backgroundColor} onChange={(e) => setTheme({ backgroundColor: e.target.value })} />
          </Field>
          <Field label="Font">
            <select value={page.theme.fontFamily} onChange={(e) => setTheme({ fontFamily: e.target.value })}>
              {FONTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
        </div>

        <h2>Sections</h2>
        {page.sections.map((s, i) => (
          <details key={s.key} className="block">
            <summary>
              <input type="checkbox" checked={s.enabled} onChange={(e) => update(i, { enabled: e.target.checked })} aria-label={`Show ${s.title}`} />
              {' '}{s.title || SECTION_NAMES[s.type]}
              <RowActions
                index={i}
                length={page.sections.length}
                onMove={(n, step) => setSections(move(page.sections, n, step))}
                onRemove={() => setSections(page.sections.filter((_, n) => n !== i))}
              />
            </summary>
            <Field label="Section title"><input value={s.title} onChange={(e) => update(i, { title: e.target.value })} /></Field>
            <SectionEditor type={s.type} content={s.content || {}} onChange={(content) => update(i, { content })} />
          </details>
        ))}
        <Field label="Add a section">
          <select value="" onChange={(e) => addSection(e.target.value)}>
            <option value="" disabled>Choose a section…</option>
            {Object.entries(SECTION_NAMES).map(([type, name]) => <option key={type} value={type}>{name}</option>)}
          </select>
        </Field>
        <SaveBar state={state} label="Save page" />
      </div>
      <div className="preview">
        <p className="muted">Live preview (visible only to you until published)</p>
        <LandingView event={{ ...event, bannerUrl, landing: draft }} />
      </div>
    </div>
  );
}
