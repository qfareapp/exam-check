import React, { useState } from 'react';
import { ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import api from '../api/client';
import SerialImagePicker from '../components/SerialImagePicker';
import Banner from '../components/Banner';
import { colors, spacing } from '../theme/tokens';

const emptyQuestion = { qNo: '', text: '', maxMarks: '1', rubricPoints: '' };

export default function CreateExamScreen() {
  const [templateId, setTemplateId] = useState('');
  const [title, setTitle] = useState('Unit Test 1');
  const [subject, setSubject] = useState('Science');
  const [className, setClassName] = useState('Class 7');
  const [images, setImages] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [parsedPaper, setParsedPaper] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [extracting, setExtracting] = useState(false);

  const ensureTemplate = async () => {
    if (templateId) return templateId;
    const { data: created } = await api.post('/exam-templates', { title, subject, className });
    setTemplateId(created._id);
    return created._id;
  };

  const toImagePayload = (items) =>
    items.map((img) => ({
      uri: img.uri,
      base64: img.base64,
      mimeType: img.mimeType || 'image/jpeg',
    }));

  const extractQuestions = async () => {
    try {
      setError('');
      setMessage('');
      if (!images.length) {
        setError('Capture question paper pages first');
        return;
      }

      setExtracting(true);
      const id = await ensureTemplate();
      await api.post(`/exam-templates/${id}/question-pages`, { images: toImagePayload(images) });
      const { data } = await api.post(`/exam-templates/${id}/extract-questions`);
      setParsedPaper(data.parsedPaper || null);

      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        setMessage('OCR could not detect questions. You can still enter them manually.');
        return;
      }

      setQuestions(
        data.questions.map((q) => ({
          qNo: String(q.qNo || ''),
          text: q.text || '',
          maxMarks: String(q.maxMarks || 1),
          rubricPoints: Array.isArray(q.rubricPoints) ? q.rubricPoints.join(', ') : '',
          type: q.type || 'descriptive',
          options: Array.isArray(q.options) ? q.options : [],
          parentQNo: q.parentQNo || null,
          section: q.section || 'Unsectioned',
        }))
      );
      setMessage(`Extracted ${data.questions.length} question(s). Review and edit before saving.`);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to extract questions from question paper');
    } finally {
      setExtracting(false);
    }
  };

  const submit = async () => {
    try {
      setError('');
      const id = await ensureTemplate();
      await api.post(`/exam-templates/${id}/question-pages`, { images: toImagePayload(images) });

      const payload = questions.map((q) => ({
        qNo: q.qNo,
        text: q.text,
        maxMarks: Number(q.maxMarks),
        rubricPoints: q.rubricPoints.split(',').map((x) => x.trim()).filter(Boolean),
        type: q.type || 'descriptive',
        options: Array.isArray(q.options) ? q.options : [],
        parentQNo: q.parentQNo || null,
        section: q.section || 'Unsectioned',
      }));

      await api.post(`/exam-templates/${id}/questions`, { questions: payload, parsedPaper });
      setMessage('Exam template created and ready for student submissions.');
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to create exam template');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Banner text={message} />
      <Banner text={error} tone="error" />

      <Text style={styles.label}>Exam Title</Text>
      <TextInput value={title} onChangeText={setTitle} style={styles.input} />

      <Text style={styles.label}>Subject</Text>
      <TextInput value={subject} onChangeText={setSubject} style={styles.input} />

      <Text style={styles.label}>Class</Text>
      <TextInput value={className} onChangeText={setClassName} style={styles.input} />

      <SerialImagePicker title="Capture Question Paper Pages (serial order)" images={images} onChange={setImages} />
      <TouchableOpacity style={styles.extractBtn} onPress={extractQuestions} disabled={extracting}>
        <Text style={styles.extractBtnText}>{extracting ? 'Extracting...' : 'Extract Questions from Images'}</Text>
      </TouchableOpacity>

      {parsedPaper ? (
        <View style={styles.previewCard}>
          <Text style={styles.previewTitle}>Detected Paper Structure (Review)</Text>
          <Text style={styles.previewText}>School: {parsedPaper.examMeta?.schoolName || '-'}</Text>
          <Text style={styles.previewText}>Exam: {parsedPaper.examMeta?.examTitle || '-'}</Text>
          <Text style={styles.previewText}>Subject: {parsedPaper.examMeta?.subject || subject}</Text>
          <Text style={styles.previewText}>Class: {parsedPaper.examMeta?.className || className}</Text>
          <Text style={styles.previewText}>Time: {parsedPaper.examMeta?.time || '-'}</Text>
          <Text style={styles.previewText}>Full Marks: {parsedPaper.examMeta?.fullMarks || '-'}</Text>

          <Text style={styles.previewSubTitle}>Instructions</Text>
          {(parsedPaper.instructions || []).slice(0, 6).map((inst, idx) => (
            <Text key={`${inst}-${idx}`} style={styles.previewBullet}>{`${idx + 1}. ${inst}`}</Text>
          ))}
          {!parsedPaper.instructions?.length ? <Text style={styles.previewText}>No instructions detected.</Text> : null}

          <Text style={styles.previewSubTitle}>Sections</Text>
          {(parsedPaper.sections || []).map((sec, secIdx) => (
            <Text key={`${sec.title || 'section'}-${secIdx}`} style={styles.previewBullet}>
              {sec.title}
              {sec.perQuestionMarks && sec.questionCount
                ? ` | ${sec.perQuestionMarks} x ${sec.questionCount} = ${sec.totalMarks}`
                : sec.questionCount
                ? ` | ${sec.questionCount} questions`
                : ''}
            </Text>
          ))}
          {!parsedPaper.sections?.length ? <Text style={styles.previewText}>No sections detected.</Text> : null}
        </View>
      ) : null}

      <Text style={styles.heading}>Questions and Rubric</Text>
      <View style={styles.sampleCard}>
        <Text style={styles.sampleTitle}>Sample Manual Entry Format</Text>
        <Text style={styles.sampleText}>Q No: 1</Text>
        <Text style={styles.sampleText}>Question: Define photosynthesis.</Text>
        <Text style={styles.sampleText}>Max Marks: 5</Text>
        <Text style={styles.sampleText}>Rubric: definition, chlorophyll, sunlight</Text>
      </View>

      {questions.length === 0 ? <Text style={styles.emptyHint}>No questions added yet. Tap Add Question to start.</Text> : null}

      {questions.map((q, idx) => (
        <View key={`${q.qNo || 'q'}-${idx}`} style={styles.card}>
          <Text style={styles.cardTitle}>Question {idx + 1}</Text>
          <TextInput value={q.qNo} onChangeText={(val) => {
            const next = [...questions]; next[idx].qNo = val; setQuestions(next);
          }} style={styles.input} placeholder="Q No" />
          <TextInput value={q.text} onChangeText={(val) => {
            const next = [...questions]; next[idx].text = val; setQuestions(next);
          }} style={styles.input} placeholder="Question text" multiline />
          <TextInput value={q.maxMarks} onChangeText={(val) => {
            const next = [...questions]; next[idx].maxMarks = val; setQuestions(next);
          }} style={styles.input} placeholder="Max marks" keyboardType="numeric" />
          <TextInput value={q.rubricPoints} onChangeText={(val) => {
            const next = [...questions]; next[idx].rubricPoints = val; setQuestions(next);
          }} style={styles.input} placeholder="Rubric points comma-separated" />
        </View>
      ))}

      <TouchableOpacity
        style={styles.addQuestion}
        onPress={() => setQuestions([...questions, { ...emptyQuestion }])}
      >
        <Text style={styles.addQuestionText}>Add Question</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.submit} onPress={submit}>
        <Text style={styles.submitText}>Save Exam Template</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.lg, paddingBottom: spacing.lg * 2 },
  label: { fontWeight: '700', color: colors.slate, marginBottom: 6 },
  input: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  heading: { fontSize: 18, fontWeight: '800', color: colors.slate, marginBottom: spacing.sm },
  sampleCard: { backgroundColor: '#f4f8ff', borderRadius: 14, padding: spacing.sm, marginBottom: spacing.sm },
  sampleTitle: { fontWeight: '800', color: colors.slate, marginBottom: spacing.xs },
  sampleText: { color: colors.slate, marginBottom: 2 },
  emptyHint: { color: colors.muted, marginBottom: spacing.sm },
  card: { backgroundColor: colors.white, borderRadius: 14, padding: spacing.sm, marginBottom: spacing.sm },
  cardTitle: { fontWeight: '700', marginBottom: spacing.xs, color: colors.oak },
  addQuestion: {
    borderWidth: 1,
    borderColor: colors.oak,
    borderRadius: 12,
    alignItems: 'center',
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  addQuestionText: { color: colors.oak, fontWeight: '700' },
  extractBtn: {
    backgroundColor: colors.slate,
    borderRadius: 12,
    alignItems: 'center',
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  extractBtnText: { color: colors.white, fontWeight: '700' },
  previewCard: { backgroundColor: colors.white, borderRadius: 14, padding: spacing.sm, marginBottom: spacing.sm },
  previewTitle: { fontWeight: '800', color: colors.slate, marginBottom: spacing.xs },
  previewSubTitle: { fontWeight: '700', color: colors.oak, marginTop: spacing.xs, marginBottom: 4 },
  previewText: { color: colors.slate, marginBottom: 2 },
  previewBullet: { color: colors.muted, marginBottom: 2 },
  submit: { backgroundColor: colors.mint, borderRadius: 12, alignItems: 'center', padding: spacing.sm },
  submitText: { color: colors.white, fontWeight: '800' },
});
