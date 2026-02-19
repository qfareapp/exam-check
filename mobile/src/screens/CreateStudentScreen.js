import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import api from '../api/client';
import Banner from '../components/Banner';
import { colors, spacing } from '../theme/tokens';

export default function CreateStudentScreen() {
  const [name, setName] = useState('Student One');
  const [rollNumber, setRollNumber] = useState('A-01');
  const [className, setClassName] = useState('Class 7');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const save = async () => {
    try {
      setError('');
      await api.post('/students', { name, rollNumber, className });
      setMessage('Student added successfully.');
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to add student');
    }
  };

  return (
    <View style={styles.container}>
      <Banner text={message} />
      <Banner text={error} tone="error" />
      <Text style={styles.label}>Student Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} />
      <Text style={styles.label}>Roll Number</Text>
      <TextInput style={styles.input} value={rollNumber} onChangeText={setRollNumber} />
      <Text style={styles.label}>Class</Text>
      <TextInput style={styles.input} value={className} onChangeText={setClassName} />

      <TouchableOpacity style={styles.submit} onPress={save}>
        <Text style={styles.submitText}>Save Student</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream, padding: spacing.lg },
  label: { fontWeight: '700', color: colors.slate, marginBottom: 6 },
  input: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  submit: { backgroundColor: colors.mint, borderRadius: 12, alignItems: 'center', padding: spacing.sm },
  submitText: { color: colors.white, fontWeight: '800' },
});
