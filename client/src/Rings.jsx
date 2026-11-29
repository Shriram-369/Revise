import { useState } from 'react';
import { api, useGet, today } from './api.js';
import { hm } from './Focus.jsx';

function Ring({ pct, label, value, color }) {
  const r = 34, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
  return (
    <div className="ring">
      <svg viewBox="0 0 80 80" width="88" height="88" role="img" aria-label={`${label}: ${value}`}>
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--line)" strokeWidth="8" />
        <circle cx="40" cy="40" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - p)} transform="rotate(-90 40 40)" style={{ transition: 'stroke-dashoffset .6s' }} />
        <text x="40" y="45" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--ink)">{Math.round(p * 100)}%</text>
      </svg>
      <b>{label}</b>
      <small className="mute">{value}</small>
    </div>
  );
}

export default function Rings({ user, setUser, tick }) {
  const [s] = useGet(`/topics/stats?today=${today()}`, tick);
  const [tasks] = useGet(`/plan/tasks?date=${today()}`, tick);
  const [f] = useGet(`/sessions/summary?today=${today()}`, tick);
  const [focusGoal, setFocusGoal] = useState(() => +localStorage.getItem('revise.focusGoal') || 120);
  const done = s?.doneToday || 0;
  const tDone = (tasks || []).filter(t => t.done).length, tTotal = (tasks || []).length;
  const sec = f?.today || 0;
  const setGoal = async e => {
    const dailyGoal = +e.target.value;
    if (dailyGoal >= 1 && dailyGoal <= 100) setUser(await api.patch('/auth/me', { dailyGoal }));
  };
  const setFocus = e => {
    const m = Math.min(720, Math.max(10, Math.round(+e.target.value) || 120));
    setFocusGoal(m); localStorage.setItem('revise.focusGoal', String(m));
  };
  return (
    <div className="blk">
      <div className="rings">
        <Ring label="Revisions" pct={done / user.dailyGoal} value={`${done} of ${user.dailyGoal}`} color="var(--ac)" />
        <Ring label="Tasks" pct={tTotal ? tDone / tTotal : 0} value={tTotal ? `${tDone} of ${tTotal}` : 'none planned'} color="var(--pop)" />
        <Ring label="Focus" pct={sec / (focusGoal * 60)} value={`${hm(sec)} of ${focusGoal}m`} color="var(--sun)" />
      </div>
      <details className="fold"><summary>Goals</summary>
      <div className="acts goals">
        <label>Revision goal <input className="num" type="number" min="1" max="100" defaultValue={user.dailyGoal} onBlur={setGoal} /></label>
        <label>Focus goal (min) <input className="num" type="number" min="10" max="720" defaultValue={focusGoal} onBlur={setFocus} /></label>
        {s?.streak > 0 && <span className="mute">{s.streak} day revision streak</span>}
      </div>
      </details>
    </div>
  );
}
