const mongoose = require('mongoose');

// Job opening. Managed in Admin > Careers > Jobs, shown on the public /careers page.
const jobSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  department: { type: String, default: '', trim: true },
  location: { type: String, default: 'Manali', trim: true },
  type: { type: String, enum: ['Full-time', 'Part-time', 'Internship', 'Volunteer', 'Contract'], default: 'Full-time' },
  experience: { type: String, default: '', trim: true },
  salary: { type: String, default: '', trim: true },
  openings: { type: Number, default: 1, min: 1 },
  description: { type: String, default: '' },
  requirements: { type: String, default: '' }, // one requirement per line
  lastDate: { type: Date, default: null },     // optional: the job hides itself after this day
  active: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Job', jobSchema);
