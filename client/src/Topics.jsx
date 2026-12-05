import { useEffect, useState } from 'react';
import { api, useGet, today, conf } from './api.js';
import TopicView from './TopicView.jsx';
import { PlanStrip } from './Plan.jsx';
import { Comeback } from './Activity.jsx';
import Rings from './Rings.jsx';
import Checklist from './Checklist.jsx';

export const Card = ({ t, onOpen }) => {
  const late = t.nextReview < today();
  return (
    <div className={`card ${conf(t)}`} role="button" tabIndex={0} onClick={() => onOpen(t)} onKeyDown={e => e.key === 'Enter' && onOpen(t)}>
      <b>{t.title}</b>
      <div className="meta">
        <span className={`pill ${conf(t)}`}>{conf(t)}</span>
        <span className="pill">{t.subject}</span>
        {t.tags.map(x => <span key={x} className="pill">#{x}</span>)}
      </div>
      <small className={late ? 'over' : 'mute'}>{t.difficulty}, revised {t.history.length}x, {late ? 'overdue since' : 'next'} {t.nextReview}</small>
    </div>
  );
};

export function Today({ user, setUser, tick, onChange, onEdit, onReview, onPlan, onFocus, onDelete, hidden = [] }) {
  const [due] = useGet(`/topics?due=${today()}&limit=100`, tick);
  const [s] = useGet(`/topics/stats?today=${today()}`, tick);
  const [open, setOpen] = useState(null);
  const items = (due?.items || []).filter(t => !hidden.includes(t._id));
  const done = s?.doneToday || 0;
  const setGoal = async e => {
    const dailyGoal = +e.target.value;
    if (dailyGoal >= 1 && dailyGoal <= 100) setUser(await api.patch('/auth/me', { dailyGoal }));
  };
  return (
    <>
      <Checklist user={user} tick={tick} onAdd={() => onEdit({})} onPlan={onPlan} />
      <Comeback tick={tick} items={items} onReview={onReview} onFocus={onFocus} />
      <PlanStrip user={user} tick={tick} onPlan={onPlan} onChange={onChange} />
      <Rings user={user} setUser={setUser} tick={tick} />
      <div className="top">
        <h3>Due today ({items.length})</h3>
        {items.length > 0 && <button className="b" onClick={() => onReview(items)}>Start review session</button>}
      </div>
      <div className="grid">{items.map(t => <Card key={t._id} t={t} onOpen={setOpen} />)}</div>
      {due && !items.length && <p className="mute">Nothing due. Add a topic you studied recently, or check Insights for what is coming.</p>}
      {open && <TopicView t={open} onClose={() => setOpen(null)} onChange={onChange} onEdit={t => { setOpen(null); onEdit(t); }} onDelete={onDelete} />}
    </>
  );
}

const LEVELS = [['', 'All'], ['weak', 'Weak'], ['medium', 'Medium'], ['strong', 'Strong']];

export default function Topics({ tick, onChange, onEdit, onDelete, hidden = [] }) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [level, setLevel] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);

  useEffect(() => { const id = setTimeout(() => { setQ(text); setPage(1); }, 300); return () => clearTimeout(id); }, [text]);

  const qs = new URLSearchParams({ page, ...(q && { q }), ...(subject && { subject }), ...(level && { conf: level }) });
  const [data, err] = useGet('/topics?' + qs, tick);
  const [s] = useGet(`/topics/stats?today=${today()}`, tick);
  const subjects = Object.keys(s?.bySubject || {});
  const filtered = Boolean(q || subject || level);
  const clearAll = () => { setText(''); setQ(''); setSubject(''); setLevel(''); setPage(1); };

  return (
    <>
      <div className="fbar">
        <div className="search">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input placeholder="Search titles, notes, tags, code" value={text} onChange={e => setText(e.target.value)} aria-label="Search" />
          {text && <button type="button" className="clear" aria-label="Clear search" onClick={() => setText('')}>&times;</button>}
        </div>
        <div className="seg" role="group" aria-label="Confidence">
          {LEVELS.map(([k, l]) => (
            <button key={k || 'all'} type="button" className={level === k ? 'on' : ''} aria-pressed={level === k} onClick={() => { setLevel(k); setPage(1); }}>
              {k && <i className={`dotc ${k}`} />}{l}
            </button>
          ))}
        </div>
      </div>
      {subjects.length > 0 && (
        <div className="chiprow" role="group" aria-label="Subject">
          {['', ...subjects].map(sj => (
            <button key={sj || 'all'} type="button" className={`chipb ${subject === sj ? 'on' : ''}`} aria-pressed={subject === sj} onClick={() => { setSubject(sj); setPage(1); }}>
              {sj || 'All subjects'}
            </button>
          ))}
        </div>
      )}
      <div className="fcount">
        <span className="mute">{data ? `${data.total} topic${data.total === 1 ? '' : 's'}` : ''}</span>
        {filtered && <button type="button" className="linkbtn" onClick={clearAll}>Clear filters</button>}
      </div>

      {err && <p className="over" role="alert">{err}</p>}
      <div className="grid">{data?.items.filter(t => !hidden.includes(t._id)).map(t => <Card key={t._id} t={t} onOpen={setOpen} />)}</div>
      {data && !data.items.length && <p className="mute">No topics match. Try a different search, or add your first topic.</p>}
      {data?.pages > 1 && (
        <div className="acts">
          <button className="b g" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="mute">Page {data.page} of {data.pages}</span>
          <button className="b g" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
      {open && <TopicView t={open} onClose={() => setOpen(null)} onChange={onChange} onEdit={t => { setOpen(null); onEdit(t); }} onDelete={onDelete} />}
    </>
  );
}
