import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { colors, spacing } from '../theme/tokens';

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const Card = ({ label, onPress }) => (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      <Text style={styles.cardText}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.headline}>Welcome, {user?.name || 'Teacher'}</Text>
      <Text style={styles.sub}>Create one question paper template, then evaluate many students.</Text>

      <Card label="Create Exam Template" onPress={() => navigation.navigate('CreateExam')} />
      <Card label="Add Student" onPress={() => navigation.navigate('CreateStudent')} />
      <Card label="New Student Submission" onPress={() => navigation.navigate('NewSubmission')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream, padding: spacing.lg },
  headline: { fontSize: 26, fontWeight: '800', color: colors.slate, marginBottom: spacing.xs },
  sub: { color: colors.muted, marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderLeftColor: colors.oak,
    borderLeftWidth: 4,
  },
  cardText: { color: colors.slate, fontSize: 16, fontWeight: '700' },
});
