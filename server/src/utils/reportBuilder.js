function buildStudentReport({ submission, evaluation, student, examTemplate }) {
  return {
    generatedAt: new Date().toISOString(),
    student: {
      id: student?._id,
      name: student?.name,
      rollNumber: student?.rollNumber,
      className: student?.className,
    },
    exam: {
      id: examTemplate?._id,
      title: examTemplate?.title,
      subject: examTemplate?.subject,
      className: examTemplate?.className,
    },
    submission: {
      id: submission?._id,
      status: submission?.status,
    },
    score: {
      total: evaluation?.totalMarks,
      maxTotal: evaluation?.maxTotalMarks,
      percentage:
        evaluation?.maxTotalMarks > 0
          ? Number(((evaluation.totalMarks / evaluation.maxTotalMarks) * 100).toFixed(2))
          : 0,
    },
    questionWise: evaluation?.questionWise || [],
    summary: evaluation?.aiSummary || '',
  };
}

module.exports = { buildStudentReport };
