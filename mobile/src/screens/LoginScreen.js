import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useAuth } from '../context/AuthContext';
import Banner from '../components/Banner';
import { colors, spacing } from '../theme/tokens';

export default function LoginScreen({ navigation }) {
  const { login, register } = useAuth();
  const [name, setName] = useState('Teacher');
  const [email, setEmail] = useState('teacher@example.com');
  const [password, setPassword] = useState('Password@123');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const onRegister = async () => {
    try {
      setError('');
      await register(name, email, password);
      setMessage('Registered successfully. Please login.');
    } catch (e) {
      setError(e.response?.data?.message || 'Registration failed');
    }
  };

  const onLogin = async () => {
    try {
      setError('');
      await login(email, password);
      navigation.replace('Dashboard');
    } catch (e) {
      setError(e.response?.data?.message || 'Login failed');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>CopyCheck</Text>
      <Text style={styles.subtitle}>AI-Powered Handwritten Evaluation</Text>
      <Banner text={message} />
      <Banner text={error} tone="error" />

      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Name" />
      <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" />
      <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry />

      <TouchableOpacity style={styles.primary} onPress={onLogin}>
        <Text style={styles.primaryText}>Login</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.secondary} onPress={onRegister}>
        <Text style={styles.secondaryText}>Register</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    justifyContent: 'center',
    backgroundColor: colors.cream,
  },
  title: { fontSize: 32, fontWeight: '800', color: colors.slate, marginBottom: spacing.xs },
  subtitle: { fontSize: 15, color: colors.muted, marginBottom: spacing.lg },
  input: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  primary: {
    backgroundColor: colors.mint,
    borderRadius: 12,
    padding: spacing.sm,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  primaryText: { color: colors.white, fontWeight: '700' },
  secondary: {
    borderWidth: 1,
    borderColor: colors.oak,
    borderRadius: 12,
    padding: spacing.sm,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  secondaryText: { color: colors.oak, fontWeight: '700' },
});
