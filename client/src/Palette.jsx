import { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { Modal } from './TopicView.jsx';

export default function Palette({ commands, onOpenTopic, onClose }) {
  const [q, setQ] = useState('');
  const [topics, setTopics] = useState([]);
  const [i, setI] = useState(0);

  useEffect(() => {
    if (q.trim().length < 2) { setTopics([]); return; }
    let live = true;
    const id = setTimeout(() => {
      api.get('/topics?limit=5&q=' + encodeURIComponent(q.trim())).then(r => live && setTopics(r.items)).catch(() => {});
    }, 200);
    return () => { live = false; clearTimeout(id); };
  }, [q]);
  useEffect(() => setI(0), [q]);

  const items = useMemo(() => [
    ...commands.filter(c => c.label.toLowerCase().includes(q.trim().toLowerCase())).map(c => ({ ...c, kind: 'command' })),
    ...topics.map(t => ({ label: t.title, hint: `Topic, ${t.subject}`, kind: 'topic', run: () => onOpenTopic(t) }))
  ], [commands, topics, q, onOpenTopic]);

  const pick = it => { onClose(); it.run(); };
  const onKey = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => Math.min(items.length - 1, x + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => Math.max(0, x - 1)); }
    else if (e.key === 'Enter' && items[i]) { e.preventDefault(); pick(items[i]); }
  };

  return (
    <Modal onClose={onClose}>
      <input autoFocus placeholder="Type a command, or search your topics..." value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKey} aria-label="Command palette" />
      <div className="pal-list" role="listbox">
        {items.map((it, k) => (
          <button key={`${it.kind}-${it.label}-${k}`} role="option" aria-selected={k === i} className={`pal-item ${k === i ? 'on' : ''}`} onMouseEnter={() => setI(k)} onClick={() => pick(it)}>
            <span>{it.label}</span><small className="mute">{it.hint}</small>
          </button>
        ))}
        {!items.length && <p className="mute">No matches.</p>}
      </div>
      <small className="mute">Up and Down to move, Enter to choose, Esc to close.</small>
    </Modal>
  );
}
