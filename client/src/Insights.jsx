import { useGet, today } from './api.js';
import Activity from './Activity.jsx';
import { StudyStats } from './Focus.jsx';
import { TimeSummary } from './TimeLog.jsx';

export default function Insights({ tick, setUser }) {
  const [s, err] = useGet(`/topics/stats?today=${today()}`, tick);
  if (!s) return <p className="mute">{err || 'Loading...'}</p>;
  return (
    <>
      <div className="stats">
        <div><b>{s.streak}</b>day streak</div>
        <div><b>{s.week}</b>revisions in 7 days</div>
        <div><b>{s.total}</b>topics</div>
        <div><b>{s.weak}</b>weak topics</div>
      </div>
      <h3>Study time</h3>
      <StudyStats tick={tick} />
      <h3>Where your 24 hours go</h3>
      <TimeSummary tick={tick} />
      <h3>Consistency</h3>
      <Activity setUser={setUser} tick={tick} />
      <h3>Coming up</h3>
      <div className="upcoming">
        {s.upcoming.map(u => <div key={u.date} className="blk"><small className="mute">{u.date}</small><b>{u.count}</b></div>)}
      </div>
      <h3>By subject</h3>
      {Object.entries(s.bySubject).map(([name, v]) => (
        <div key={name}>
          {name}: {v.total} topic{v.total === 1 ? '' : 's'}, {v.weak} weak
          <div className="bar"><i style={{ width: (v.weak / v.total) * 100 + '%', background: 'var(--weak)' }} /></div>
        </div>
      ))}
      {!s.total && <p className="mute">Add a few topics and your progress will show up here.</p>}
    </>
  );
}
