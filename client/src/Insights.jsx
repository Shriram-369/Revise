import { useGet, today } from './api.js';
import Activity from './Activity.jsx';
import { hm } from './Focus.jsx';

const COLORS = ['var(--ac)', 'var(--pop)', 'var(--sun)', 'var(--ac2)', '#6366f1', '#14b8a6', '#a855f7', '#64748b', '#84cc16', '#f43f5e', '#0ea5e9', '#f97316', '#10b981', '#ec4899', '#eab308'];
const fmtMin = m => { const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`; };

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

function Donut({ parts, total, center }) {
  const r = 54, c = 2 * Math.PI * r;
  const sum = total ?? (parts.reduce((n, p) => n + p.value, 0) || 1);
  let off = 0;
  return (
    <svg viewBox="0 0 140 140" width="150" height="150" role="img" aria-label={`${center[0]} ${center[1]}`}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="var(--line)" strokeWidth="16" />
      {parts.filter(p => p.value > 0).map(p => {
        const len = Math.min(c, (p.value / sum) * c);
        const el = <circle key={p.label} cx="70" cy="70" r={r} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />;
        off += len;
        return el;
      })}
      <text x="70" y="68" textAnchor="middle" fontSize="20" fontWeight="800" fill="var(--ink)">{center[0]}</text>
      <text x="70" y="85" textAnchor="middle" fontSize="10" fill="var(--mute)">{center[1]}</text>
    </svg>
  );
}

const Legend = ({ parts, fmt = v => v }) => (
  <ul className="legendlist">
    {parts.map(p => <li key={p.label}><i className="dot" style={{ background: p.color }} /><span>{p.label}</span><b>{fmt(p.value)}</b></li>)}
  </ul>
);

const Card = ({ title, sub, span, children }) => (
  <section className={`blk bcard span${span}`}>
    <div className="top"><h4>{title}</h4>{sub && <small className="mute">{sub}</small>}</div>
    {children}
  </section>
);

function Hero({ s, sum }) {
  const items = [
    ['Study this week', hm(sum?.week || 0), `${hm(sum?.today || 0)} today`, 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'var(--ac)'],
    ['Revisions this week', s.week, `${s.streak} day streak`, 'M4 20V10M10 20V4M16 20v-7M22 20H2', 'var(--pop)'],
    ['Topics', s.total, `${s.levels?.strong ?? 0} strong`, 'M4 6h16M4 12h16M4 18h10', 'var(--sun)'],
    ['Due now', s.dueNow, `${s.weak} weak topics`, 'M8 2v3M16 2v3M3 9h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'var(--ac2)']
  ];
  return (
    <div className="hero">
      {items.map(([label, value, sub, d, color]) => (
        <div className="hcard" key={label}>
          <span className="hicon" style={{ background: color }}><Icon d={d} /></span>
          <div><small className="mute">{label}</small><b>{value}</b><small className="mute">{sub}</small></div>
        </div>
      ))}
    </div>
  );
}

function TimeDonut({ tick }) {
  const [t] = useGet(`/time/summary?today=${today()}`, tick);
  if (!t) return <p className="mute">Loading...</p>;
  const rows = t.categories.filter(c => c.minutes > 0).sort((a, b) => b.minutes - a.minutes);
  if (!rows.length) return <p className="mute">Fill in your daily time log and your 7-day averages will appear here.</p>;
  const parts = rows.map((c, i) => ({ label: c.name, value: Math.round(c.minutes / 7), color: COLORS[i % COLORS.length] }));
  const tracked = parts.reduce((n, p) => n + p.value, 0);
  return (
    <div className="donutrow">
      <Donut parts={parts} total={1440} center={[fmtMin(tracked), 'tracked a day']} />
      <Legend parts={parts} fmt={fmtMin} />
    </div>
  );
}

export default function Insights({ tick, setUser }) {
  const [s, err] = useGet(`/topics/stats?today=${today()}`, tick);
  const [sum] = useGet(`/sessions/summary?today=${today()}`, tick);
  if (!s) return <p className="mute">{err || 'Loading...'}</p>;

  const maxSec = Math.max(1, ...(sum ? sum.days.map(d => d.seconds) : [0]));
  const maxUp = Math.max(1, ...s.upcoming.map(u => u.count));
  const strength = [
    { label: 'Weak', value: s.levels?.weak ?? 0, color: 'var(--weak)' },
    { label: 'Medium', value: s.levels?.medium ?? 0, color: 'var(--medium)' },
    { label: 'Strong', value: s.levels?.strong ?? 0, color: 'var(--strong)' }
  ];
  const subjects = Object.entries(s.bySubject).sort((a, b) => b[1].total - a[1].total).slice(0, 8);

  return (
    <>
      <Hero s={s} sum={sum} />
      <div className="bento">
        <Card title="Study time" sub="Last 14 days" span={7}>
          {sum && (
            <>
              <div className="bars" role="img" aria-label="Study time for the last 14 days">
                {sum.days.map(d => (
                  <div key={d.date} title={`${d.date}: ${hm(d.seconds)}`}>
                    <i style={{ height: Math.max(3, (d.seconds / maxSec) * 100) + '%' }} /><small>{d.date.slice(8)}</small>
                  </div>
                ))}
              </div>
              <div className="minis">
                <div><b>{hm(sum.today)}</b><small className="mute">today</small></div>
                <div><b>{hm(sum.week)}</b><small className="mute">7 days</small></div>
                <div><b>{hm(sum.total)}</b><small className="mute">all time</small></div>
              </div>
            </>
          )}
        </Card>
        <Card title="Topic strength" sub={`${s.total} topics`} span={5}>
          {s.total ? (
            <div className="donutrow"><Donut parts={strength} center={[s.total, 'topics']} /><Legend parts={strength} /></div>
          ) : <p className="mute">Add topics to see how strong they are.</p>}
        </Card>
        <Card title="Where your 24 hours go" sub="7-day average" span={5}><TimeDonut tick={tick} /></Card>
        <Card title="Subjects" sub="Weak, medium, strong" span={7}>
          {subjects.length ? subjects.map(([name, v]) => (
            <div className="subrow" key={name}>
              <div className="top"><span>{name}</span><small className="mute">{v.total} topic{v.total === 1 ? '' : 's'}</small></div>
              <div className="stack" role="img" aria-label={`${name}: ${v.weak} weak, ${v.medium} medium, ${v.strong} strong`}>
                {v.weak > 0 && <i style={{ flex: v.weak, background: 'var(--weak)' }} />}
                {v.medium > 0 && <i style={{ flex: v.medium, background: 'var(--medium)' }} />}
                {v.strong > 0 && <i style={{ flex: v.strong, background: 'var(--strong)' }} />}
              </div>
            </div>
          )) : <p className="mute">No subjects yet.</p>}
        </Card>
        <Card title="Coming up" sub="Topics due in the next 7 days" span={12}>
          <div className="upcols">
            {s.upcoming.map(u => (
              <div className="up" key={u.date}>
                <b>{u.count}</b>
                <i style={{ height: Math.max(6, (u.count / maxUp) * 64) + 'px' }} />
                <small className="mute">{new Date(u.date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short' })}</small>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <h3>Consistency</h3>
      <Activity setUser={setUser} tick={tick} />
    </>
  );
}
