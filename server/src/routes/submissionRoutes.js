const express = require('express');
const {
  createSubmission,
  addAnswerImages,
  analyseSubmission,
  getEvaluation,
  finalizeEvaluation,
} = require('../controllers/submissionController');

const router = express.Router();

router.post('/', createSubmission);
router.post('/:id/answer-pages', addAnswerImages);
router.post('/:id/analyse', analyseSubmission);
router.get('/:id/evaluation', getEvaluation);
router.post('/:id/finalize', finalizeEvaluation);

module.exports = router;
