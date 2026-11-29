import { useEffect, useRef, useState } from 'react';

const KEY = 'revise.music';

function ytParse(url) {
  try {
    const u = new URL(url.trim());
    if (!(/(^|\.)youtube\.com$/.test(u.hostname) || u.hostname === 'youtu.be')) return null;
    const list = u.searchParams.get('list');
    const id = u.searchParams.get('v') || (u.hostname === 'youtu.be' ? u.pathname.slice(1) : (u.pathname.match(/\/(?:embed|live|shorts)\/([\w-]{11})/) || [])[1]);
    if (id && /^[\w-]{11}$/.test(id)) return { id, list };
    if (list) return { id: null, list };
  } catch { /* not a URL */ }
  return null;
}
const embedUrl = s => `https://www.youtube-nocookie.com/embed/${s.id || 'videoseries'}?enablejsapi=1&rel=0&origin=${encodeURIComponent(location.origin)}${s.list ? `&list=${s.list}` : ''}`;

function makeNoise(ctx, kind) {
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  const node = ctx.createBufferSource();
  node.buffer = buf; node.loop = true;
  if (kind !== 'rain') return { node, out: node };
  const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 900; lp.type = 'lowpass'; lp.frequency.value = 7000;
  node.connect(hp); hp.connect(lp);
  return { node, out: lp };
}

// Lives in App so music keeps playing when you switch tabs (YouTube shows in a small player).
// The music never counts as study time: only the timer does.
export function useMusic(status, phase) {
  const saved = useRef((() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })()).current;
  const [src, setSrc] = useState(saved.src || { type: 'none' });
  const [on, setOn] = useState(false);
  const [follow, setFollow] = useState(saved.follow ?? true);
  const [volume, setVolume] = useState(saved.volume ?? 0.6);
  const [tracks, setTracks] = useState([]);
  const [idx, setIdx] = useState(0);
  const [ytLoaded, setYtLoaded] = useState(0);
  const audio = useRef(null), ctxRef = useRef(null), noise = useRef(null), frame = useRef(null);

  const playing = on && src.type !== 'none' && (!follow || (status === 'running' && phase === 'focus'));

  useEffect(() => localStorage.setItem(KEY, JSON.stringify({ src: src.type === 'files' ? { type: 'none' } : src, follow, volume })), [src, follow, volume]);

  useEffect(() => {
    if (!audio.current) audio.current = new Audio();
    const a = audio.current;
    const stopNoise = () => {
      const n = noise.current;
      if (!n) return;
      try { n.node.stop(); } catch { /* already stopped */ }
      n.out.disconnect(); n.gain.disconnect(); noise.current = null;
    };
    const startNoise = kind => {
      if (noise.current?.kind === kind) { noise.current.gain.gain.value = volume * 0.5; return; }
      stopNoise();
      const ctx = (ctxRef.current ??= new AudioContext());
      ctx.resume();
      const { node, out } = makeNoise(ctx, kind), gain = ctx.createGain();
      gain.gain.value = volume * 0.5;
      out.connect(gain); gain.connect(ctx.destination); node.start();
      noise.current = { node, out, gain, kind };
    };
    const yt = (func, args = '') => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');

    if (src.type !== 'ambient') stopNoise();
    if (src.type !== 'files') a.pause();
    a.onended = () => setIdx(i => (i + 1) % Math.max(1, tracks.length));
    if (src.type === 'ambient') { if (playing) startNoise(src.kind); else stopNoise(); }
    else if (src.type === 'files' && tracks[idx]) {
      if (a.dataset.url !== tracks[idx].url) { a.src = tracks[idx].url; a.dataset.url = tracks[idx].url; }
      a.volume = volume;
      if (playing) a.play().catch(() => {}); else a.pause();
    } else if (src.type === 'youtube') { yt('setVolume', [Math.round(volume * 100)]); yt(playing ? 'playVideo' : 'pauseVideo'); }
  }, [src, playing, idx, tracks, volume, ytLoaded]);

  const addFiles = files => {
    const added = [...files].filter(f => f.type.startsWith('audio/')).map(f => ({ name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) }));
    if (!added.length) return;
    setTracks(t => [...t, ...added]);
    setSrc({ type: 'files' });
  };
  return { src, setSrc, on, setOn, follow, setFollow, volume, setVolume, tracks, addFiles, idx, setIdx, playing, frame, setYtLoaded };
}

