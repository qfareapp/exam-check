const express = require('express');
const {
  createExamTemplate,
  addQuestionPaperImages,
  saveQuestions,
  extractQuestions,
  listExamTemplates,
} = require('../controllers/examTemplateController');

const router = express.Router();

router.post('/', createExamTemplate);
router.get('/', listExamTemplates);
router.post('/:id/question-pages', addQuestionPaperImages);
router.post('/:id/extract-questions', extractQuestions);
router.post('/:id/questions', saveQuestions);

module.exports = router;
