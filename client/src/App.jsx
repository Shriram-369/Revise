import { useEffect, useRef, useState } from 'react';
import { api, today } from './api.js';
import Topics, { Today } from './Topics.jsx';
import Insights from './Insights.jsx';
import Review from './Review.jsx';
import TopicForm from './TopicForm.jsx';
import TopicView from './TopicView.jsx';
import Focus, { useTimer, MiniClock } from './Focus.jsx';
import Plan from './Plan.jsx';
import Account from './Account.jsx';
import Logo from './Logo.jsx';
import Landing from './Landing.jsx';

function Auth({ onAuth, notice, initialMode = 'login', onBack }) {
  const [mode, setMode] = useState(initialMode);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setErr(''); setInfo(''); setBusy(true);
    const f = new FormData(e.target);
    try {
      if (mode === 'forgot') {
        const r = await api.post('/auth/forgot', { email: f.get('email') });
        setInfo(r.emailConfigured ? 'If that email has an account, a reset link is on its way. Check your inbox and spam folder.' : 'Email sending is not set up on this server yet. In local development the reset link is printed in the server terminal.');
      } else onAuth(await api.post('/auth/' + mode, { email: f.get('email'), password: f.get('password') }));
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const switchMode = () => { setErr(''); setInfo(''); setMode(mode === 'login' ? 'register' : 'login'); };
  return (
    <form className="blk auth" onSubmit={submit}>
      <div className="auth-logo"><Logo size={46} /><h1>Revise</h1></div>
      <p className="mute">Revise what you have studied, right when you are about to forget it.</p>
      {notice && <p className="notice" role="status">{notice}</p>}
      {onBack && <button type="button" className="linkbtn" onClick={onBack}>&larr; Back to welcome</button>}
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      {mode !== 'forgot' && <label>Password (8+ characters)<input name="password" type="password" required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>}
      {mode === 'login' && <button type="button" className="linkbtn" onClick={() => { setErr(''); setMode('forgot'); }}>Forgot password?</button>}
      {mode === 'forgot' && <p className="mute">Enter your email and we will send you a link to choose a new password.</p>}
      {err && <p className="over" role="alert">{err}</p>}
      {info && <p className="mute" role="status">{info}</p>}
      <div className="acts" style={{ marginTop: 10 }}>
        <button className="b" disabled={busy}>{mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Send reset link'}</button>
        <button type="button" className="b g" onClick={mode === 'forgot' ? () => { setErr(''); setInfo(''); setMode('login'); } : switchMode}>
          {mode === 'login' ? 'Create an account' : mode === 'register' ? 'I have an account' : 'Back to sign in'}
        </button>
      </div>
    </form>
  );
}

function ResetPassword({ token, onDone }) {
  const [err, setErr] = useState('');
  const [ok, setOk] = useState(false);
  const submit = async e => {
    e.preventDefault(); setErr('');
    const f = new FormData(e.target);
    if (f.get('password') !== f.get('again')) { setErr('The two passwords do not match'); return; }
    try { await api.post('/auth/reset', { token, password: f.get('password') }); setOk(true); } catch (x) { setErr(x.message); }
  };
  return (
    <form className="blk auth" onSubmit={submit}>
      <div className="auth-logo"><Logo size={46} /><h1>Revise</h1></div>
      {ok ? (
        <>
          <p>Your password has been changed. You can sign in with it now.</p>
          <button type="button" className="b" onClick={onDone}>Go to sign in</button>
        </>
      ) : (
        <>
          <h2>Choose a new password</h2>
          <label>New password (8+ characters)<input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
          <label>Repeat new password<input name="again" type="password" required minLength={8} autoComplete="new-password" /></label>
          {err && <p className="over" role="alert">{err}</p>}
          <div className="acts"><button className="b">Change password</button><button type="button" className="b g" onClick={onDone}>Cancel</button></div>
        </>
      )}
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
const TITLES = { today: 'Today', plan: 'Plan', topics: 'All topics', focus: 'Time', insights: 'Insights' };
const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

export default function App() {
  const [user, setUser] = useState(undefined);
  const [tab, setTab] = useState('today');
  const [editing, setEditing] = useState(null);
  const [reviewing, setReviewing] = useState(null);
  const [menu, setMenu] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [hidden, setHidden] = useState([]);
  const [notice, setNotice] = useState('');
  const [view, setView] = useState(() => localStorage.getItem('revise.seen') ? 'auth' : 'landing');
  const [authMode, setAuthMode] = useState('login');
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(location.search).get('reset'));
  const [tick, setTick] = useState(0);
  const refresh = () => setTick(t => t + 1);
  const [sessTick, setSessTick] = useState(0);
  const timer = useTimer(() => setSessTick(n => n + 1));
  const menuRef = useRef(null);
  const [dark, setDark] = useState(() => localStorage.theme ? localStorage.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.theme = dark ? 'dark' : 'light'; }, [dark]);
  useEffect(() => { api.get('/auth/me').then(setUser).catch(() => setUser(null)); }, []);

  // Email verification link: /?verify=TOKEN
  useEffect(() => {
    const token = new URLSearchParams(location.search).get('verify');
    if (!token) return;
    history.replaceState(null, '', location.pathname);
    api.post('/auth/verify', { token })
      .then(() => { setView('auth'); setNotice('Your email is verified. Thank you!'); api.get('/auth/me').then(setUser).catch(() => {}); })
      .catch(x => setNotice(x.message));
  }, []);

  // Keyboard shortcut: N adds a topic (when you are not typing).
  useEffect(() => {
    if (!user) return;
    const onKey = e => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || document.querySelector('dialog[open]');
      if (!typing && e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); setEditing({}); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [user]);

  // The menu closes when you click or tap outside it, or press Escape.
  useEffect(() => {
    if (!menu) return;
    const onDown = e => { if (!menuRef.current?.contains(e.target)) setMenu(false); };
    const onKey = e => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [menu]);

  if (resetToken) return <ResetPassword token={resetToken} onDone={() => { history.replaceState(null, '', location.pathname); setResetToken(null); }} />;
  if (user === undefined) return null;
  if (!user) {
    if (view === 'landing') return <Landing notice={notice} onStart={m => { setAuthMode(m); setView('auth'); }} />;
    return <Auth key={authMode} initialMode={authMode} notice={notice} onBack={() => setView('landing')} onAuth={u => { localStorage.setItem('revise.seen', '1'); setUser(u); }} />;
  }

  const toast = (msg, action, ms = 4000) => {
    const id = Math.random().toString(36).slice(2);
    setToasts(t => [...t, { id, msg, action }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), ms);
  };
  const go = k => { setReviewing(null); setTab(k); setMenu(false); refresh(); };
  const logout = async () => { try { await api.post('/auth/logout'); } catch { /* already signed out */ } setUser(null); setTab('today'); };
  const resend = async () => {
    try {
      const r = await api.post('/auth/resend-verification');
      toast(r.emailConfigured ? 'Verification email sent' : 'Email is not set up on this server yet');
    } catch (x) { toast(x.message); }
  };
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

  const shared = { tick, onChange: refresh, onEdit: setEditing, onDelete: deleteTopic, hidden };
  const dateText = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="app">
      <header className="hdr">
        <div className="hdr-in">
          <div className="brand"><Logo size={32} /><span>Revise</span></div>
          <nav className="pills" aria-label="Main">
            {Object.keys(TITLES).map(k => (
              <button key={k} className={k === tab && !reviewing ? 'on' : ''} onClick={() => go(k)}>
                <Icon d={ICONS[k]} /><span>{TITLES[k]}</span>
              </button>
            ))}
          </nav>
          <div className="hdr-right">
            <MiniClock timer={timer} onOpen={() => go('focus')} />
            <button className="b add" onClick={() => setEditing({})}>+ Add topic</button>
            <div className="menu-wrap" ref={menuRef}>
              <button className="b g" aria-haspopup="true" aria-expanded={menu} onClick={() => setMenu(m => !m)}>Menu</button>
              <div className={`menu ${menu ? 'open' : ''}`}>
                <div className="menu-head"><b>{user.name || 'Your account'}</b><small>{user.email}</small></div>
                <button className="menu-item" onClick={() => go('account')}>Account</button>
                <button className="menu-item" onClick={() => { setMenu(false); backup(); }}>Backup</button>
                <label className="menu-item" onClick={() => setMenu(false)}>Restore<input type="file" accept=".json" hidden onChange={restore} /></label>
                <button className="menu-item" onClick={() => { setDark(!dark); setMenu(false); }}>{dark ? 'Light mode' : 'Dark mode'}</button>
                <button className="menu-item" onClick={() => { setMenu(false); logout(); }}>Sign out</button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="main">
        {notice && <p className="notice" role="status">{notice} <button className="linkbtn" onClick={() => setNotice('')}>Dismiss</button></p>}
        {!user.emailVerified && !reviewing && (
          <div className="banner">Please verify your email address. <button className="linkbtn" onClick={resend}>Resend the link</button></div>
        )}
        <div className="pagehead">
          <h1>{reviewing ? 'Review session' : TITLES[tab] || 'Account'}</h1>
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
            {tab === 'account' && <Account user={user} setUser={setUser} onLogout={logout} />}
          </>
        )}
      </main>

      <button className="fab" aria-label="Add topic" onClick={() => setEditing({})}>+</button>

      {editing && <TopicForm topic={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); toast('Topic saved'); }} />}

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
