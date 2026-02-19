const Submission = require('../models/Submission');
const ExamTemplate = require('../models/ExamTemplate');
const Evaluation = require('../models/Evaluation');
const { extractAnswerMappings } = require('../services/ocrService');
const { gradeSubmission } = require('../services/aiGradingService');

async function createSubmission(req, res) {
  const { examTemplateId, studentId } = req.body;
  if (!examTemplateId || !studentId) {
    return res.status(400).json({ message: 'examTemplateId and studentId are required' });
  }

  const submission = await Submission.create({
    teacherId: req.user.id,
    examTemplateId,
    studentId,
  });

  return res.status(201).json(submission);
}

async function addAnswerImages(req, res) {
  const { id } = req.params;
  const images = Array.isArray(req.body?.images)
    ? req.body.images
    : Array.isArray(req.body?.answerSheetImages)
    ? req.body.answerSheetImages
    : [];

  if (!Array.isArray(images) || images.length === 0) {
    return res.status(400).json({
      message: 'answer pages are required (send as body.images). PDF pages are supported.',
    });
  }

  const submission = await Submission.findOne({ _id: id, teacherId: req.user.id });
  if (!submission) {
    return res.status(404).json({ message: 'Submission not found' });
  }

  submission.answerSheetImages = images;
  await submission.save();

  return res.json(submission);
}

async function analyseSubmission(req, res) {
  const { id } = req.params;

  const submission = await Submission.findOne({ _id: id, teacherId: req.user.id });
  if (!submission) {
    return res.status(404).json({ message: 'Submission not found' });
  }

  const template = await ExamTemplate.findOne({ _id: submission.examTemplateId, teacherId: req.user.id });
  if (!template) {
    return res.status(404).json({ message: 'Exam template not found' });
  }

  submission.status = 'processing';
  await submission.save();

  const answerMappings = await extractAnswerMappings({
    questionPaperImages: template.questionPaperImages,
    answerSheetImages: submission.answerSheetImages,
    questions: template.questions,
    subject: template.subject,
  });

  submission.answerMappings = answerMappings;

  const graded = await gradeSubmission({ questions: template.questions, answerMappings });

  const totalMarks = graded.questionWise.reduce((sum, q) => sum + q.awardedMarks, 0);
  const maxTotalMarks = template.questions.reduce((sum, q) => sum + q.maxMarks, 0);
  const needsReview = graded.questionWise.some((q) => q.needsReview);

  const evaluation = await Evaluation.findOneAndUpdate(
    { submissionId: submission._id },
    {
      teacherId: req.user.id,
      submissionId: submission._id,
      questionWise: graded.questionWise,
      totalMarks,
      maxTotalMarks,
      aiSummary: graded.aiSummary,
      finalized: false,
    },
    { upsert: true, new: true }
  );

  submission.status = needsReview ? 'review_required' : 'completed';
  await submission.save();

  return res.json({ submission, evaluation });
}

async function getEvaluation(req, res) {
  const { id } = req.params;
  const submission = await Submission.findOne({ _id: id, teacherId: req.user.id });
  if (!submission) {
    return res.status(404).json({ message: 'Submission not found' });
  }

  const evaluation = await Evaluation.findOne({ submissionId: id });
  if (!evaluation) {
    return res.status(404).json({ message: 'Evaluation not found' });
  }

  return res.json(evaluation);
}

async function finalizeEvaluation(req, res) {
  const { id } = req.params;
  const { questionWise } = req.body;

  const submission = await Submission.findOne({ _id: id, teacherId: req.user.id });
  if (!submission) {
    return res.status(404).json({ message: 'Submission not found' });
  }

  const template = await ExamTemplate.findById(submission.examTemplateId);
  const evaluation = await Evaluation.findOne({ submissionId: id });

  if (!evaluation) {
    return res.status(404).json({ message: 'Evaluation not found' });
  }

  const merged = evaluation.questionWise.map((existing) => {
    const patch = (questionWise || []).find((q) => q.qNo === existing.qNo);
    if (!patch) return existing;

    const maxMarks = template.questions.find((q) => q.qNo === existing.qNo)?.maxMarks ?? existing.maxMarks;
    const awardedMarks = Math.max(0, Math.min(Number(patch.awardedMarks), maxMarks));

    return {
      ...existing.toObject(),
      awardedMarks,
      remarks: patch.remarks ?? existing.remarks,
      spellingErrors: Array.isArray(patch.spellingErrors) ? patch.spellingErrors : existing.spellingErrors,
      grammarIssues: Array.isArray(patch.grammarIssues) ? patch.grammarIssues : existing.grammarIssues,
      writingStyle: patch.writingStyle ?? existing.writingStyle,
      needsReview: false,
    };
  });

  evaluation.questionWise = merged;
  evaluation.totalMarks = merged.reduce((sum, q) => sum + q.awardedMarks, 0);
  evaluation.finalized = true;
  await evaluation.save();

  submission.status = 'completed';
  await submission.save();

  return res.json(evaluation);
}

module.exports = {
  createSubmission,
  addAnswerImages,
  analyseSubmission,
  getEvaluation,
  finalizeEvaluation,
};
