import { useCallback, useEffect, useRef, useState } from 'react';
import { Briefcase, Check, Clock, MapPin, Upload, Users, X } from 'lucide-react';
import api, { errMsg, fmtDate } from '../api';
import PageTop from '../components/PageTop';

const MAX_MB = 4;
const OK_EXT = ['.pdf', '.doc', '.docx'];
const chip = 'inline-flex items-center gap-1.5 rounded-full bg-white/60 px-3 py-1 text-sm text-ink/80';

const sizeLabel = (b) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

function ApplyModal({ job, onClose }) {
  const [f, setF] = useState({ name: '', mobile: '', address: '' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const first = useRef(null);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    const prev = document.body.style.overflow;
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    first.current?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  const pick = (e) => {
    const picked = e.target.files?.[0] || null;
    setError('');
    if (!picked) return setFile(null);
    const ext = picked.name.slice(picked.name.lastIndexOf('.')).toLowerCase();
    if (!OK_EXT.includes(ext)) { e.target.value = ''; setFile(null); return setError('Please choose a PDF, DOC or DOCX file'); }
    if (picked.size > MAX_MB * 1024 * 1024) { e.target.value = ''; setFile(null); return setError(`CV is too large. Maximum ${MAX_MB} MB.`); }
    setFile(picked);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const mobile = f.mobile.replace(/[\s-]/g, '');
    if (!/^\+?\d{10,14}$/.test(mobile)) return setError('Please enter a valid mobile number');
    if (!file) return setError(`Please attach your CV (PDF or Word, max ${MAX_MB} MB)`);
    const fd = new FormData();
    fd.append('jobId', job._id);
    fd.append('name', f.name);
    fd.append('mobile', mobile);
    fd.append('address', f.address);
    fd.append('cv', file);
    setBusy(true);
    try {
      const { data } = await api.post('/job-applications', fd);
      setDone(data.message);
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-[200] grid place-items-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-label={`Apply for ${job.title}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="surface max-h-[92vh] w-full max-w-lg overflow-y-auto p-6 md:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl">{done ? 'Application received' : 'Apply now'}</h2>
            {!done && <p className="mt-1 text-ink/75">{job.title}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/60 text-ink transition hover:bg-white"><X size={18} /></button>
        </div>

        {done ? (
          <div className="mt-6 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white/50 text-gold-700"><Check size={32} /></span>
            <p className="mt-4 text-ink/80">{done}</p>
            <button type="button" className="bt-dark mt-6" onClick={onClose}>Close</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block"><span className="lbl">Full name</span><input ref={first} className="inp" value={f.name} onChange={set('name')} autoComplete="name" required minLength={2} maxLength={80} /></label>
            <label className="block"><span className="lbl">Mobile number</span><input className="inp" type="tel" inputMode="tel" value={f.mobile} onChange={set('mobile')} autoComplete="tel" placeholder="98765 43210" required /></label>
            <label className="block"><span className="lbl">Address</span><textarea className="inp" rows="3" value={f.address} onChange={set('address')} autoComplete="street-address" required minLength={5} maxLength={300} /></label>
            <label className="block">
              <span className="lbl">CV (PDF, DOC or DOCX, max {MAX_MB} MB)</span>
              <input className="inp" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={pick} required />
              {file && <span className="mt-1.5 flex items-center gap-1.5 text-sm text-ink/75"><Upload size={14} />{file.name} ({sizeLabel(file.size)})</span>}
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button className="bt-gold w-full" disabled={busy}>{busy ? 'Sending…' : 'Submit application'}</button>
          </form>
        )}
      </div>
    </div>
  );
}

function JobCard({ job, onApply }) {
  const [more, setMore] = useState(false);
  const reqs = String(job.requirements || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const hasMore = reqs.length > 0 || job.salary || job.experience || String(job.description || '').length > 220;

  return (
    <article className="surface p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-3xl">{job.title}</h2>
          {job.department && <p className="mt-1 text-ink/70">{job.department}</p>}
        </div>
        <button type="button" className="bt-gold" onClick={() => onApply(job)}>Apply now</button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className={chip}><Briefcase size={14} />{job.type}</span>
        {job.location && <span className={chip}><MapPin size={14} />{job.location}</span>}
        {job.openings > 1 && <span className={chip}><Users size={14} />{job.openings} openings</span>}
        {job.lastDate && <span className={chip}><Clock size={14} />Apply by {fmtDate(job.lastDate)}</span>}
      </div>

      {job.description && <p className={`mt-4 whitespace-pre-line text-ink/80 ${more ? '' : 'line-clamp-3'}`}>{job.description}</p>}

      {more && (
        <div className="mt-4 space-y-3 text-ink/80">
          {job.experience && <p><b>Experience:</b> {job.experience}</p>}
          {job.salary && <p><b>Salary:</b> {job.salary}</p>}
          {reqs.length > 0 && (
            <div>
              <p className="font-medium text-ink">Requirements</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">{reqs.map((r, i) => <li key={i}>{r}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {hasMore && <button type="button" className="mt-3 text-sm font-medium text-gold-800 underline underline-offset-4" onClick={() => setMore(!more)} aria-expanded={more}>{more ? 'Show less' : 'Show details'}</button>}
    </article>
  );
}

export default function Careers() {
  const [jobs, setJobs] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [applying, setApplying] = useState(null);
  const close = useCallback(() => setApplying(null), []);

  useEffect(() => {
    api.get('/jobs').then((r) => setJobs(r.data)).catch((e) => { setLoadErr(errMsg(e)); setJobs([]); });
  }, []);

  return (
    <>
      <PageTop eyebrow="Careers" title="Work with Hi Strangers" text="Join the team that hosts travellers from around the world in Manali. Pick a role and apply in two minutes." />
      <section className="wrap max-w-4xl pb-24">
        {jobs === null ? (
          <p className="text-center text-ink/68">Loading openings…</p>
        ) : loadErr ? (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-center text-sm text-red-700">{loadErr}</p>
        ) : jobs.length === 0 ? (
          <div className="surface p-10 text-center">
            <h2 className="text-3xl">No openings right now</h2>
            <p className="mt-2 text-ink/75">We are not hiring at the moment. Please check back soon.</p>
          </div>
        ) : (
          <div className="space-y-6">{jobs.map((j) => <JobCard key={j._id} job={j} onApply={setApplying} />)}</div>
        )}
      </section>
      {applying && <ApplyModal job={applying} onClose={close} />}
    </>
  );
}
