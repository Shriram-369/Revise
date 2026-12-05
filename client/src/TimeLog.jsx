import { useState } from 'react';
import { api, useGet, today } from './api.js';
import { addDays } from './Plan.jsx';
import { KINDS } from './Focus.jsx';

const COLORS = ['var(--ac)', 'var(--pop)', 'var(--sun)', 'var(--ac2)', '#6366f1', '#14b8a6', '#a855f7', '#64748b', '#84cc16', '#f43f5e', '#0ea5e9', '#f97316', '#10b981', '#ec4899', '#eab308'];
const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const clock = t => new Date(`1970-01-01T${t}:00`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const fmtMin = m => { const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`; };

export default function TimeLog({ tick, children }) {
  const [day, setDay] = useState(today());
  const [n, setN] = useState(0);
  const [msg, setMsg] = useState('');
  const [akind, setAkind] = useState(KINDS[0]);
  const [anote, setAnote] = useState('');
  const [add, setAdd] = useState('');
  const [newName, setNewName] = useState('');
  const [openRow, setOpenRow] = useState(null);
  const [rangeFor, setRangeFor] = useState(null);
  const [rFrom, setRFrom] = useState('');
  const [rTo, setRTo] = useState('');
  const dep = `${tick}-${n}-${day}`;
  const [d, err] = useGet(`/time/day?date=${day}`, dep);
  const [list] = useGet(`/sessions?date=${day}`, dep);
  const act = async fn => { setMsg(''); try { await fn(); setN(x => x + 1); } catch (x) { setMsg(x.message); } };
  if (!d) return <p className="mute">{err || 'Loading...'}</p>;

  const mins = c => (c.isStudy ? d.studyMinutes : d.entries[c._id] || 0);
  const total = d.categories.reduce((s, c) => s + mins(c), 0);
  const scale = Math.max(1440, total);
  const save = (c, minutes) => act(() => api.put('/time/entry', { date: day, category: c._id, minutes }));
  const commitRow = (c, el) => {
    const [h, m] = [...el.querySelectorAll('input')].map(i => Math.max(0, Math.round(+i.value) || 0));
    const value = Math.min(1440, h * 60 + m);
    if (value !== mins(c)) save(c, value);
  };
  const addRange = c => {
    const typed = !d.ranges?.[c._id]?.length && (d.entries[c._id] || 0) > 0;
    if (typed && !confirm('Switch to start and end times? The total you typed will be replaced.')) return;
    act(async () => { await api.post('/time/range', { date: day, category: c._id, start: rFrom, end: rTo }); setRFrom(''); setRTo(''); });
  };
  const copy = () => {
    const has = d.categories.some(c => !c.isStudy && d.entries[c._id]);
    if (has && !confirm("Replace this day's entries with yesterday's?")) return;
    act(() => api.post('/time/copy', { from: addDays(day, -1), to: day }));
  };
  const toggleRow = id => { setOpenRow(openRow === id ? null : id); setRangeFor(null); };

  return (
    <>
      <div className="daynav">
        <button type="button" className="b g q" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}>&lsaquo;</button>
        <input type="date" max={today()} value={day} onChange={e => e.target.value && setDay(e.target.value)} aria-label="Day" />
        <button type="button" className="b g q" aria-label="Next day" disabled={day >= today()} onClick={() => setDay(addDays(day, 1))}>&rsaquo;</button>
        {day !== today() && <button type="button" className="linkbtn" onClick={() => setDay(today())}>Today</button>}
      </div>

      <div className="blk">
        <div className="daybar" role="img" aria-label={`${fmtMin(total)} tracked out of 24 hours`}>
          {d.categories.map((c, i) => mins(c) > 0 && <i key={c._id} title={`${c.name}: ${fmtMin(mins(c))}`} style={{ width: (mins(c) / scale) * 100 + '%', background: COLORS[i % COLORS.length] }} />)}
        </div>
        <p className="dayline"><b>{fmtMin(total)}</b> tracked <span className={total > 1440 ? 'over' : 'mute'}>{total > 1440 ? `${fmtMin(total - 1440)} over 24 hours, check your numbers` : `${fmtMin(1440 - total)} unaccounted`}</span></p>

        {d.categories.map((c, i) => {
          const rr = d.ranges?.[c._id] || [];
          const open = openRow === c._id;
          const dot = <i className="dot" style={{ background: COLORS[i % COLORS.length] }} />;
          if (c.isStudy) {
            return (
              <div className="trow2" key={c._id}>
                <span className="rowhead static">{dot}{c.name} <small className="mute">from your timer</small></span>
                <span className="rowval">{fmtMin(mins(c))}</span>
              </div>
            );
          }
          return (
            <div key={c._id}>
              <div className="trow2">
                <button type="button" className="rowhead" aria-expanded={open} onClick={() => toggleRow(c._id)}>
                  {dot}{c.name}{rr.length > 0 && <small className="mute">{rr.length} time range{rr.length > 1 ? 's' : ''}</small>}
                </button>
                <span className="rowval">{fmtMin(mins(c))}</span>
                {!rr.length && <button type="button" className="b g q" onClick={() => save(c, Math.min(1440, mins(c) + 10))}>+10m</button>}
              </div>
              {open && (
                <div className="rowbody">
                  {rr.length > 0 && (
                    <div className="chips" style={{ marginBottom: 8 }}>
                      {[...rr].sort((a, b) => a.start.localeCompare(b.start)).map(r => (
                        <span className="chip" key={r._id}>{clock(r.start)} to {clock(r.end)} ({fmtMin(r.minutes)})
                          <button type="button" aria-label="Remove time range" onClick={() => act(() => api.del(`/time/range/${r._id}`))}>&times;</button>
                        </span>
                      ))}
                    </div>
                  )}
                  {!rr.length && (
                    <span className="hm" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) commitRow(c, e.currentTarget); }}>
                      <input type="number" min="0" max="24" key={`h${mins(c)}`} defaultValue={Math.floor(mins(c) / 60)} aria-label={`${c.name} hours`} /> h
                      <input type="number" min="0" max="59" key={`m${mins(c)}`} defaultValue={mins(c) % 60} aria-label={`${c.name} minutes`} /> m
                    </span>
                  )}{' '}
                  <button type="button" className="b g q" onClick={() => setRangeFor(rangeFor === c._id ? null : c._id)}>{rr.length ? '+ Start/end' : 'Start/end'}</button>
                  {rangeFor === c._id && (
                    <form className="rangeform" style={{ marginTop: 8 }} onSubmit={e => { e.preventDefault(); addRange(c); }}>
                      <label>From<input type="time" required value={rFrom} onChange={e => setRFrom(e.target.value)} /></label>
                      <label>To<input type="time" required value={rTo} onChange={e => setRTo(e.target.value)} /></label>
                      <button className="b">Add</button>
                      <small className="mute">{rFrom && rTo && rFrom !== rTo ? `${fmtMin(toM(rTo) > toM(rFrom) ? toM(rTo) - toM(rFrom) : toM(rTo) + 1440 - toM(rFrom))}${toM(rTo) <= toM(rFrom) ? ', ends the next day' : ''}` : 'If the end is earlier than the start, it ends the next day.'}</small>
                    </form>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {msg && <p className="over" role="alert">{msg}</p>}

      <details className="fold">
        <summary>More</summary>
        {children}

        <h4>Copy from yesterday</h4>
        <button type="button" className="b g" onClick={copy}>Copy yesterday's entries to this day</button>

        <h4>Study sessions on {day === today() ? 'today' : day} ({list?.length || 0})</h4>
        {list?.map(s => (
          <div className="srow" key={s._id}>
            <span>{new Date(s.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} <small className="mute">{s.kind && s.kind !== 'Other' ? s.kind : s.source}{s.note ? `: ${s.note}` : ''}</small></span>
            <span>
              <input type="number" min="1" max="720" key={s.seconds} defaultValue={Math.round(s.seconds / 60)} aria-label="Minutes"
                onBlur={e => { const m = Math.round(+e.target.value); if (m >= 1 && m <= 720 && m * 60 !== s.seconds) act(() => api.put(`/sessions/${s._id}`, { seconds: m * 60 })); }} /> min
            </span>
            <button className="b g" onClick={() => confirm('Delete this session?') && act(() => api.del(`/sessions/${s._id}`))}>Delete</button>
          </div>
        ))}
        {list && !list.length && <p className="mute">No study sessions on this day.</p>}
        <div className="two">
          <label>Add study time by hand<select value={akind} onChange={e => setAkind(e.target.value)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select></label>
          <label>Minutes<input type="number" min="1" max="720" value={add} onChange={e => setAdd(e.target.value)} /></label>
        </div>
        <div className="srow">
          <input maxLength={200} placeholder="What did you study, read or write? (optional)" value={anote} onChange={e => setAnote(e.target.value)} aria-label="Note" />
          <button className="b" onClick={() => { const m = Math.round(+add); if (m >= 1 && m <= 720) act(async () => { await api.post('/sessions', { date: day, seconds: m * 60, source: 'manual', kind: akind, note: anote }); setAdd(''); setAnote(''); }); else setMsg('Enter 1 to 720 minutes'); }}>Add</button>
        </div>

        <h4>Categories</h4>
        <p className="mute">Rename, remove or add your own. Only categories marked "counts as study" add to your study hours and streak.</p>
        {d.categories.map(c => (
          <div className="srow" key={c._id}>
            <input defaultValue={c.name} key={c.name} maxLength={30} aria-label="Category name"
              onBlur={e => { const v = e.target.value.trim(); if (v && v !== c.name) act(() => api.put(`/time/categories/${c._id}`, { name: v })); }} />
            {c.isStudy ? <small className="mute">Always counts as study</small> : (
              <>
                <label className="checkline"><input type="checkbox" checked={c.countsAsStudy} onChange={e => act(() => api.put(`/time/categories/${c._id}`, { countsAsStudy: e.target.checked }))} />Counts as study</label>
                <button className="b g" onClick={() => confirm(`Remove "${c.name}" and its entries?`) && act(() => api.del(`/time/categories/${c._id}`))}>Remove</button>
              </>
            )}
          </div>
        ))}
        <form className="srow" onSubmit={e => { e.preventDefault(); if (newName.trim()) act(async () => { await api.post('/time/categories', { name: newName }); setNewName(''); }); }}>
          <input placeholder="New category, e.g. Hobby or Chores" maxLength={30} value={newName} onChange={e => setNewName(e.target.value)} aria-label="New category" />
          <button className="b g">Add</button>
        </form>
      </details>
    </>
  );
}

export function TimeSummary({ tick }) {
  const [s] = useGet(`/time/summary?today=${today()}`, tick);
  if (!s) return <p className="mute">Loading...</p>;
  const avg = c => Math.round(c.minutes / 7);
  const rows = s.categories.filter(c => c.minutes > 0).sort((a, b) => b.minutes - a.minutes);
  if (!rows.length) return <p className="mute">Fill in your daily time log and your averages will show here.</p>;
  const tracked = rows.reduce((n, c) => n + avg(c), 0), max = Math.max(1, ...rows.map(avg));
  return (
    <div className="blk">
      {rows.map(c => (
        <div key={c._id}>
          <div className="top"><span>{c.name}</span><small className="mute">{fmtMin(avg(c))} a day</small></div>
          <div className="bar"><i style={{ width: (avg(c) / max) * 100 + '%' }} /></div>
        </div>
      ))}
      <small className="mute">7-day average. Tracked {fmtMin(tracked)} of 24h a day, unaccounted {fmtMin(Math.max(0, 1440 - tracked))}.</small>
    </div>
  );
}
