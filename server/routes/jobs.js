const Job = require('../models/Job');
const crud = require('../utils/crud');

// Public: GET /api/jobs  (only active jobs whose last date has not passed)
// Admin:  GET /api/jobs/admin/all, POST, PUT /:id, DELETE /:id
module.exports = crud(Job, {
  sort: { createdAt: -1 },
  publicFilter: () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return { active: true, $or: [{ lastDate: null }, { lastDate: { $gte: today } }] };
  },
});
