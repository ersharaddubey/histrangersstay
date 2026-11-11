const mongoose = require('mongoose');

// A job application. The CV is stored inside the document (max 4 MB), hidden from normal queries
// and sent only to the admin through GET /api/job-applications/:id/cv
const jobApplicationSchema = new mongoose.Schema({
  job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
  jobTitle: { type: String, required: true }, // saved copy, so the title survives if the job is deleted later
  name: { type: String, required: true, trim: true, maxlength: 80 },
  mobile: { type: String, required: true, trim: true },
  address: { type: String, required: true, trim: true, maxlength: 300 },
  resume: {
    filename: String,
    contentType: String,
    size: Number,
    data: { type: Buffer, select: false },
  },
  status: { type: String, enum: ['new', 'shortlisted', 'rejected'], default: 'new' },
}, { timestamps: true });

module.exports = mongoose.model('JobApplication', jobApplicationSchema);
