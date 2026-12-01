import { api, useGet, today } from './api.js';
import { hm } from './Focus.jsx';
import { useState } from 'react';

function Ring({ pct, label, value, color, children }) {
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
      {children}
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
    const dailyGoal = Math.round(+e.target.value);
    if (dailyGoal >= 1 && dailyGoal <= 100 && dailyGoal !== user.dailyGoal) setUser(await api.patch('/auth/me', { dailyGoal }));
  };
  const setFocus = e => {
    const m = Math.min(720, Math.max(10, Math.round(+e.target.value) || 120));
    setFocusGoal(m); localStorage.setItem('revise.focusGoal', String(m));
  };
  return (
    <div className="blk">
      <div className="rings">
        <Ring label="Revisions" pct={done / user.dailyGoal} value={`${done} of ${user.dailyGoal}`} color="var(--ac)">
          <label className="goalfield">Goal <input type="number" min="1" max="100" key={user.dailyGoal} defaultValue={user.dailyGoal} onBlur={setGoal} aria-label="Daily revision goal" /></label>
        </Ring>
        <Ring label="Tasks" pct={tTotal ? tDone / tTotal : 0} value={tTotal ? `${tDone} of ${tTotal}` : 'none planned'} color="var(--pop)">
          <span className="goalfield mute">from your plan</span>
        </Ring>
        <Ring label="Focus" pct={sec / (focusGoal * 60)} value={`${hm(sec)} of ${focusGoal}m`} color="var(--sun)">
          <label className="goalfield">Goal <input type="number" min="10" max="720" key={focusGoal} defaultValue={focusGoal} onBlur={setFocus} aria-label="Daily focus goal in minutes" /> min</label>
        </Ring>
      </div>
      {s?.streak > 0 && <p className="mute" style={{ textAlign: 'center', margin: '12px 0 0' }}>{s.streak} day revision streak</p>}
    </div>
  );
}
