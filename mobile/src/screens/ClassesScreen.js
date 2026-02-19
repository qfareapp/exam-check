import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client';
import Banner from '../components/Banner';
import { colors, spacing } from '../theme/tokens';

export default function ClassesScreen() {
  const [examTemplates, setExamTemplates] = useState([]);
  const [students, setStudents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      setError('');
      setLoading(true);
      const [templatesRes, studentsRes] = await Promise.all([
        api.get('/exam-templates'),
        api.get('/students'),
      ]);
      setExamTemplates(templatesRes.data || []);
      setStudents(studentsRes.data || []);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load class data');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const classGroups = useMemo(() => {
    const byClass = new Map();

    examTemplates.forEach((template) => {
      const key = template.className || 'Unassigned Class';
      if (!byClass.has(key)) byClass.set(key, { className: key, templates: [], students: [] });
      byClass.get(key).templates.push(template);
    });

    students.forEach((student) => {
      const key = student.className || 'Unassigned Class';
      if (!byClass.has(key)) byClass.set(key, { className: key, templates: [], students: [] });
      byClass.get(key).students.push(student);
    });

    return Array.from(byClass.values()).sort((a, b) => a.className.localeCompare(b.className));
  }, [examTemplates, students]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Banner text={error} tone="error" />

      <View style={styles.headerRow}>
        <Text style={styles.title}>Classes Overview</Text>
        <TouchableOpacity onPress={load} style={styles.refreshBtn}>
          <Text style={styles.refreshText}>{loading ? 'Loading...' : 'Refresh'}</Text>
        </TouchableOpacity>
      </View>

      {classGroups.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No classes found. Add students and exam templates first.</Text>
        </View>
      ) : (
        classGroups.map((group) => (
          <View key={group.className} style={styles.classCard}>
            <Text style={styles.classTitle}>{group.className}</Text>

            <Text style={styles.sectionTitle}>Exam Templates ({group.templates.length})</Text>
            {group.templates.length ? (
              group.templates.map((template) => (
                <View key={template._id} style={styles.itemRow}>
                  <Text style={styles.itemTitle}>{template.title}</Text>
                  <Text style={styles.itemMeta}>{template.subject}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.noneText}>No templates for this class.</Text>
            )}

            <Text style={styles.sectionTitle}>Students ({group.students.length})</Text>
            {group.students.length ? (
              group.students.map((student) => (
                <View key={student._id} style={styles.itemRow}>
                  <Text style={styles.itemTitle}>{student.name}</Text>
                  <Text style={styles.itemMeta}>Roll: {student.rollNumber}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.noneText}>No students for this class.</Text>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.lg, paddingBottom: spacing.lg * 2 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.slate },
  refreshBtn: {
    backgroundColor: colors.white,
    borderRadius: 10,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  refreshText: { color: colors.oak, fontWeight: '700' },
  emptyCard: { backgroundColor: colors.white, borderRadius: 12, padding: spacing.md },
  emptyText: { color: colors.muted },
  classCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderLeftWidth: 4,
    borderLeftColor: colors.oak,
  },
  classTitle: { fontSize: 18, fontWeight: '800', color: colors.slate, marginBottom: spacing.xs },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.oak, marginTop: spacing.xs, marginBottom: 6 },
  itemRow: {
    borderRadius: 10,
    backgroundColor: '#f9fafb',
    padding: spacing.sm,
    marginBottom: 6,
  },
  itemTitle: { color: colors.slate, fontWeight: '700' },
  itemMeta: { color: colors.muted, fontSize: 12 },
  noneText: { color: colors.muted, marginBottom: spacing.xs },
});
