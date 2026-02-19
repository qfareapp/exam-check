const express = require('express');
const authRoutes = require('./authRoutes');
const examTemplateRoutes = require('./examTemplateRoutes');
const studentRoutes = require('./studentRoutes');
const submissionRoutes = require('./submissionRoutes');
const reportRoutes = require('./reportRoutes');
const qualityRoutes = require('./qualityRoutes');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/exam-templates', requireAuth, examTemplateRoutes);
router.use('/students', requireAuth, studentRoutes);
router.use('/submissions', requireAuth, submissionRoutes);
router.use('/reports', requireAuth, reportRoutes);
router.use('/quality', requireAuth, qualityRoutes);

module.exports = router;
