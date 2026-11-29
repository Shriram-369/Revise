import { useEffect, useRef, useState } from 'react';
import { api, useGet, today } from './api.js';
import { addDays, mondayOf } from './Plan.jsx';

const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MED_KEY = 'revise.med';
const beep = () => {
  try {
    const c = new AudioContext(), o = c.createOscillator(), g = c.createGain();
    o.connect(g); g.connect(c.destination); o.frequency.value = 660; g.gain.value = 0.2; o.start(); o.stop(c.currentTime + 0.8);
  } catch { /* sound is optional */ }
};

function Meditate({ habits, onLogged }) {
  const [mins, setMins] = useState(10);
  const [run, setRun] = useState(() => { try { return JSON.parse(localStorage.getItem(MED_KEY)); } catch { return null; } });
  const [now, setNow] = useState(Date.now());
  const [msg, setMsg] = useState('');
  const finishing = useRef(false);
  const left = run ? Math.max(0, run.endsAt - now) : 0;

  useEffect(() => {
    if (!run) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [run]);

  useEffect(() => {
    if (!run || left > 0 || finishing.current) return;
    finishing.current = true;
    beep();
    localStorage.removeItem(MED_KEY);
    const h = habits.find(x => /meditat/i.test(x.name));
    const m = run.minutes;
    setRun(null);
    if (!h) { setMsg('Session complete. Add a habit named Meditation to log sessions automatically.'); finishing.current = false; return; }
    api.post(`/habits/${h._id}/log`, { date: today(), minutes: (h.days[today()] || 0) + m })
      .then(() => { setMsg(`${m} minutes logged to ${h.name}.`); onLogged(); })
      .catch(x => setMsg(x.message))
      .finally(() => { finishing.current = false; });
  }, [run, left, habits, onLogged]);

  const start = () => { const r = { endsAt: Date.now() + mins * 60000, minutes: mins }; localStorage.setItem(MED_KEY, JSON.stringify(r)); setNow(Date.now()); setMsg(''); setRun(r); };
  const cancel = () => { localStorage.removeItem(MED_KEY); setRun(null); };
  const s = Math.ceil(left / 1000);
  return (
    <div className="blk">
      {run ? (
        <>
          <p className="count">{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</p>
          <p className="mute">Breathe. The time is logged to your Meditation habit when it ends.</p>
          <button className="b g" onClick={cancel}>Cancel</button>
        </>
      ) : (
        <div className="acts">
          <label style={{ margin: 0 }}>Minutes <select style={{ width: 'auto' }} value={mins} onChange={e => setMins(+e.target.value)}>{[5, 10, 15, 20, 30].map(m => <option key={m}>{m}</option>)}</select></label>
          <button className="b" onClick={start}>Start meditation</button>
        </div>
      )}
      {msg && <p className="mute" role="status">{msg}</p>}
    </div>
  );
}

function Reflection() {
  const [d] = useGet(`/habits/reflection?date=${today()}`, 0);
  const [text, setText] = useState(null);
  const [msg, setMsg] = useState('');
  const value = text ?? d?.text ?? '';
  const save = async () => { try { await api.put('/habits/reflection', { date: today(), text: value }); setMsg('Saved.'); } catch (x) { setMsg(x.message); } };
  return (
    <div className="blk">
      <label>What went well today?<input maxLength={300} value={value} onChange={e => { setText(e.target.value); setMsg(''); }} placeholder="One line is enough" /></label>
      <button className="b g" onClick={save}>Save</button> <small className="mute">{msg}</small>
    </div>
  );
}

export default function Habits() {
  const [n, setN] = useState(0);
  const [off, setOff] = useState(0);
  const [edit, setEdit] = useState(null); // { id, date, minutes }
  const [f, setF] = useState({ name: '', mode: 'check', target: 3 });
  const [msg, setMsg] = useState('');
  const week = addDays(mondayOf(today()), -7 * off);
  const [habits, err] = useGet(`/habits/week?week=${week}`, n);
  const bump = () => setN(x => x + 1);
  const run = async fn => { setMsg(''); try { await fn(); bump(); } catch (x) { setMsg(x.message); } };

  const clickDay = (h, date) => {
    if (date > today()) return;
    const logged = h.days[date] !== undefined;
    if (h.mode === 'check') run(() => (logged ? api.del(`/habits/${h._id}/log/${date}`) : api.post(`/habits/${h._id}/log`, { date, minutes: 0 })));
    else setEdit({ id: h._id, date, minutes: logged ? h.days[date] : 10 });
  };

  return (
    <>
      <div className="acts">
        <button className={`b ${off === 0 ? '' : 'g'}`} onClick={() => setOff(0)}>This week</button>
        <button className={`b ${off === 1 ? '' : 'g'}`} onClick={() => setOff(1)}>Last week</button>
        <small className="mute">Week of {week}</small>
      </div>
      <p className="mute">Weekly targets are fairer than all-or-nothing days. These never touch your study hours or study streak.</p>
      {!habits && <p className="mute">{err || 'Loading...'}</p>}
      {habits?.map(h => (
        <div className="blk" key={h._id}>
          <div className="top">
            <b>{h.name}</b>
            <small className="mute">{h.done} of {h.target} days{h.mode === 'minutes' ? `, ${h.minutes} min` : ''}</small>
          </div>
          <div className="bar"><i style={{ width: Math.min(100, (h.done / h.target) * 100) + '%' }} /></div>
          <div className="hdays">
            {DN.map((nm, i) => {
              const date = addDays(week, i), on = h.days[date] !== undefined;
              return (
                <button key={date} className={`hday ${on ? 'on' : ''} ${date === today() ? 'today' : ''}`} disabled={date > today()} onClick={() => clickDay(h, date)} aria-label={`${h.name}, ${nm} ${date}${on ? ', done' : ''}`}>
                  <span>{nm}</span><b>{on ? (h.mode === 'minutes' ? h.days[date] + 'm' : '✓') : ''}</b>
                </button>
              );
            })}
          </div>
          {edit?.id === h._id && (
            <div className="srow">
              <span>{edit.date}</span>
              <input type="number" min="1" max="1440" value={edit.minutes} onChange={e => setEdit({ ...edit, minutes: +e.target.value })} aria-label="Minutes" />
              <button className="b" onClick={() => run(async () => { await api.post(`/habits/${h._id}/log`, { date: edit.date, minutes: Math.max(1, Math.round(edit.minutes) || 1) }); setEdit(null); })}>Save</button>
              {h.days[edit.date] !== undefined && <button className="b g" onClick={() => run(async () => { await api.del(`/habits/${h._id}/log/${edit.date}`); setEdit(null); })}>Remove</button>}
              <button className="b g" onClick={() => setEdit(null)}>Close</button>
            </div>
          )}
          <button className="b g" style={{ marginTop: 8 }} onClick={() => confirm(`Remove "${h.name}" and its history?`) && run(() => api.del(`/habits/${h._id}`))}>Remove habit</button>
        </div>
      ))}

      <h3>Add a habit</h3>
      <form className="blk" onSubmit={e => { e.preventDefault(); run(async () => { await api.post('/habits', { ...f, target: +f.target }); setF({ name: '', mode: 'check', target: 3 }); }); }}>
        <div className="two">
          <label>Name<input required maxLength={40} placeholder="Stretching, Cold shower, Gratitude..." value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
          <label>Track as<select value={f.mode} onChange={e => setF({ ...f, mode: e.target.value })}><option value="check">Done or not</option><option value="minutes">Minutes</option></select></label>
        </div>
        <label>Target days per week<select value={f.target} onChange={e => setF({ ...f, target: e.target.value })}>{[1, 2, 3, 4, 5, 6, 7].map(x => <option key={x}>{x}</option>)}</select></label>
        <button className="b">Add habit</button>
      </form>
      {msg && <p className="over" role="alert">{msg}</p>}

      <h3>Meditation timer</h3>
      <Meditate habits={habits || []} onLogged={bump} />
      <h3>Daily reflection</h3>
      <Reflection />
    </>
  );
}
