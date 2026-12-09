import { Plus, Trash2 } from 'lucide-react';
import { TextField, ImageField } from '../../components/common/fields';
import { Button } from '../../components/ui/button';
export function SectionSettings({ section, onChange }) {
  function update(key, value) {
    onChange({ ...section, [key]: value });
  }
  const entries = Object.entries(section).filter(
    ([key]) => !['id', 'enabled', 'type', 'items'].includes(key),
  );
  const items = 'items' in section ? section.items : null;
  return (
    <div className="section-settings form-stack">
      <label className="toggle-row">
        <input
          type="checkbox"
          checked={section.enabled}
          onChange={(e) => update('enabled', e.target.checked)}
        />
        Show this section
      </label>
      {entries.map(([key, value]) =>
        key === 'image' ? (
          <ImageField
            key={key}
            label="Image"
            value={String(value)}
            onChange={(v) => update(key, v)}
          />
        ) : (
          <TextField
            key={key}
            label={
              key === 'body'
                ? 'Description'
                : key === 'buttonLabel'
                  ? 'Button label'
                  : key[0].toUpperCase() + key.slice(1)
            }
            value={String(value)}
            onChange={(v) => update(key, v)}
            multiline={['body', 'subtitle', 'address', 'description'].includes(key)}
          />
        ),
      )}
      {items && (
        <div className="repeater">
          <h4>Content items</h4>
          {items.map((item, index) => (
            <div className="repeater-item" key={index}>
              <div className="row-between">
                <strong>Item {index + 1}</strong>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Remove content item ${index + 1}`}
                  onClick={() =>
                    update(
                      'items',
                      items.filter((_, i) => i !== index),
                    )
                  }
                >
                  <Trash2 size={14} />
                </Button>
              </div>
              {Object.entries(item).map(([key, value]) =>
                key === 'image' ? (
                  <ImageField
                    key={key}
                    label="Image"
                    value={String(value)}
                    onChange={(v) =>
                      update(
                        'items',
                        items.map((row, i) => (i === index ? { ...row, [key]: v } : row)),
                      )
                    }
                  />
                ) : (
                  <TextField
                    key={key}
                    label={key[0].toUpperCase() + key.slice(1)}
                    value={String(value)}
                    multiline={['description', 'answer'].includes(key)}
                    onChange={(v) =>
                      update(
                        'items',
                        items.map((row, i) => (i === index ? { ...row, [key]: v } : row)),
                      )
                    }
                  />
                ),
              )}
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            disabled={items.length >= 12}
            onClick={() => {
              const blank =
                section.type === 'speakers'
                  ? { name: 'New speaker', role: '', image: '' }
                  : section.type === 'sponsors'
                    ? { name: 'New sponsor', image: '' }
                    : section.type === 'faq'
                      ? { question: 'Your question', answer: '' }
                      : section.type === 'schedule'
                        ? { time: '12:00', title: 'New session', description: '' }
                        : { title: 'New highlight', description: '' };
              update('items', [...items, blank]);
            }}
          >
            <Plus size={14} />
            Add item
          </Button>
        </div>
      )}
    </div>
  );
}
