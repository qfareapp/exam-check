import React, { useCallback, useState } from 'react';
import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import api from '../api/client';
import Banner from '../components/Banner';
import { useAuth } from '../context/AuthContext';
import { colors, spacing } from '../theme/tokens';

export default function ProfileScreen() {
  const navigation = useNavigation();
  const { user, logout } = useAuth();
  const [reports, setReports] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const { data } = await api.get('/reports');
      setReports(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReports();
    }, [loadReports])
  );

  const openReport = (item) => {
    navigation.navigate('Report', {
      submissionId: item.submissionId,
      evaluation: item.evaluation,
    });
  };

  const onLogout = () => {
    logout();
    navigation.getParent()?.replace('Login');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Banner text={error} tone="error" />

      <View style={styles.profileCard}>
        <Text style={styles.name}>{user?.name || 'Teacher'}</Text>
        <Text style={styles.meta}>{user?.email || ''}</Text>
      </View>

      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Analysed Reports</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={loadReports}>
          <Text style={styles.refreshText}>{loading ? 'Loading...' : 'Refresh'}</Text>
        </TouchableOpacity>
      </View>

      {reports.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No analysed reports yet.</Text>
        </View>
      ) : (
        reports.map((item) => (
          <TouchableOpacity key={String(item.submissionId)} style={styles.reportCard} onPress={() => openReport(item)}>
            <Text style={styles.reportTitle}>{item.examTemplate?.title || 'Exam Template'}</Text>
            <Text style={styles.reportMeta}>
              {item.student?.name || 'Unknown Student'} ({item.student?.rollNumber || 'N/A'})
            </Text>
            <Text style={styles.reportMeta}>
              Score: {item.evaluation?.totalMarks} / {item.evaluation?.maxTotalMarks}
            </Text>
            <Text style={styles.reportMeta}>Class: {item.student?.className || item.examTemplate?.className || 'N/A'}</Text>
          </TouchableOpacity>
        ))
      )}

      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.lg, paddingBottom: spacing.lg * 2 },
  profileCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.oak,
  },
  name: { fontSize: 22, fontWeight: '800', color: colors.slate },
  meta: { color: colors.muted, marginTop: 4 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.slate },
  refreshBtn: {
    backgroundColor: colors.white,
    borderRadius: 10,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  refreshText: { color: colors.oak, fontWeight: '700' },
  reportCard: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  reportTitle: { color: colors.slate, fontSize: 16, fontWeight: '700' },
  reportMeta: { color: colors.muted, marginTop: 2 },
  emptyCard: { backgroundColor: colors.white, borderRadius: 12, padding: spacing.md },
  emptyText: { color: colors.muted },
  logoutBtn: {
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 12,
    padding: spacing.sm,
    alignItems: 'center',
  },
  logoutText: { color: colors.danger, fontWeight: '700' },
});
