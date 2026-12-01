import { useState } from 'react';
import { api, useGet, today } from './api.js';
import { hm } from './Focus.jsx';

export const addDays = (d, n) => { const x = new Date(d + 'T00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA'); };
export const mondayOf = d => { const x = new Date(d + 'T00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toLocaleDateString('en-CA'); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 864e5);

const Progress = ({ label, done, total }) => (
  <div>
    <div className="top"><span>{label}</span><small className="mute">{done}/{total} done</small></div>
    <div className="bar"><i style={{ width: total ? (done / total) * 100 + '%' : '0%' }} /></div>
  </div>
);

function Why({ user, setUser }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(user.why || '');
  const save = async () => { setUser(await api.patch('/auth/me', { why: v.trim() })); setEdit(false); };
  if (user.why && !edit) {
    return <><blockquote className="why">{user.why}</blockquote><button className="b g" onClick={() => setEdit(true)}>Edit my why</button></>;
  }
  return (
    <div className="blk">
      <label>Why are you doing this? Write the real reason, so you can read it on the days you don't feel like it.
        <textarea className="prose" rows={2} maxLength={300} value={v} onChange={e => setV(e.target.value)} placeholder="Example: I want a job where I choose my own work." />
      </label>
      <button className="b" onClick={save}>Save my why</button>
    </div>
  );
}

function TaskRow({ t, onChange, setMsg }) {
  const run = async fn => { try { await fn(); onChange(); } catch (x) { setMsg(x.message); } };
  return (
    <div className={`task ${t.done ? 'done' : ''}`}>
      <input type="checkbox" checked={t.done} aria-label="Done" onChange={() => run(() => api.put(`/plan/tasks/${t._id}`, { done: !t.done }))} />
      <div>
        <b>{t.title}</b>{t.time && <small className="mute"> at {t.time}</small>}
        {t.cost && <div><small className="mute">At the cost of: {t.cost}</small></div>}
      </div>
      <button className="b g" aria-label="Delete task" onClick={() => run(() => api.del(`/plan/tasks/${t._id}`))}>&times;</button>
    </div>
  );
}

function Planner({ a, b, bump }) {
  const [day, setDay] = useState('today');
  const [f, setF] = useState({ title: '', time: '', cost: '' });
  const [msg, setMsg] = useState('');
  const date = day === 'today' ? today() : addDays(today(), 1);
  const list = (day === 'today' ? a : b) || [];
  const openToday = (a || []).filter(t => !t.done).length;
  const add = async e => {
    e.preventDefault(); setMsg('');
    try { await api.post('/plan/tasks', { date, ...f }); setF({ title: '', time: '', cost: '' }); bump(); }
    catch (x) { setMsg(x.message); }
  };
  const carry = async () => {
    try { await api.post('/plan/tasks/carry', { from: today(), to: addDays(today(), 1) }); bump(); }
    catch (x) { setMsg(x.message); }
  };
  return (
    <>
      <div className="acts">
        <button className={`b ${day === 'today' ? '' : 'g'}`} onClick={() => setDay('today')}>Today</button>
        <button className={`b ${day === 'tomorrow' ? '' : 'g'}`} onClick={() => setDay('tomorrow')}>Tomorrow</button>
      </div>
      <p className="mute">Pick 3 or 4 tasks that really matter. Planning tomorrow tonight means you start without deciding.</p>
      <div className="blk">
        {list.map(t => <TaskRow key={t._id} t={t} onChange={bump} setMsg={setMsg} />)}
        {!list.length && <p className="mute">Nothing planned for {day} yet.</p>}
      </div>
      {list.length < 4 ? (
        <form className="blk" onSubmit={add}>
          <div className="two">
            <input required maxLength={200} placeholder="Task, e.g. Solve 5 tree problems" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} aria-label="Task" />
            <input type="time" value={f.time} onChange={e => setF({ ...f, time: e.target.value })} aria-label="Time (optional)" />
          </div>
          <input style={{ margin: '8px 0' }} maxLength={200} placeholder="At the cost of... (optional), e.g. 1 hour of scrolling" value={f.cost} onChange={e => setF({ ...f, cost: e.target.value })} aria-label="At the cost of" />
          <button className="b">Add task</button>
        </form>
      ) : <p className="mute">4 tasks planned. Finish or remove one to add another.</p>}
      {day === 'tomorrow' && openToday > 0 && <button className="b g" onClick={carry}>Carry over {openToday} unfinished from today</button>}
      {msg && <p className="over" role="alert">{msg}</p>}
    </>
  );
}

function GoalList({ level, period, label, hint }) {
  const [n, setN] = useState(0);
  const [title, setTitle] = useState('');
  const [msg, setMsg] = useState('');
  const [list] = useGet(`/plan/goals?level=${level}&period=${period}`, n);
  const items = list || [];
  const run = async fn => { setMsg(''); try { await fn(); setN(x => x + 1); } catch (x) { setMsg(x.message); } };
  return (
    <div className="blk">
      <Progress label={label} done={items.filter(g => g.done).length} total={items.length} />
      {items.map(g => (
        <div className={`task ${g.done ? 'done' : ''}`} key={g._id}>
          <input type="checkbox" checked={g.done} aria-label="Done" onChange={() => run(() => api.put(`/plan/goals/${g._id}`, { done: !g.done }))} />
          <span>{g.title}</span>
          <button className="b g" aria-label="Delete goal" onClick={() => run(() => api.del(`/plan/goals/${g._id}`))}>&times;</button>
        </div>
      ))}
      <form className="srow" onSubmit={e => { e.preventDefault(); if (title.trim()) run(async () => { await api.post('/plan/goals', { level, period, title }); setTitle(''); }); }}>
        <input placeholder={hint} maxLength={200} value={title} onChange={e => setTitle(e.target.value)} aria-label={`Add ${level} goal`} />
        <button className="b g">Add</button>
      </form>
      {msg && <p className="over" role="alert">{msg}</p>}
    </div>
  );
}

function Target({ user, setUser }) {
  const [title, setTitle] = useState(user.targetTitle || '');
  const [dt, setDt] = useState(user.targetDate || '');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [s] = useGet(`/topics/stats?today=${today()}`, 0);
  const has = Boolean(user.targetDate);
  const left = has ? daysBetween(today(), user.targetDate) : 0;
  const set = user.targetSet || today();
  const span = has ? Math.max(1, daysBetween(set, user.targetDate)) : 1;
  const elapsed = Math.max(0, Math.min(span, daysBetween(set, today())));
  const total = Math.max(1, Math.ceil(span / 7));
  const gone = Math.min(total, Math.floor(elapsed / 7));

  const save = async e => {
    e.preventDefault(); setMsg('');
    if (!dt) { setMsg('Pick a date for your deadline.'); return; }
    if (dt < today()) { setMsg('That date has already passed. Pick today or a later date.'); return; }
    const name = title.trim() || 'My deadline';
    setBusy(true);
    try {
      const start = dt === user.targetDate && user.targetSet ? user.targetSet : today();
      setUser(await api.patch('/auth/me', { targetTitle: name, targetDate: dt, targetSet: start }));
      setTitle(name);
      setMsg('Saved.');
    } catch (x) { setMsg(x.message); } finally { setBusy(false); }
  };
  const clear = async () => {
    setBusy(true); setMsg('');
    try { setUser(await api.patch('/auth/me', { targetTitle: '', targetDate: '', targetSet: '' })); setTitle(''); setDt(''); }
    catch (x) { setMsg(x.message); } finally { setBusy(false); }
  };

  return (
    <div>
      <form className="blk" onSubmit={save}>
        <div className="two">
          <label>What is the deadline?<input maxLength={100} placeholder="Placement drive, interview, exam" value={title} onChange={e => setTitle(e.target.value)} /></label>
          <label>Date<input type="date" min={today()} value={dt} onChange={e => setDt(e.target.value)} /></label>
        </div>
        <div className="acts">
          <button className="b" disabled={busy}>{has ? 'Update deadline' : 'Save deadline'}</button>
          {has && <button type="button" className="b g" disabled={busy} onClick={clear}>Clear</button>}
          {msg && <small className={msg === 'Saved.' ? 'mute' : 'over'} role="status">{msg}</small>}
        </div>
      </form>
      {has && (
        <div className="blk">
          <p className="count">{left > 0 ? `${left} day${left === 1 ? '' : 's'} left` : left === 0 ? 'It is today!' : `Passed ${-left} day${left === -1 ? '' : 's'} ago`}</p>
          <p className="mute">{user.targetTitle || 'Your deadline'}, on {new Date(user.targetDate + 'T00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.</p>
          <div className="bar" role="progressbar" aria-valuenow={Math.round((elapsed / span) * 100)} aria-valuemin="0" aria-valuemax="100"><i style={{ width: (elapsed / span) * 100 + '%' }} /></div>
          {s && <p>You have <b>{s.weak}</b> weak topic{s.weak === 1 ? '' : 's'} and <b>{s.dueNow}</b> due for revision now.</p>}
          {total <= 156 && left >= 0 && (
            <>
              <div className="weeks" role="img" aria-label={`${gone} of ${total} weeks passed`}>
                {Array.from({ length: total }, (_, i) => <i key={i} className={i < gone ? 'gone' : i === gone ? 'now' : ''} />)}
              </div>
              <small className="mute">Each square is one week. Filled squares are behind you.</small>
            </>
          )}
          {left < 0 && <p className="mute">This deadline has passed. Set a new one above.</p>}
        </div>
      )}
    </div>
  );
}

function ReviewForm({ week, data }) {
  const [sac, setSac] = useState(data.review.sacrificed);
  const [chg, setChg] = useState(data.review.change);
  const [msg, setMsg] = useState('');
  const st = data.stats;
  const save = async () => {
    try { await api.put('/plan/review', { week, sacrificed: sac, change: chg }); setMsg('Saved.'); }
    catch (x) { setMsg(x.message); }
  };
  return (
    <>
      <div className="stats">
        <div><b>{hm(st.studySeconds)}</b>focus time</div>
        <div><b>{st.revisions}</b>revisions</div>
        <div><b>{st.tasksDone}/{st.tasksTotal}</b>daily tasks done</div>
        <div><b>{st.goalsDone}/{st.goalsTotal}</b>week goals done</div>
      </div>
      <div className="blk">
        <label>What did I sacrifice or give up this week to make progress?<textarea className="prose" rows={2} maxLength={1000} value={sac} onChange={e => setSac(e.target.value)} /></label>
        <label>What will I change next week?<textarea className="prose" rows={2} maxLength={1000} value={chg} onChange={e => setChg(e.target.value)} /></label>
        <button className="b" onClick={save}>Save review</button> <small className="mute">{msg}</small>
      </div>
    </>
  );
}

function WeeklyReview() {
  const [off, setOff] = useState(0);
  const week = addDays(mondayOf(today()), -7 * off);
  const [data, err] = useGet(`/plan/review?week=${week}`, 0);
  return (
    <>
      <div className="acts">
        <button className={`b ${off === 0 ? '' : 'g'}`} onClick={() => setOff(0)}>This week</button>
        <button className={`b ${off === 1 ? '' : 'g'}`} onClick={() => setOff(1)}>Last week</button>
        <small className="mute">Week of {week}</small>
      </div>
      {data ? <ReviewForm key={week} week={week} data={data} /> : <p className="mute">{err || 'Loading...'}</p>}
    </>
  );
}

export default function Plan({ user, setUser }) {
  const [n, setN] = useState(0);
  const bump = () => setN(x => x + 1);
  const [a] = useGet(`/plan/tasks?date=${today()}`, n);
  const [b] = useGet(`/plan/tasks?date=${addDays(today(), 1)}`, n);
  const monthName = new Date().toLocaleString(undefined, { month: 'long', year: 'numeric' });
  return (
    <>
      <Why user={user} setUser={setUser} />
      <h3>Top tasks</h3>
      <Planner a={a} b={b} bump={bump} />
      <h3>Month, week and day</h3>
      <p className="mute">Split a big goal into smaller ones, so there's always something small to do today.</p>
      <GoalList level="month" period={today().slice(0, 7)} label={`This month, ${monthName}`} hint="e.g. Finish trees and graphs" />
      <GoalList level="week" period={mondayOf(today())} label="This week" hint="e.g. Solve 15 medium problems" />
      <div className="blk"><Progress label="Today's tasks" done={(a || []).filter(t => t.done).length} total={(a || []).length} /></div>
      <details className="fold" open={Boolean(user.targetDate) || undefined}><summary>Decision deadline</summary><Target user={user} setUser={setUser} /></details>
      <details className="fold"><summary>Weekly review</summary><WeeklyReview /></details>
    </>
  );
}

// Compact version shown at the top of the Today page.
export function PlanStrip({ user, tick, onPlan, onChange }) {
  const [n, setN] = useState(0);
  const dep = `${tick}-${n}`;
  const [a] = useGet(`/plan/tasks?date=${today()}`, dep);
  const [b] = useGet(`/plan/tasks?date=${addDays(today(), 1)}`, dep);
  const toggle = async t => { try { await api.put(`/plan/tasks/${t._id}`, { done: !t.done }); setN(x => x + 1); onChange?.(); } catch { /* ignore */ } };
  const evening = new Date().getHours() >= 20;
  const left = user.targetDate ? daysBetween(today(), user.targetDate) : null;
  const countdown = left === null ? '' : left > 0 ? `${left} day${left === 1 ? '' : 's'} left` : left === 0 ? 'today!' : 'passed'; 
  return (
    <>
      <div className="blk">
        <div className="top"><b>Today's top tasks</b><button className="b g" onClick={onPlan}>Open plan</button></div>
        {(user.why || left !== null) && (
          <div>
            {user.why && <small className="mute">{user.why}</small>}
            {left !== null && <div><small className="mute">{user.targetTitle || 'Deadline'}: {countdown}</small></div>}
          </div>
        )}
        {a?.map(t => (
          <div className={`task ${t.done ? 'done' : ''}`} key={t._id}>
            <input type="checkbox" checked={t.done} aria-label="Done" onChange={() => toggle(t)} />
            <div><b>{t.title}</b>{t.time && <small className="mute"> at {t.time}</small>}{t.cost && <div><small className="mute">At the cost of: {t.cost}</small></div>}</div>
            <span />
          </div>
        ))}
        {a && !a.length && <p className="mute">No tasks planned for today. Pick the 3 that matter most.</p>}
        {evening && b && !b.length && <p>It's evening. <button className="b g" onClick={onPlan}>Plan tomorrow's top 3</button></p>}
      </div>
    </>
  );
}
