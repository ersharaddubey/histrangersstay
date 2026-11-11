const express = require('express');
const path = require('path');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const Job = require('../models/Job');
const JobApplication = require('../models/JobApplication');
const { protect, adminOnly } = require('../middleware/auth');
const asyncH = require('../utils/asyncH');
const { err } = require('../utils/pricing');

const router = express.Router();

// Vercel functions accept at most ~4.5 MB per request, so the CV limit stays at 4 MB.
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

// The first bytes of the file must match its extension (a renamed .exe is rejected).
function looksLikeRealFile(ext, buf) {
  if (!buf || buf.length < 8) return false;
  if (ext === '.pdf') return buf.slice(0, 4).toString('latin1') === '%PDF';
  if (ext === '.docx') return buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  if (ext === '.doc') return buf.slice(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  return false;
}

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1 } });
const limiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false,
  message: { message: 'Too many applications from this connection. Please try again later.' },
});

// Public: apply (multipart form, CV field name: "cv")
router.post('/', limiter, (req, res, next) => upload.single('cv')(req, res, (e) => {
  if (e) return next(e.code === 'LIMIT_FILE_SIZE' ? err('CV is too large. Maximum 4 MB.') : err(e.message || 'Upload failed'));
  next();
}), asyncH(async (req, res) => {
  const b = req.body;
  const name = String(b.name || '').trim();
  const mobile = String(b.mobile || '').replace(/[\s-]/g, '');
  const address = String(b.address || '').trim();

  if (name.length < 2) throw err('Please enter your name');
  if (!/^\+?\d{10,14}$/.test(mobile)) throw err('Please enter a valid mobile number');
  if (address.length < 5) throw err('Please enter your address');
  if (!req.file) throw err('Please attach your CV (PDF or Word, max 4 MB)');

  const ext = path.extname(req.file.originalname || '').toLowerCase();
  if (!TYPES[ext] || !looksLikeRealFile(ext, req.file.buffer)) throw err('CV must be a valid PDF, DOC or DOCX file');

  const job = await Job.findById(b.jobId).catch(() => null);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (!job || !job.active || (job.lastDate && job.lastDate < today)) throw err('This job is no longer open');

  const already = await JobApplication.exists({ job: job._id, mobile });
  if (already) throw err('You have already applied for this position with this mobile number', 409);

  await JobApplication.create({
    job: job._id, jobTitle: job.title, name, mobile, address,
    resume: { filename: path.basename(req.file.originalname), contentType: TYPES[ext], size: req.file.size, data: req.file.buffer },
  });
  res.status(201).json({ message: `Thank you ${name.split(' ')[0]}! Your application for ${job.title} has been received. We will contact you on ${mobile}.` });
}));

// Admin: list (CV bytes are not included)
router.get('/admin/all', protect, adminOnly, asyncH(async (req, res) => {
  res.json(await JobApplication.find().sort({ createdAt: -1 }));
}));

// Admin: download the CV
router.get('/:id/cv', protect, adminOnly, asyncH(async (req, res) => {
  const a = await JobApplication.findById(req.params.id).select('+resume.data');
  if (!a?.resume?.data) return res.status(404).json({ message: 'No CV found' });
  const safe = String(a.resume.filename || 'cv').replace(/[^\w.\- ]/g, '_');
  res.set('Content-Type', a.resume.contentType || 'application/octet-stream');
  res.set('Content-Disposition', `attachment; filename="${safe}"`);
  res.set('X-Content-Type-Options', 'nosniff');
  res.send(a.resume.data);
}));

router.patch('/:id/status', protect, adminOnly, asyncH(async (req, res) => {
  if (!['new', 'shortlisted', 'rejected'].includes(req.body.status)) throw err('Invalid status');
  const a = await JobApplication.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  if (!a) throw err('Not found', 404);
  res.json(a);
}));

router.delete('/:id', protect, adminOnly, asyncH(async (req, res) => {
  await JobApplication.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
}));

module.exports = router;
