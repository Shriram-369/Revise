import { useEffect, useState } from 'react';
import { api, today } from './api.js';
import Topics, { Today } from './Topics.jsx';
import Insights from './Insights.jsx';
import Review from './Review.jsx';
import TopicForm from './TopicForm.jsx';
import TopicView from './TopicView.jsx';
import Focus, { useTimer, MiniClock } from './Focus.jsx';
import Plan from './Plan.jsx';
import Palette from './Palette.jsx';

function Auth({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [err, setErr] = useState('');
  const submit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    try { onAuth(await api.post('/auth/' + mode, { email: f.get('email'), password: f.get('password') })); }
    catch (x) { setErr(x.message); }
  };
  return (
    <form className="blk auth" onSubmit={submit}>
      <h1>Revise</h1>
      <p className="mute">Revise what you have studied, right when you are about to forget it.</p>
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Password (8+ characters)<input name="password" type="password" required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
      {err && <p className="over" role="alert">{err}</p>}
      <div className="acts">
        <button className="b">{mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <button type="button" className="b g" onClick={() => { setErr(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
          {mode === 'login' ? 'Create an account' : 'I have an account'}
        </button>
      </div>
    </form>
  );
}

const ICONS = {
  today: 'M8 2v3M16 2v3M3 9h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
  topics: 'M4 6h16M4 12h16M4 18h10',
  insights: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  focus: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  plan: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2'
};
const TITLES = { today: 'Today', plan: 'Plan', topics: 'All topics', focus: 'Focus', insights: 'Insights' };
const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

export default function App() {
  const [user, setUser] = useState(undefined);
  const [tab, setTab] = useState('today');
  const [editing, setEditing] = useState(null);
  const [reviewing, setReviewing] = useState(null);
  const [openTopic, setOpenTopic] = useState(null);
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [hidden, setHidden] = useState([]);
  const [tick, setTick] = useState(0);
  const refresh = () => setTick(t => t + 1);
  const [sessTick, setSessTick] = useState(0);
  const timer = useTimer(() => setSessTick(n => n + 1));
  const [dark, setDark] = useState(() => localStorage.theme ? localStorage.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.theme = dark ? 'dark' : 'light'; }, [dark]);
  useEffect(() => { api.get('/auth/me').then(setUser).catch(() => setUser(null)); }, []);

  // Keyboard shortcuts: Ctrl/Cmd+K opens the palette, N adds a topic.
  useEffect(() => {
    if (!user) return;
    const onKey = e => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || document.querySelector('dialog[open]');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p); }
      else if (!typing && e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); setEditing({}); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [user]);

  if (user === undefined) return null;
  if (!user) return <Auth onAuth={setUser} />;

  const toast = (msg, action, ms = 4000) => {
    const id = Math.random().toString(36).slice(2);
    setToasts(t => [...t, { id, msg, action }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), ms);
  };
  const go = k => { setReviewing(null); setTab(k); refresh(); };
  const logout = async () => { await api.post('/auth/logout'); setUser(null); };
  const backup = async () => {
    const data = await api.get('/topics/export');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `revise-backup-${today()}.json`;
    a.click();
    toast('Backup downloaded');
  };
  const restore = async e => {
    try { await api.post('/topics/import', { topics: JSON.parse(await e.target.files[0].text()) }); refresh(); toast('Restore complete'); }
    catch (x) { toast('Restore failed: ' + x.message); }
    e.target.value = '';
  };
  // Hide the topic now, delete for real after 6 seconds unless the user taps Undo.
  const deleteTopic = t => {
    setHidden(h => [...h, t._id]);
    const timerId = setTimeout(async () => {
      try { await api.del('/topics/' + t._id); } catch { /* it stays if the delete fails */ }
      setHidden(h => h.filter(x => x !== t._id));
      refresh();
    }, 6000);
    toast(`Deleted "${t.title}"`, { label: 'Undo', run: () => { clearTimeout(timerId); setHidden(h => h.filter(x => x !== t._id)); } }, 6000);
  };

  const status = timer.t.status;
  const commands = [
    ...Object.keys(TITLES).map(k => ({ label: `Go to ${TITLES[k]}`, hint: 'Navigate', run: () => go(k) })),
    { label: 'Add topic', hint: 'N', run: () => setEditing({}) },
    { label: status === 'running' ? 'Pause focus timer' : status === 'paused' ? 'Resume focus timer' : 'Start focus timer', hint: 'Focus', run: status === 'running' ? timer.pause : status === 'paused' ? timer.resume : timer.start },
    { label: dark ? 'Switch to light mode' : 'Switch to dark mode', hint: 'Theme', run: () => setDark(!dark) },
    { label: 'Download backup', hint: 'Data', run: backup },
    { label: 'Sign out', hint: 'Account', run: logout }
  ];

  const shared = { tick, onChange: refresh, onEdit: setEditing, onDelete: deleteTopic, hidden };
  const dateText = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><span className="logo">R</span>Revise</div>
        <nav>
          {Object.keys(TITLES).map(k => (
            <button key={k} className={k === tab && !reviewing ? 'on' : ''} onClick={() => go(k)}>
              <Icon d={ICONS[k]} /><span>{TITLES[k]}</span>
            </button>
          ))}
        </nav>
        <MiniClock timer={timer} onOpen={() => go('focus')} />
        <button className="menu-btn" aria-expanded={menu} onClick={() => setMenu(m => !m)}>Menu</button>
        <div className={`side-actions ${menu ? 'open' : ''}`} onClick={() => setMenu(false)}>
          <button className="b" onClick={() => setEditing({})}>+ Add topic</button>
          <button className="side-link" onClick={() => setPalette(true)}>Command palette <small>Ctrl+K</small></button>
          <button className="side-link" onClick={backup}>Backup</button>
          <label className="side-link">Restore<input type="file" accept=".json" hidden onChange={restore} /></label>
          <button className="side-link" onClick={() => setDark(!dark)}>{dark ? 'Light mode' : 'Dark mode'}</button>
          <button className="side-link" onClick={logout}>Sign out</button>
          <small className="side-user">{user.email}</small>
        </div>
      </aside>

      <main className="main">
        <div className="pagehead">
          <h1>{reviewing ? 'Review session' : TITLES[tab]}</h1>
          <span className="mute">{dateText}</span>
        </div>
        {reviewing ? (
          <Review items={reviewing} toast={toast} onDone={() => { setReviewing(null); refresh(); }} />
        ) : (
          <>
            {tab === 'today' && <Today user={user} setUser={setUser} onReview={setReviewing} onPlan={() => go('plan')} onFocus={() => go('focus')} {...shared} />}
            {tab === 'plan' && <Plan user={user} setUser={setUser} />}
            {tab === 'topics' && <Topics {...shared} />}
            {tab === 'focus' && <Focus timer={timer} tick={sessTick} />}
            {tab === 'insights' && <Insights tick={tick} setUser={setUser} />}
          </>
        )}
      </main>

      <button className="fab" aria-label="Add topic" onClick={() => setEditing({})}>+</button>

      {editing && <TopicForm topic={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); toast('Topic saved'); }} />}
      {openTopic && <TopicView t={openTopic} onClose={() => setOpenTopic(null)} onChange={refresh} onEdit={t => { setOpenTopic(null); setEditing(t); }} onDelete={deleteTopic} />}
      {palette && <Palette commands={commands} onOpenTopic={setOpenTopic} onClose={() => setPalette(false)} />}

      <div className="toasts" role="status" aria-live="polite">
        {toasts.map(t => (
          <div className="toast" key={t.id}>
            <span>{t.msg}</span>
            {t.action && <button onClick={() => { t.action.run(); setToasts(x => x.filter(y => y.id !== t.id)); }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </div>
  );
}
