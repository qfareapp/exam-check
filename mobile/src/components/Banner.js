import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing } from '../theme/tokens';

export default function Banner({ text, tone = 'neutral' }) {
  if (!text) return null;
  const bg = tone === 'error' ? '#fee4e2' : '#e8f5f3';
  const fg = tone === 'error' ? colors.danger : '#14532d';

  return (
    <View style={[styles.container, { backgroundColor: bg }]}> 
      <Text style={[styles.text, { color: fg }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  text: {
    fontSize: 14,
    fontWeight: '500',
  },
});
