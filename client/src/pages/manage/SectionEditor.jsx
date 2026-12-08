import { Field, ImageInput, RowActions, move } from '../../components/ui.jsx';

// Editable columns for each list-type section
const LISTS = {
  schedule: [['time', 'Time'], ['title', 'Title'], ['description', 'Description']],
  speakers: [['name', 'Name'], ['role', 'Role'], ['bio', 'Bio'], ['photo', 'Photo', 'image']],
  sponsors: [['name', 'Name'], ['link', 'Website (https://…)'], ['logo', 'Logo', 'image']],
  faqs: [['q', 'Question'], ['a', 'Answer']],
};
const TEXTS = {
  about: [['text', 'Text', 'long']],
  venue: [['text', 'Address / directions', 'long'], ['mapUrl', 'Map link (https://…)']],
  contact: [['text', 'Note'], ['email', 'Email'], ['phone', 'Phone']],
};

function Input({ spec: [, label, kind], value = '', onChange }) {
  if (kind === 'image') return <ImageInput label={label} value={value} onChange={onChange} />;
  return (
    <Field label={label}>
      {kind === 'long'
        ? <textarea rows={4} value={value} onChange={(e) => onChange(e.target.value)} />
        : <input value={value} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

export default function SectionEditor({ type, content, onChange }) {
  if (TEXTS[type]) {
    return TEXTS[type].map((spec) => (
      <Input key={spec[0]} spec={spec} value={content[spec[0]]} onChange={(v) => onChange({ ...content, [spec[0]]: v })} />
    ));
  }

  const items = content.items || [];
  const setItems = (next) => onChange({ ...content, items: next });
  const setValue = (index, key, value) => setItems(items.map((it, n) => (n === index ? { ...it, [key]: value } : it)));

  return (
    <>
      {items.map((item, i) => (
        <fieldset key={i}>
          <RowActions
            index={i}
            length={items.length}
            onMove={(n, step) => setItems(move(items, n, step))}
            onRemove={() => setItems(items.filter((_, n) => n !== i))}
          />
          {LISTS[type].map((spec) => (
            <Input key={spec[0]} spec={spec} value={item[spec[0]]} onChange={(v) => setValue(i, spec[0], v)} />
          ))}
        </fieldset>
      ))}
      <button type="button" onClick={() => setItems([...items, {}])}>+ Add item</button>
    </>
  );
}
