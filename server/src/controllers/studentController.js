const Student = require('../models/Student');

async function createStudent(req, res) {
  const { name, rollNumber, className } = req.body;
  if (!name || !rollNumber || !className) {
    return res.status(400).json({ message: 'name, rollNumber and className are required' });
  }

  try {
    const existing = await Student.findOne({ teacherId: req.user.id, rollNumber });
    if (existing) {
      return res.status(409).json({ message: 'Student with this roll number already exists for this teacher' });
    }

    const student = await Student.create({
      teacherId: req.user.id,
      name,
      rollNumber,
      className,
    });

    return res.status(201).json(student);
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: 'Student with this roll number already exists for this teacher' });
    }
    throw err;
  }
}

async function listStudents(req, res) {
  const students = await Student.find({ teacherId: req.user.id }).sort({ createdAt: -1 });
  return res.json(students);
}

module.exports = { createStudent, listStudents };
