const ExamTemplate = require('../models/ExamTemplate');
const { extractQuestionsFromQuestionPaper } = require('../services/ocrService');

async function createExamTemplate(req, res) {
  const { title, subject, className } = req.body;
  if (!title || !subject || !className) {
    return res.status(400).json({ message: 'title, subject and className are required' });
  }

  const template = await ExamTemplate.create({
    teacherId: req.user.id,
    title,
    subject,
    className,
  });

  return res.status(201).json(template);
}

async function addQuestionPaperImages(req, res) {
  const { id } = req.params;
  const images = Array.isArray(req.body?.images)
    ? req.body.images
    : Array.isArray(req.body?.questionPaperImages)
    ? req.body.questionPaperImages
    : [];

  if (!Array.isArray(images) || images.length === 0) {
    return res.status(400).json({
      message: 'question pages are required (send as body.images). PDF pages are supported.',
    });
  }

  const template = await ExamTemplate.findOne({ _id: id, teacherId: req.user.id });
  if (!template) {
    return res.status(404).json({ message: 'Exam template not found' });
  }

  template.questionPaperImages = images;
  await template.save();

  return res.json(template);
}

async function saveQuestions(req, res) {
  const { id } = req.params;
  const { questions, parsedPaper } = req.body;

  if (!Array.isArray(questions) || questions.length === 0) {
    return res.status(400).json({ message: 'questions array is required' });
  }

  const template = await ExamTemplate.findOne({ _id: id, teacherId: req.user.id });
  if (!template) {
    return res.status(404).json({ message: 'Exam template not found' });
  }

  template.questions = questions;
  if (parsedPaper && typeof parsedPaper === 'object') {
    template.extractedPaper = parsedPaper;
  }
  template.status = 'ready';
  await template.save();

  return res.json(template);
}

async function extractQuestions(req, res) {
  const { id } = req.params;

  const template = await ExamTemplate.findOne({ _id: id, teacherId: req.user.id });
  if (!template) {
    return res.status(404).json({ message: 'Exam template not found' });
  }

  if (!Array.isArray(template.questionPaperImages) || template.questionPaperImages.length === 0) {
    return res.status(400).json({ message: 'Upload question paper images first' });
  }

  const parsedPaper = await extractQuestionsFromQuestionPaper({
    questionPaperImages: template.questionPaperImages,
    subject: template.subject,
  });

  template.extractedPaper = parsedPaper;
  await template.save();

  return res.json({
    questions: parsedPaper.questions || [],
    parsedPaper,
  });
}

async function listExamTemplates(req, res) {
  const templates = await ExamTemplate.find({ teacherId: req.user.id }).sort({ createdAt: -1 });
  return res.json(templates);
}

module.exports = {
  createExamTemplate,
  addQuestionPaperImages,
  saveQuestions,
  extractQuestions,
  listExamTemplates,
};
