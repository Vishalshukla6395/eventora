import { PreviewFrame } from './preview-frame';
import { useState } from 'react';
import {
  Monitor,
  Tablet,
  Smartphone,
  Plus,
  Copy,
  Trash2,
  Paintbrush,
  Save,
  LayoutTemplate,
  Layers,
  SlidersHorizontal,
} from 'lucide-react';
import { sectionLabels, newSection } from '@eventora/shared';
import { useEventContext } from '../events/event-workspace';
import { useEventDraft } from '../../hooks/use-event-draft';
import { Button } from '../../components/ui/button';
import { Modal, Confirm } from '../../components/ui/dialog';
import { Field } from '../../components/common/fields';
import { Pending } from '../../components/common/feedback';
import { SortableList } from '../../components/common/sortable-list';
import { LandingRenderer } from '../public-events/landing-renderer';
import { SectionSettings } from './section-settings';
export default function LandingBuilderPage() {
  const { event, tickets } = useEventContext();
  const draft = useEventDraft(event);
  const [selected, setSelected] = useState(event.landing.sections[0]?.id || 'theme');
  const [device, setDevice] = useState('desktop'),
    [add, setAdd] = useState(false),
    [remove, setRemove] = useState(null),
    [pane, setPane] = useState('canvas');
  const landing = draft.input.landing;
  const section = landing.sections.find((s) => s.id === selected);
  const updateLanding = (patch) => draft.update('landing', { ...landing, ...patch });
  const updateSections = (sections) => updateLanding({ sections });
  function select(id) {
    setSelected(id);
    if (window.innerWidth < 1050) setPane('settings');
  }
  return (
    <>
      {draft.guard}
      <div className="builder-toolbar">
        <div>
          <h2>Your page, your way.</h2>
          <span className="save-status" role="status">
            {draft.saving
              ? 'Saving changes…'
              : draft.dirty
                ? 'Unsaved changes'
                : 'All changes saved'}
          </span>
        </div>
        <div className="device-switch" aria-label="Preview size">
          {[
            { id: 'desktop', icon: Monitor },
            { id: 'tablet', icon: Tablet },
            { id: 'mobile', icon: Smartphone },
          ].map((d) => (
            <Button
              key={d.id}
              variant={device === d.id ? 'outline' : 'ghost'}
              size="icon"
              aria-label={`${d.id} preview`}
              aria-pressed={device === d.id}
              onClick={() => setDevice(d.id)}
            >
              <d.icon size={17} />
            </Button>
          ))}
        </div>
        <Button onClick={() => draft.save()} disabled={!draft.dirty || draft.saving}>
          {draft.saving ? (
            <Pending />
          ) : (
            <>
              <Save size={16} />
              Save page
            </>
          )}
        </Button>
      </div>
      <div className="editor-mobile-tabs">
        {[
          { id: 'sections', icon: Layers, label: 'Sections' },
          { id: 'canvas', icon: LayoutTemplate, label: 'Preview' },
          { id: 'settings', icon: SlidersHorizontal, label: 'Settings' },
        ].map((p) => (
          <button
            key={p.id}
            onClick={() => setPane(p.id)}
            className={pane === p.id ? 'active' : ''}
          >
            <p.icon size={16} />
            {p.label}
          </button>
        ))}
      </div>
      <div className={`landing-editor pane-${pane}`}>
        <aside className="editor-sections">
          <div className="editor-pane-title">
            <h3>Page sections</h3>
            <span>{landing.sections.length}/30</span>
          </div>
          <button
            className={`theme-select ${selected === 'theme' ? 'active' : ''}`}
            onClick={() => select('theme')}
          >
            <Paintbrush size={16} />
            Theme & appearance
          </button>
          <SortableList items={landing.sections} onChange={updateSections}>
            {(s) => (
              <button
                className={`section-list-button ${selected === s.id ? 'active' : ''} ${!s.enabled ? 'hidden-section' : ''}`}
                onClick={() => select(s.id)}
              >
                <span className="section-type-icon">
                  <LayoutTemplate size={14} />
                </span>
                <span>{sectionLabels[s.type]}</span>
              </button>
            )}
          </SortableList>
          <Button
            variant="outline"
            className="add-section-button"
            onClick={() => setAdd(true)}
            disabled={landing.sections.length >= 30}
          >
            <Plus size={16} />
            Add section
          </Button>
          <p className="editor-tip">
            Drag to reorder, or use the up and down controls. Select any section to make it yours.
          </p>
        </aside>
        <div className="editor-canvas">
          <div className="browser-chrome">
            <span>
              <i />
              <i />
              <i />
            </span>
            <small>eventora / {event.slug}</small>
            <span className="canvas-label">LIVE PREVIEW</span>
          </div>
          <div className={`preview-frame preview-${device}`}>
            <PreviewFrame device={device}>
              <LandingRenderer
                event={draft.input}
                tickets={tickets}
                selectedId={selected}
                onSelect={select}
              />
            </PreviewFrame>
          </div>
          <p className="canvas-footnote">
            This preview uses the same renderer as your public event page.
          </p>
        </div>
        <aside className="editor-properties">
          <div className="editor-pane-title">
            <h3>{section ? sectionLabels[section.type] : 'Theme & appearance'}</h3>
            <SlidersHorizontal size={16} />
          </div>
          <div className="editor-properties-body">
            {section ? (
              <>
                <SectionSettings
                  section={section}
                  onChange={(s) =>
                    updateSections(landing.sections.map((old) => (old.id === s.id ? s : old)))
                  }
                />
                <div className="section-actions">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={landing.sections.length >= 30}
                    onClick={() => {
                      const copy = { ...structuredClone(section), id: crypto.randomUUID() };
                      const index = landing.sections.findIndex((s) => s.id === section.id);
                      const sections = [...landing.sections];
                      sections.splice(index + 1, 0, copy);
                      updateSections(sections);
                      setSelected(copy.id);
                    }}
                  >
                    <Copy size={14} />
                    Duplicate
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove selected section"
                    onClick={() => setRemove(section.id)}
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </>
            ) : (
              <div className="form-stack">
                <Field label="Page template">
                  {(id) => (
                    <div id={id} className="template-choices">
                      {['conference', 'gathering'].map((t) => (
                        <button
                          key={t}
                          className={`template-choice ${landing.template === t ? 'active' : ''}`}
                          aria-pressed={landing.template === t}
                          onClick={() => updateLanding({ template: t })}
                        >
                          <div className={`template-mini template-mini-${t}`}>
                            <span />
                            <span />
                            <span />
                          </div>
                          <strong>{t === 'conference' ? 'The Conference' : 'The Gathering'}</strong>
                          <small>
                            {t === 'conference'
                              ? 'Bold. Editorial. A meeting of minds.'
                              : 'Open. Warm. A place for your people.'}
                          </small>
                        </button>
                      ))}
                    </div>
                  )}
                </Field>
                <Field label="Brand accent">
                  {(id) => (
                    <div className="color-input">
                      <input
                        id={id}
                        type="color"
                        value={landing.accent}
                        onChange={(e) => updateLanding({ accent: e.target.value })}
                      />
                      <code>{landing.accent.toUpperCase()}</code>
                    </div>
                  )}
                </Field>
                <Field label="Typography">
                  {(id) => (
                    <select
                      id={id}
                      value={landing.font}
                      onChange={(e) => updateLanding({ font: e.target.value })}
                    >
                      <option value="sans">Modern sans — clean & confident</option>
                      <option value="serif">Editorial serif — warm & expressive</option>
                    </select>
                  )}
                </Field>
                <p className="editor-tip">
                  Theme changes apply across your whole page. Your content stays in place when you
                  switch templates.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
      <Modal
        open={add}
        onOpenChange={setAdd}
        title="Make room for a little more."
        description="Choose a section to add to your event page."
      >
        <div className="section-picker">
          {Object.entries(sectionLabels).map(([type, label]) => (
            <button
              key={type}
              onClick={() => {
                const section = newSection(type);
                updateSections([...landing.sections, section]);
                select(section.id);
                setAdd(false);
              }}
            >
              <LayoutTemplate size={20} />
              <span>{label}</span>
              <Plus size={16} />
            </button>
          ))}
        </div>
      </Modal>
      <Confirm
        open={!!remove}
        onOpenChange={(v) => {
          if (!v) setRemove(null);
        }}
        title="Remove this section?"
        description="The section will be removed from this draft. Save the page to apply the change."
        confirmLabel="Remove section"
        destructive
        onConfirm={() => {
          updateSections(landing.sections.filter((s) => s.id !== remove));
          setSelected('theme');
          setRemove(null);
        }}
      />
    </>
  );
}
