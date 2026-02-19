import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import api from '../api/client';
import SerialImagePicker from '../components/SerialImagePicker';
import Banner from '../components/Banner';
import { colors, spacing } from '../theme/tokens';

export default function NewSubmissionScreen({ navigation }) {
  const [examTemplates, setExamTemplates] = useState([]);
  const [students, setStudents] = useState([]);
  const [examTemplateId, setExamTemplateId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [templateDropdownOpen, setTemplateDropdownOpen] = useState(false);
  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);
  const [images, setImages] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const load = async () => {
      const [templatesRes, studentsRes] = await Promise.all([
        api.get('/exam-templates'),
        api.get('/students'),
      ]);
      setExamTemplates(templatesRes.data);
      setStudents(studentsRes.data);
      if (templatesRes.data[0]) setExamTemplateId(templatesRes.data[0]._id);
      if (studentsRes.data[0]) setStudentId(studentsRes.data[0]._id);
    };

    load().catch((e) => setError(e.response?.data?.message || 'Failed to load data'));
  }, []);

  const selectedTemplate = examTemplates.find((t) => t._id === examTemplateId);
  const selectedStudent = students.find((s) => s._id === studentId);

  const submit = async () => {
    try {
      setError('');
      if (!images.length) {
        setError('Upload at least one answer page (image or PDF) before submitting.');
        return;
      }

      const { data: submission } = await api.post('/submissions', { examTemplateId, studentId });
      const imagePayload = images.map((img) => ({
        uri: img.uri,
        base64: img.base64,
        mimeType: img.mimeType || 'image/jpeg',
      }));
      await api.post(`/submissions/${submission._id}/answer-pages`, {
        images: imagePayload,
        answerSheetImages: imagePayload,
      });
      setMessage('Submission uploaded. You can analyse now.');
      navigation.navigate('Analyse', { submissionId: submission._id });
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to upload submission');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Banner text={message} />
      <Banner text={error} tone="error" />

      <Text style={styles.label}>Exam Template</Text>
      <TouchableOpacity
        style={styles.dropdownTrigger}
        onPress={() => setTemplateDropdownOpen((prev) => !prev)}
      >
        <Text style={styles.dropdownTriggerText}>
          {selectedTemplate ? `${selectedTemplate.title} (${selectedTemplate.subject})` : 'Select exam template'}
        </Text>
      </TouchableOpacity>
      {templateDropdownOpen ? (
        <View style={styles.dropdownMenu}>
          {examTemplates.map((template) => (
            <TouchableOpacity
              key={template._id}
              style={styles.dropdownItem}
              onPress={() => {
                setExamTemplateId(template._id);
                setTemplateDropdownOpen(false);
              }}
            >
              <Text style={styles.dropdownItemTitle}>{template.title}</Text>
              <Text style={styles.dropdownItemMeta}>{template.subject} | {template.className}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      <Text style={styles.meta}>
        Selected ID: {examTemplateId || 'None'}
      </Text>
      <Text style={styles.meta}>Available templates: {examTemplates.length}</Text>

      <Text style={styles.label}>Student</Text>
      <TouchableOpacity
        style={styles.dropdownTrigger}
        onPress={() => setStudentDropdownOpen((prev) => !prev)}
      >
        <Text style={styles.dropdownTriggerText}>
          {selectedStudent
            ? `${selectedStudent.name} (${selectedStudent.rollNumber})`
            : 'Select student'}
        </Text>
      </TouchableOpacity>
      {studentDropdownOpen ? (
        <View style={styles.dropdownMenu}>
          {students.map((student) => (
            <TouchableOpacity
              key={student._id}
              style={styles.dropdownItem}
              onPress={() => {
                setStudentId(student._id);
                setStudentDropdownOpen(false);
              }}
            >
              <Text style={styles.dropdownItemTitle}>{student.name}</Text>
              <Text style={styles.dropdownItemMeta}>{student.rollNumber} | {student.className}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      <Text style={styles.meta}>Selected ID: {studentId || 'None'}</Text>
      <Text style={styles.meta}>Available students: {students.length}</Text>

      <SerialImagePicker title="Capture Answer Sheet Pages (serial order)" images={images} onChange={setImages} />
      <Text style={styles.meta}>Selected pages: {images.length}</Text>

      <TouchableOpacity style={styles.submit} onPress={submit}>
        <Text style={styles.submitText}>Upload Submission</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.lg },
  label: { fontWeight: '700', color: colors.slate, marginBottom: 6 },
  input: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  meta: { color: colors.muted, marginBottom: spacing.sm },
  dropdownTrigger: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  dropdownTriggerText: { color: colors.slate, fontWeight: '600' },
  dropdownMenu: {
    backgroundColor: colors.white,
    borderRadius: 12,
    marginBottom: spacing.xs,
    overflow: 'hidden',
  },
  dropdownItem: {
    padding: spacing.sm,
    borderBottomColor: '#e5e7eb',
    borderBottomWidth: 1,
  },
  dropdownItemTitle: { color: colors.slate, fontWeight: '700' },
  dropdownItemMeta: { color: colors.muted, marginTop: 2, fontSize: 12 },
  submit: { backgroundColor: colors.mint, borderRadius: 12, alignItems: 'center', padding: spacing.sm },
  submitText: { color: colors.white, fontWeight: '800' },
});
