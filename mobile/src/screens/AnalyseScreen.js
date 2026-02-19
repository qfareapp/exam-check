import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import api from '../api/client';
import Banner from '../components/Banner';
import { colors, spacing } from '../theme/tokens';

export default function AnalyseScreen({ route, navigation }) {
  const { submissionId } = route.params;
  const [message, setMessage] = useState('Press Analyse to run OCR + AI grading.');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const runAnalysis = async () => {
    try {
      setBusy(true);
      setError('');
      setMessage('Analysing...');
      const { data } = await api.post(`/submissions/${submissionId}/analyse`);
      setMessage('Analysis complete.');
      navigation.replace('Report', { submissionId, evaluation: data.evaluation });
    } catch (e) {
      setError(e.response?.data?.message || 'Analysis failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Banner text={message} />
      <Banner text={error} tone="error" />

      <Text style={styles.meta}>Submission ID: {submissionId}</Text>
      <TouchableOpacity style={[styles.btn, busy && styles.disabled]} disabled={busy} onPress={runAnalysis}>
        <Text style={styles.btnText}>{busy ? 'Analysing...' : 'Analyse'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream, padding: spacing.lg },
  meta: { color: colors.muted, marginBottom: spacing.md },
  btn: { backgroundColor: colors.mint, borderRadius: 12, alignItems: 'center', padding: spacing.sm },
  disabled: { opacity: 0.6 },
  btnText: { color: colors.white, fontWeight: '800' },
});
