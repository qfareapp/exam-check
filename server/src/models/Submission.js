const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema(
  {
    uri: { type: String, default: '' },
    base64: { type: String, default: '' },
    mimeType: { type: String, default: 'image/jpeg' },
  },
  { _id: false }
);

const answerMappingSchema = new mongoose.Schema(
  {
    qNo: { type: String, required: true },
    answerText: { type: String, required: true },
  },
  { _id: false }
);

const submissionSchema = new mongoose.Schema(
  {
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    examTemplateId: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamTemplate', required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    answerSheetImages: [imageSchema],
    answerMappings: [answerMappingSchema],
    status: {
      type: String,
      enum: ['uploaded', 'processing', 'review_required', 'completed'],
      default: 'uploaded',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Submission', submissionSchema);
