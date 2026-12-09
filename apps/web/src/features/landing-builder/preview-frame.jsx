import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
export function PreviewFrame({ device, children }) {
  const container = useRef(null);
  const [available, setAvailable] = useState(0),
    [frame, setFrame] = useState(null);
  const width = device === 'mobile' ? 390 : device === 'tablet' ? 768 : 1200;
  const scale = Math.min(1, available / width);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  function loaded(event) {
    const doc = event.currentTarget.contentDocument;
    for (const element of document.querySelectorAll('style, link[rel="stylesheet"]'))
      doc.head.appendChild(element.cloneNode(true));
    doc.body.style.margin = '0';
    doc.body.style.background = '#fff';
    setFrame(doc.body);
  }
  return (
    <div ref={container} className="scaled-preview-container">
      <div className="scaled-preview" style={{ width: width * scale, height: 900 * scale }}>
        <iframe
          title={`${device} event page preview`}
          srcDoc="<!DOCTYPE html><html lang='en'><head><meta name='viewport' content='width=device-width,initial-scale=1.0'></head><body></body></html>"
          onLoad={loaded}
          style={{ width, height: 900, transform: `scale(${scale})`, transformOrigin: 'top left' }}
        />
        {frame && createPortal(children, frame)}
      </div>
    </div>
  );
}
