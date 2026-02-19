const mongoose = require('mongoose');

const questionEvaluationSchema = new mongoose.Schema(
  {
    qNo: { type: String, required: true },
    questionText: { type: String, default: '' },
    maxMarks: { type: Number, required: true },
    awardedMarks: { type: Number, required: true, min: 0 },
    remarks: { type: String, default: '' },
    answerSummaryBullets: [{ type: String }],
    spellingErrors: [{ type: String }],
    grammarIssues: [{ type: String }],
    writingStyle: { type: String, default: '' },
    confidence: { type: Number, min: 0, max: 1, required: true },
    needsReview: { type: Boolean, default: false },
  },
  { _id: false }
);

const evaluationSchema = new mongoose.Schema(
  {
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    submissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', required: true, unique: true },
    questionWise: [questionEvaluationSchema],
    totalMarks: { type: Number, required: true, min: 0 },
    maxTotalMarks: { type: Number, required: true, min: 1 },
    aiSummary: { type: String, default: '' },
    finalized: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Evaluation', evaluationSchema);
