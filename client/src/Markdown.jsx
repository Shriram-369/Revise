import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import hljs from 'highlight.js/lib/common';

// react-markdown does not render raw HTML, so pasted scripts or tags cannot run.
const components = {
  pre: ({ children }) => <>{children}</>,
  code({ className, children }) {
    const text = String(children).replace(/\n$/, '');
    const lang = /language-([\w+-]+)/.exec(className || '')?.[1];
    if (!lang && !text.includes('\n')) return <code>{text}</code>;
    const html = lang && hljs.getLanguage(lang) ? hljs.highlight(text, { language: lang }).value : hljs.highlightAuto(text).value;
    return <pre><code className="hljs" dangerouslySetInnerHTML={{ __html: html }} /></pre>;
  },
  a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
  img: ({ alt }) => <span className="mute">[image: {alt || 'not shown'}]</span>,
  table: ({ children }) => <div className="tablewrap"><table>{children}</table></div>
};

export default function Md({ text }) {
  return <div className="md"><ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{text}</ReactMarkdown></div>;
}

export function NotesEditor({ value, onChange }) {
  const [preview, setPreview] = useState(false);
  const ref = useRef();
  const edit = fn => {
    const el = ref.current;
    if (!el) return;
    const r = fn(el.selectionStart, el.selectionEnd);
    onChange(r.text);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(r.a, r.b); });
  };
  const wrap = (pre, post = pre, ph = 'text') => edit((a, b) => {
    const sel = value.slice(a, b) || ph;
    return { text: value.slice(0, a) + pre + sel + post + value.slice(b), a: a + pre.length, b: a + pre.length + sel.length };
  });
  const line = prefix => edit((a, b) => {
    const s = a === 0 ? 0 : value.lastIndexOf('\n', a - 1) + 1, e = value.indexOf('\n', b), stop = e === -1 ? value.length : e;
    const block = value.slice(s, stop).split('\n').map(l => prefix + l).join('\n');
    return { text: value.slice(0, s) + block + value.slice(stop), a: s, b: s + block.length };
  });
  const tools = [
    ['B', 'Bold', () => wrap('**')], ['I', 'Italic', () => wrap('*')], ['Code', 'Inline code', () => wrap('`')],
    ['Block', 'Code block', () => wrap('```\n', '\n```', 'code')], ['H', 'Heading', () => line('## ')],
    ['List', 'Bullet list', () => line('- ')], ['Tasks', 'Checklist', () => line('- [ ] ')], ['Quote', 'Quote', () => line('> ')],
    ['Link', 'Link', () => wrap('[', '](https://)', 'link text')]
  ];
  return (
    <>
      <div className="mdtb">
        <button type="button" className={preview ? '' : 'on'} onClick={() => setPreview(false)}>Write</button>
        <button type="button" className={preview ? 'on' : ''} onClick={() => setPreview(true)}>Preview</button>
        {!preview && tools.map(([label, title, run]) => <button type="button" key={label} title={title} aria-label={title} onClick={run}>{label}</button>)}
      </div>
      {preview
        ? <div className="mdprev">{value.trim() ? <Md text={value} /> : <p className="mute">Nothing to preview yet.</p>}</div>
        : <textarea ref={ref} rows={9} spellCheck value={value} onChange={e => onChange(e.target.value)} placeholder="Write notes in Markdown: **bold**, `code`, - lists, > quotes" aria-label="Notes" />}
    </>
  );
}
