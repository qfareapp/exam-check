const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema(
  {
    uri: { type: String, default: '' },
    base64: { type: String, default: '' },
    mimeType: { type: String, default: 'image/jpeg' },
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    qNo: { type: String, required: true },
    text: { type: String, required: true },
    maxMarks: { type: Number, required: true, min: 1 },
    rubricPoints: [{ type: String }],
    type: { type: String, default: 'descriptive' },
    options: [{ key: String, text: String }],
    parentQNo: { type: String, default: null },
    section: { type: String, default: 'Unsectioned' },
  },
  { _id: false }
);

const examTemplateSchema = new mongoose.Schema(
  {
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    subject: { type: String, required: true },
    className: { type: String, required: true },
    questionPaperImages: [imageSchema],
    questions: [questionSchema],
    extractedPaper: { type: mongoose.Schema.Types.Mixed, default: null },
    status: { type: String, enum: ['draft', 'ready'], default: 'draft' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ExamTemplate', examTemplateSchema);
