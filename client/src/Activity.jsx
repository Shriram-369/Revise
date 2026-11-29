import { useState } from 'react';
import { api, useGet, today } from './api.js';
import { addDays, mondayOf } from './Plan.jsx';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Activity({ setUser, tick }) {
  const [n, setN] = useState(0);
  const [msg, setMsg] = useState('');
  const [d, err] = useGet(`/activity?today=${today()}`, `${tick}-${n}`);
  if (!d) return <p className="mute">{err || 'Loading...'}</p>;

  const act = new Set(d.active), rests = new Set(d.rest);
  const t0 = today(), mon = mondayOf(t0), start = addDays(mon, -7 * 15);
  const isRest = x => rests.has(x) || (d.restWeekday >= 0 && new Date(x + 'T00:00').getDay() === d.restWeekday);
  const cells = [];
  for (let x = start; x <= addDays(mon, 6); x = addDays(x, 1)) {
    let c = 'fut';
    if (x <= t0) c = act.has(x) ? 'on' : isRest(x) ? 'rest' : x < d.since ? 'pre' : x === t0 ? 'tod' : 'miss';
    cells.push([x, c]);
  }

  const label = (x, c) => ({
    on: 'studied', rest: rests.has(x) ? 'rest day (click to undo)' : 'weekly rest day', miss: 'no study (click to mark as a rest day)',
    tod: 'today (click to mark as a rest day)', fut: 'upcoming (click to plan a rest day)', pre: 'before you started'
  }[c] + `, ${x}`);
  const toggle = async (x, c) => {
    if (c === 'on' || c === 'pre') return;
    setMsg('');
    try {
      if (c === 'rest' && !rests.has(x)) { setMsg('That is your weekly rest day. You can change it below.'); return; }
      if (c === 'rest') await api.del(`/activity/rest/${x}`);
      else await api.post('/activity/rest', { date: x });
      setN(v => v + 1);
    } catch (e) { setMsg(e.message); }
  };

  const worst = d.weekday.total.map((t, i) => ({ i, t, m: d.weekday.missed[i], r: t ? d.weekday.missed[i] / t : 0 }))
    .filter(x => x.t >= 3).sort((a, b) => b.r - a.r)[0];
  const pattern = !worst ? 'Not enough days yet to see a weekday pattern.'
    : worst.r >= 0.3 ? `You skip ${DAYS[worst.i]}s most often (${worst.m} of the last ${worst.t}). Plan something small for those days, or make it your rest day.`
    : 'No weekday stands out. Your study is spread evenly.';

  return (
    <>
      <div className="stats">
        <div><b>{d.current}</b>active-day streak</div>
        <div><b>{d.best}</b>best streak</div>
        <div><b>{d.monthActive}/{d.monthDays}</b>active days this month</div>
      </div>
      <p className="mute">A day is active if you revised, logged study time or finished a planned task. Rest days never break a streak.</p>
      <div className="act-cal" role="group" aria-label="Activity for the last 16 weeks">
        {cells.map(([x, c]) => (
          <button type="button" key={x} className={`cell ${c}`} title={label(x, c)} aria-label={label(x, c)} disabled={c === 'on' || c === 'pre'} onClick={() => toggle(x, c)} />
        ))}
      </div>
      <div className="legend"><i className="cell on" /> studied <i className="cell rest" /> rest <i className="cell miss" /> no study</div>
      <p>{pattern}</p>
      <div className="acts">
        <label style={{ margin: 0 }}>Weekly rest day{' '}
          <select style={{ width: 'auto' }} value={d.restWeekday} onChange={async e => { setUser(await api.patch('/auth/me', { restWeekday: +e.target.value })); setN(v => v + 1); }}>
            <option value={-1}>None</option>
            {DAYS.map((nm, i) => <option key={nm} value={i}>{nm}</option>)}
          </select>
        </label>
        <button className="b g" onClick={() => toggle(t0, act.has(t0) ? 'on' : isRest(t0) ? 'rest' : 'tod')}>Rest today</button>
      </div>
      {msg && <p className="over" role="alert">{msg}</p>}
    </>
  );
}

// Gentle nudge on the Today page after a gap. No guilt, just a small restart.
export function Comeback({ tick, items, onReview, onFocus }) {
  const [d] = useGet(`/activity?today=${today()}`, tick);
  if (!d) return null;
  if (d.gap === 1) return <p className="mute">You missed yesterday. The only rule: never miss twice in a row.</p>;
  if (d.gap < 2) return null;
  const k = Math.min(3, items.length);
  return (
    <div className="blk comeback">
      <b>Welcome back. It has been {d.gap} days.</b>
      <p className="mute">No catching up needed. Restart small:</p>
      <div className="acts">
        {k > 0 && <button className="b" onClick={() => onReview(items.slice(0, k))}>Revise {k} overdue topic{k === 1 ? '' : 's'}</button>}
        <button className="b g" onClick={onFocus}>One focus session</button>
      </div>
    </div>
  );
}
