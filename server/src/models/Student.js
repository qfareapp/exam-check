const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    rollNumber: { type: String, required: true },
    className: { type: String, required: true },
  },
  { timestamps: true }
);

studentSchema.index({ teacherId: 1, rollNumber: 1 }, { unique: true });

module.exports = mongoose.model('Student', studentSchema);
