import Logo from './Logo.jsx';

const FEATURES = [
  ['Spaced revision', 'Topics come back right before you forget them. Rate how well you remembered, and the next review adapts to you.', 'M4 12a8 8 0 1 0 3-6.2M4 4v4h4'],
  ['Notes with code', 'Write notes in Markdown, add highlighted code snippets and screenshots, and hide code to test your memory first.', 'M8 7l-5 5 5 5M16 7l5 5-5 5'],
  ['Your whole day', 'Log sleep, college, study and more in a minute a day, and see where your 24 hours really go.', 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z'],
  ['Plan and focus', 'Choose your top tasks, set goals and a deadline, and study with a Pomodoro timer that tracks your hours.', 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2']
];
const STEPS = [
  ['Add what you studied', 'A topic with your notes, a code snippet or a screenshot.'],
  ['Come back when it is due', 'Your Today page lists what to revise, with a quick review mode.'],
  ['Watch yourself improve', 'Streaks, strength charts and study hours show real progress.']
];

function Preview() {
  return (
    <div className="mock" aria-hidden="true">
      <div className="card weak" style={{ cursor: 'default' }}>
        <b>Binary search</b>
        <div className="meta"><span className="pill weak">weak</span><span className="pill">DSA</span><span className="pill">#arrays</span></div>
        <pre className="hljs" style={{ padding: 10, margin: '8px 0 0', fontSize: 12 }}>{'function search(a, t) {\n  let lo = 0, hi = a.length - 1;\n}'}</pre>
      </div>
      <div className="blk" style={{ margin: 0 }}>
        <div className="daybar">
          <i style={{ width: '30%', background: 'var(--ac)' }} /><i style={{ width: '26%', background: 'var(--pop)' }} /><i style={{ width: '14%', background: 'var(--sun)' }} /><i style={{ width: '10%', background: 'var(--ac2)' }} />
        </div>
        <p className="dayline"><b>20h 40m</b> <span className="mute">tracked, 3h 20m unaccounted</span></p>
        <div className="bar"><i style={{ width: '64%' }} /></div>
        <small className="mute">3 of 5 revisions today</small>
      </div>
    </div>
  );
}

export default function Landing({ onStart, notice }) {
  return (
    <div className="landing">
      <header className="lhead">
        <div className="brand"><Logo size={34} /><span>Revise</span></div>
        <button className="b g" onClick={() => onStart('login')}>Sign in</button>
      </header>

      {notice && <p className="notice" role="status">{notice}</p>}

      <section className="hero2">
        <div>
          <h1>Remember what you study. <span className="grad">Revise it right on time.</span></h1>
          <p className="lead">A personal study app for developers and students. Keep topics, notes and code in one place, and get reminded to revise each one just before you would forget it.</p>
          <div className="acts" style={{ marginTop: 18 }}>
            <button className="b big" onClick={() => onStart('register')}>Get started, it is free</button>
            <button className="b g big" onClick={() => onStart('login')}>I have an account</button>
          </div>
          <small className="mute" style={{ display: 'block', marginTop: 10 }}>Takes a minute to set up. Works on your phone and laptop.</small>
        </div>
        <Preview />
      </section>

      <h2 className="lh">Everything in one calm place</h2>
      <div className="fgrid">
        {FEATURES.map(([title, text, d]) => (
          <div className="blk fcard" key={title}>
            <span className="hicon" style={{ background: 'linear-gradient(135deg,var(--ac),var(--ac2))' }}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
            </span>
            <h3>{title}</h3>
            <p className="mute">{text}</p>
          </div>
        ))}
      </div>

      <h2 className="lh">How it works</h2>
      <div className="steps">
        {STEPS.map(([title, text], i) => (
          <div className="blk" key={title}><span className="stepnum">{i + 1}</span><h3>{title}</h3><p className="mute">{text}</p></div>
        ))}
      </div>

      <section className="cta blk">
        <h2>Ready to remember more?</h2>
        <button className="b big" onClick={() => onStart('register')}>Create your free account</button>
      </section>

      <footer className="lfoot">
        <small className="mute">We store your email and the notes and logs you enter, only to run the app. You can download a backup or delete your account and all your data at any time from the Account page.</small>
      </footer>
    </div>
  );
}
