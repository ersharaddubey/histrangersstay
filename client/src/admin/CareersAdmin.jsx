import { Fragment, useEffect, useState } from 'react';
import api, { errMsg, fmtDate } from '../api';
import CrudPage from './CrudPage';

const STATUSES = ['new', 'shortlisted', 'rejected'];
const BADGE = { new: 'pending', shortlisted: 'confirmed', rejected: 'cancelled' };
const TYPES = ['Full-time', 'Part-time', 'Internship', 'Volunteer', 'Contract'];

const jobFields = [
  { name: 'title', label: 'Job title', type: 'text', required: true },
  { name: 'department', label: 'Department', type: 'text', hint: 'For example Front desk, Kitchen, Housekeeping' },
  { name: 'type', label: 'Job type', type: 'select', options: TYPES },
  { name: 'location', label: 'Location', type: 'text' },
  { name: 'openings', label: 'Number of openings', type: 'number', min: 1 },
  { name: 'experience', label: 'Experience', type: 'text', hint: 'For example Fresher, 1 to 2 years' },
  { name: 'salary', label: 'Salary (optional)', type: 'text', hint: 'For example 15,000 to 20,000 per month' },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'requirements', label: 'Requirements', type: 'textarea', hint: 'One requirement per line' },
  { name: 'lastDate', label: 'Last date to apply', type: 'date', hint: 'Optional. The job hides itself after this day.' },
  { name: 'active', label: 'Show on website', type: 'checkbox' },
];
const jobColumns = [
  { label: 'Job', render: (j) => <><b>{j.title}</b><br /><small className="muted">{j.department}</small></> },
  { label: 'Type', render: (j) => j.type },
  { label: 'Last date', render: (j) => (j.lastDate ? fmtDate(j.lastDate) : 'Open') },
  { label: 'Shown', render: (j) => (j.active ? 'Yes' : 'Hidden') },
];

function Applications({ rows, setRows, loading, msg, setMsg }) {
  const [status, setStatus] = useState('');
  const [jobId, setJobId] = useState('');
  const [open, setOpen] = useState(null);

  // Jobs that have at least one application (title copy is saved with each application)
  const jobs = [...new Map(rows.map((r) => [r.job, r.jobTitle])).entries()];
  const shown = rows.filter((r) => (!status || r.status === status) && (!jobId || r.job === jobId));

  const changeStatus = async (a, next) => {
    try { await api.patch(`/job-applications/${a._id}/status`, { status: next }); setRows((rs) => rs.map((r) => (r._id === a._id ? { ...r, status: next } : r))); }
    catch (e) { setMsg({ err: true, text: errMsg(e) }); }
  };
  const download = async (a) => {
    try {
      const { data } = await api.get(`/job-applications/${a._id}/cv`, { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const el = document.createElement('a');
      el.href = url; el.download = a.resume?.filename || 'cv'; el.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) { setMsg({ err: true, text: errMsg(e) }); }
  };
  const remove = async (a) => {
    if (!window.confirm(`Delete the application from ${a.name}? The CV will be deleted too.`)) return;
    try { await api.delete(`/job-applications/${a._id}`); setRows((rs) => rs.filter((r) => r._id !== a._id)); }
    catch (e) { setMsg({ err: true, text: errMsg(e) }); }
  };

  return (
    <>
      <div className="section__head"><h1>Job applications</h1></div>
      <div className="tabs">{['', ...STATUSES].map((s) => <button key={s || 'all'} className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>{s || 'All'}</button>)}</div>
      {jobs.length > 1 && (
        <p><select value={jobId} onChange={(e) => setJobId(e.target.value)} style={{ maxWidth: 320 }} aria-label="Filter by job">
          <option value="">All jobs</option>
          {jobs.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select></p>
      )}
      {msg && <div className={`notice ${msg.err ? 'notice--err' : 'notice--ok'}`}>{msg.text}</div>}
      <div className="card scroll">
        {loading ? <p className="muted">Loading…</p> : shown.length === 0 ? <p className="muted">No applications yet. Candidates apply from the Careers page (/careers).</p> : (
          <table className="table">
            <thead><tr><th>Applicant</th><th>Mobile</th><th>Applied for</th><th>Date</th><th>Status</th><th /></tr></thead>
            <tbody>
              {shown.map((a) => (
                <Fragment key={a._id}>
                  <tr>
                    <td><b>{a.name}</b></td>
                    <td><a href={`tel:${a.mobile}`}>{a.mobile}</a></td>
                    <td>{a.jobTitle}</td>
                    <td>{fmtDate(a.createdAt)}</td>
                    <td><select value={a.status} onChange={(e) => changeStatus(a, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select> <span className={`badge badge--${BADGE[a.status]}`}>{a.status}</span></td>
                    <td className="actions">
                      <button className="link" onClick={() => setOpen(open === a._id ? null : a._id)}>{open === a._id ? 'Hide' : 'Address'}</button>
                      <button className="link" onClick={() => download(a)}>Download CV</button>
                      <button className="link danger" onClick={() => remove(a)}>Delete</button>
                    </td>
                  </tr>
                  {open === a._id && <tr><td colSpan="6"><small><b>Address:</b> {a.address}<br /><b>CV file:</b> {a.resume?.filename}</small></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

export default function CareersAdmin() {
  const [tab, setTab] = useState('applications');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    api.get('/job-applications/admin/all').then((r) => setRows(r.data)).catch((e) => setMsg({ err: true, text: errMsg(e) })).finally(() => setLoading(false));
  }, []);

  const fresh = rows.filter((r) => r.status === 'new').length;

  return (
    <>
      <div className="tabs">
        <button className={tab === 'applications' ? 'on' : ''} onClick={() => setTab('applications')}>Applications{fresh ? ` (${fresh} new)` : ''}</button>
        <button className={tab === 'jobs' ? 'on' : ''} onClick={() => setTab('jobs')}>Jobs</button>
      </div>
      {tab === 'applications'
        ? <Applications rows={rows} setRows={setRows} loading={loading} msg={msg} setMsg={setMsg} />
        : <CrudPage title="Job openings" singular="Job" endpoint="/jobs" fields={jobFields} columns={jobColumns}
            defaults={{ type: 'Full-time', location: 'Manali', openings: 1, active: true }}
            note="Active jobs appear on the Careers page (/careers). Candidates apply from there." />}
    </>
  );
}
