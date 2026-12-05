import { useState } from 'react';
import { useGet, today } from './api.js';

const KEY = 'revise.checklist.dismissed';

// Shows on the Today page for new accounts until the basics are done, or until dismissed.
export default function Checklist({ user, tick, onAdd, onPlan }) {
  const [hide, setHide] = useState(() => localStorage.getItem(KEY) === '1');
  const [s] = useGet(`/topics/stats?today=${today()}`, tick);
  if (hide || !s) return null;
  const steps = [
    ['Add your first topic', s.total > 0, onAdd, 'Add topic'],
    ['Write your "why"', Boolean(user.why), onPlan, 'Open Plan'],
    ['Set a deadline you are working toward', Boolean(user.targetDate), onPlan, 'Open Plan']
  ];
  const done = steps.filter(x => x[1]).length;
  if (done === steps.length) return null;
  return (
    <div className="blk">
      <div className="top"><b>Getting started, {done} of {steps.length}</b><button type="button" className="linkbtn" onClick={() => { localStorage.setItem(KEY, '1'); setHide(true); }}>Dismiss</button></div>
      <div className="bar"><i style={{ width: (done / steps.length) * 100 + '%' }} /></div>
      {steps.map(([label, ok, run, cta]) => (
        <div className={`task ${ok ? 'done' : ''}`} key={label}>
          <span aria-hidden="true">{ok ? '\u2713' : '\u25CB'}</span>
          <span>{label}</span>
          {ok ? <span /> : <button type="button" className="b g q" onClick={run}>{cta}</button>}
        </div>
      ))}
    </div>
  );
}
