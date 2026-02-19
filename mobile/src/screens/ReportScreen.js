import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import api from '../api/client';
import Banner from '../components/Banner';
import { colors, spacing } from '../theme/tokens';

export default function ReportScreen({ route }) {
  const { submissionId, evaluation: initialEvaluation } = route.params;
  const [evaluation, setEvaluation] = useState(initialEvaluation);
  const [message, setMessage] = useState('Review marks and finalize if needed.');
  const [error, setError] = useState('');

  const total = useMemo(() => (evaluation?.questionWise || []).reduce((sum, q) => sum + Number(q.awardedMarks || 0), 0), [evaluation]);

  const updateMarks = (idx, marks) => {
    const next = { ...evaluation };
    next.questionWise = [...next.questionWise];
    next.questionWise[idx] = { ...next.questionWise[idx], awardedMarks: Number(marks || 0) };
    next.totalMarks = next.questionWise.reduce((sum, q) => sum + Number(q.awardedMarks || 0), 0);
    setEvaluation(next);
  };

  const finalize = async () => {
    try {
      setError('');
      const payload = {
        questionWise: evaluation.questionWise.map((q) => ({
          qNo: q.qNo,
          awardedMarks: q.awardedMarks,
          remarks: q.remarks,
          spellingErrors: q.spellingErrors,
          grammarIssues: q.grammarIssues,
          writingStyle: q.writingStyle,
        })),
      };
      const { data } = await api.post(`/submissions/${submissionId}/finalize`, payload);
      setEvaluation(data);
      setMessage('Evaluation finalized successfully.');
    } catch (e) {
      setError(e.response?.data?.message || 'Finalize failed');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Banner text={message} />
      <Banner text={error} tone="error" />

      <Text style={styles.title}>Total: {total} / {evaluation?.maxTotalMarks}</Text>

      {(evaluation?.questionWise || []).map((q, idx) => (
        <View key={q.qNo} style={styles.card}>
          <Text style={styles.qhead}>Q{q.qNo}: {q.awardedMarks} / {q.maxMarks}</Text>
          <Text style={styles.questionText}>{q.questionText || 'Question text not available.'}</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={String(q.awardedMarks)}
            onChangeText={(val) => updateMarks(idx, val)}
          />
          <Text style={styles.subhead}>Answer Summary</Text>
          {(q.answerSummaryBullets || []).length ? (
            (q.answerSummaryBullets || []).map((point, pIdx) => (
              <Text key={`${q.qNo}-summary-${pIdx}`} style={styles.bullet}>{`\u2022 ${point}`}</Text>
            ))
          ) : (
            <Text style={styles.text}>No summary available.</Text>
          )}
          <Text style={styles.text}>
            <Text style={styles.labelHighlight}>Remarks: </Text>
            {q.remarks || 'N/A'}
          </Text>
          <Text style={styles.text}>
            <Text style={styles.labelHighlight}>Spelling: </Text>
            {(q.spellingErrors || []).join('; ') || 'None'}
          </Text>
          <Text style={styles.text}>
            <Text style={styles.labelHighlight}>Grammar: </Text>
            {(q.grammarIssues || []).join('; ') || 'None'}
          </Text>
          <Text style={styles.text}>
            <Text style={styles.labelHighlight}>Writing Style: </Text>
            {q.writingStyle || 'N/A'}
          </Text>
          <Text style={styles.text}>
            <Text style={styles.labelHighlight}>Confidence: </Text>
            {Math.round((q.confidence || 0) * 100)}%
          </Text>
        </View>
      ))}

      <TouchableOpacity style={styles.submit} onPress={finalize}>
        <Text style={styles.submitText}>Finalize Report</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.lg, paddingBottom: spacing.lg * 2 },
  title: { fontSize: 20, fontWeight: '800', color: colors.slate, marginBottom: spacing.sm },
  card: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  qhead: { fontSize: 16, fontWeight: '700', color: colors.oak, marginBottom: spacing.xs },
  questionText: { color: colors.slate, marginBottom: spacing.xs },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    padding: spacing.xs,
    marginBottom: spacing.xs,
  },
  text: { color: colors.slate, marginBottom: 4 },
  subhead: { color: colors.oak, fontWeight: '700', marginTop: 4, marginBottom: 4 },
  bullet: { color: colors.slate, marginBottom: 2 },
  labelHighlight: {
    color: colors.oak,
    fontWeight: '700',
  },
  submit: { backgroundColor: colors.mint, borderRadius: 12, alignItems: 'center', padding: spacing.sm },
  submitText: { color: colors.white, fontWeight: '800' },
});