export function YouTubeMini({ music: m }) {
  if (m.src.type !== 'youtube') return null;
  return (
    <div className="yt-mini">
      <iframe ref={m.frame} title="YouTube player" src={embedUrl(m.src)} allow="autoplay; encrypted-media" onLoad={() => m.setYtLoaded(n => n + 1)} />
    </div>
  );
}

export function MusicPanel({ music: m }) {
  const [tab, setTab] = useState(m.src.type === 'none' ? 'ambient' : m.src.type);
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  const useLink = () => {
    const p = ytParse(url);
    if (!p) { setErr('That does not look like a YouTube link.'); return; }
    setErr(''); m.setSrc({ type: 'youtube', ...p });
  };
  const status = m.src.type === 'none' ? 'Pick a sound to begin.'
    : m.playing ? 'Playing now.'
    : m.on && m.follow ? 'Ready. Music starts when your focus timer runs.'
    : m.on ? 'Paused.' : 'Turn music on to hear it.';
  return (
    <div className="blk">
      <div className="acts">
        {[['ambient', 'Ambient sounds'], ['files', 'My files'], ['youtube', 'YouTube']].map(([k, l]) => (
          <button key={k} className={`b ${tab === k ? '' : 'g'}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      <div style={{ margin: '12px 0' }}>
        {tab === 'ambient' && (
          <div className="acts">
            {[['rain', 'Rain'], ['white', 'White noise'], ['brown', 'Brown noise']].map(([k, l]) => (
              <button key={k} className={`b ${m.src.type === 'ambient' && m.src.kind === k ? '' : 'g'}`} onClick={() => m.setSrc({ type: 'ambient', kind: k })}>{l}</button>
            ))}
          </div>
        )}
        {tab === 'files' && (
          <>
            <label className="b g filebtn" style={{ display: 'inline-block' }}>Add audio files
              <input type="file" accept="audio/*" multiple hidden onChange={e => { m.addFiles(e.target.files); e.target.value = ''; }} />
            </label>
            {m.tracks.map((t, i) => (
              <button key={t.url} className={`pal ${m.src.type === 'files' && i === m.idx ? 'on' : ''}`} onClick={() => { m.setSrc({ type: 'files' }); m.setIdx(i); }}>{t.name}</button>
            ))}
            <small className="mute" style={{ display: 'block' }}>Files stay on this device and are not uploaded. The list resets when you refresh.</small>
          </>
        )}
        {tab === 'youtube' && (
          <>
            <div className="srow"><input placeholder="Paste a YouTube video or playlist link" value={url} onChange={e => setUrl(e.target.value)} aria-label="YouTube link" /><button className="b g" onClick={useLink}>Use</button></div>
            {err && <p className="over" role="alert">{err}</p>}
            <small className="mute">A small player appears in the corner. It keeps playing when you change tabs.</small>
          </>
        )}
      </div>
      <div className="acts">
        <button className={`b ${m.on ? '' : 'g'}`} disabled={m.src.type === 'none'} onClick={() => m.setOn(!m.on)}>{m.on ? 'Music on' : 'Music off'}</button>
        <label className="checkline"><input type="checkbox" checked={m.follow} onChange={e => m.setFollow(e.target.checked)} />Play only while the focus timer runs</label>
        <label className="checkline">Volume <input type="range" min="0" max="1" step="0.05" value={m.volume} onChange={e => m.setVolume(+e.target.value)} aria-label="Volume" /></label>
      </div>
      <small className="mute">{status} Your study time always comes from the timer, not the music.</small>
    </div>
  );
}
