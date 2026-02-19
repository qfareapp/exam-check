const Evaluation = require('../models/Evaluation');
const Submission = require('../models/Submission');
const Student = require('../models/Student');
const ExamTemplate = require('../models/ExamTemplate');

async function listReports(req, res) {
  const evaluations = await Evaluation.find({ teacherId: req.user.id }).sort({ updatedAt: -1 }).lean();
  if (!evaluations.length) return res.json([]);

  const submissionIds = evaluations.map((e) => e.submissionId);
  const submissions = await Submission.find({ _id: { $in: submissionIds } }).lean();
  const submissionById = new Map(submissions.map((s) => [String(s._id), s]));

  const studentIds = submissions.map((s) => s.studentId);
  const templateIds = submissions.map((s) => s.examTemplateId);

  const [students, templates] = await Promise.all([
    Student.find({ _id: { $in: studentIds } }).lean(),
    ExamTemplate.find({ _id: { $in: templateIds } }).lean(),
  ]);

  const studentById = new Map(students.map((s) => [String(s._id), s]));
  const templateById = new Map(templates.map((t) => [String(t._id), t]));

  const reports = evaluations.map((evaluation) => {
    const submission = submissionById.get(String(evaluation.submissionId));
    const student = submission ? studentById.get(String(submission.studentId)) : null;
    const template = submission ? templateById.get(String(submission.examTemplateId)) : null;

    return {
      submissionId: evaluation.submissionId,
      evaluation,
      student: student
        ? {
            id: student._id,
            name: student.name,
            rollNumber: student.rollNumber,
            className: student.className,
          }
        : null,
      examTemplate: template
        ? {
            id: template._id,
            title: template.title,
            subject: template.subject,
            className: template.className,
          }
        : null,
    };
  });

  return res.json(reports);
}

module.exports = { listReports };
