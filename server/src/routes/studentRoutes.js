const express = require('express');
const { createStudent, listStudents } = require('../controllers/studentController');

const router = express.Router();

router.post('/', createStudent);
router.get('/', listStudents);

module.exports = router;
