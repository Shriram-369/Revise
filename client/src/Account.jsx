import { useState } from 'react';
import { api } from './api.js';

function useAction() {
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async fn => {
    setMsg(''); setBusy(true);
    try { setMsg((await fn()) || 'Saved.'); setOk(true); } catch (x) { setMsg(x.message); setOk(false); } finally { setBusy(false); }
  };
  return { msg, ok, busy, run };
}
const Msg = ({ a }) => (a.msg ? <p className={a.ok ? 'mute' : 'over'} role="status">{a.msg}</p> : null);

export default function Account({ user, setUser, onLogout }) {
  const profile = useAction(), email = useAction(), verify = useAction(), pw = useAction(), del = useAction();
  const [sure, setSure] = useState(false);

  const saveName = e => { e.preventDefault(); const name = new FormData(e.target).get('name'); profile.run(async () => { setUser(await api.patch('/auth/me', { name })); }); };
  const resend = () => verify.run(async () => {
    const r = await api.post('/auth/resend-verification');
    return r.emailConfigured ? 'Verification email sent. Check your inbox and spam folder.' : 'Email sending is not set up on this server yet. In local development the link is printed in the server terminal.';
  });
  const changeEmail = e => {
    e.preventDefault(); const f = new FormData(e.target), form = e.target;
    email.run(async () => { setUser(await api.post('/auth/change-email', { email: f.get('email'), password: f.get('password') })); form.reset(); return 'Email changed. Please verify the new address.'; });
  };
  const changePw = e => {
    e.preventDefault(); const f = new FormData(e.target), form = e.target;
    if (f.get('password') !== f.get('again')) { pw.run(async () => { throw new Error('The two new passwords do not match'); }); return; }
    pw.run(async () => { await api.post('/auth/change-password', { current: f.get('current'), password: f.get('password') }); form.reset(); return 'Password changed.'; });
  };
  const remove = e => {
    e.preventDefault(); const f = new FormData(e.target);
    del.run(async () => { await api.del('/auth/me', { password: f.get('password') }); onLogout(); });
  };

  return (
    <>
      <div className="blk">
        <h3 style={{ marginTop: 0 }}>Profile</h3>
        <form onSubmit={saveName}>
          <label>Display name<input name="name" maxLength={60} defaultValue={user.name} placeholder="What should we call you?" /></label>
          <button className="b" disabled={profile.busy}>Save</button>
          <Msg a={profile} />
        </form>
      </div>

      <div className="blk">
        <h3 style={{ marginTop: 0 }}>Email</h3>
        <p>{user.email} <span className={`badge ${user.emailVerified ? 'ok' : 'warn'}`}>{user.emailVerified ? 'Verified' : 'Not verified'}</span></p>
        {!user.emailVerified && <><button className="b g" onClick={resend} disabled={verify.busy}>Resend verification email</button><Msg a={verify} /></>}
        <details className="fold">
          <summary>Change email</summary>
          <form onSubmit={changeEmail}>
            <label>New email<input name="email" type="email" required autoComplete="email" /></label>
            <label>Current password<input name="password" type="password" required autoComplete="current-password" /></label>
            <button className="b" disabled={email.busy}>Change email</button>
            <Msg a={email} />
          </form>
        </details>
      </div>

      <div className="blk">
        <h3 style={{ marginTop: 0 }}>Password</h3>
        <form onSubmit={changePw}>
          <label>Current password<input name="current" type="password" required autoComplete="current-password" /></label>
          <div className="two">
            <label>New password (8+ characters)<input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
            <label>Repeat new password<input name="again" type="password" required minLength={8} autoComplete="new-password" /></label>
          </div>
          <button className="b" disabled={pw.busy}>Change password</button>
          <Msg a={pw} />
        </form>
      </div>

      <div className="blk danger">
        <h3 style={{ marginTop: 0 }}>Delete account</h3>
        <p className="mute">This permanently deletes your topics, images, plans, time log and everything else. It cannot be undone. Download a backup from the menu first if you want a copy.</p>
        <form onSubmit={remove}>
          <label className="checkline"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} />I understand this deletes all my data</label>
          <label>Your password<input name="password" type="password" required autoComplete="current-password" /></label>
          <button className="b danger-btn" disabled={!sure || del.busy}>Delete my account</button>
          <Msg a={del} />
        </form>
      </div>
    </>
  );
}
