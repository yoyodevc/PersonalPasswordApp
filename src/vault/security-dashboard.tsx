import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { analyzePasswordReuse } from './password-analysis';
import { analyzePasswordStrength } from './password-strength';
import { BreachChecks } from './breach-checks';
import type { SessionSnapshot } from './session';

export function SecurityDashboard({ snapshot, busy, onEdit }: { snapshot: SessionSnapshot; busy: boolean; onEdit(id: string): void }) {
  const dark = useColorScheme() === 'dark';
  const textStyle = [styles.text, dark && styles.darkText];
  const strength = useMemo(() => analyzePasswordStrength(snapshot), [snapshot]);
  const reuse = useMemo(() => analyzePasswordReuse(snapshot), [snapshot]);
  if (snapshot.status !== 'unlocked' || !strength || !reuse) return <Text style={textStyle}>Unlock your vault to view password checks.</Text>;
  if (busy) return <Text style={textStyle}>Updating password checks…</Text>;
  const weak = new Set(strength.filter((result) => result.score <= 2).map((result) => result.id));
  const reused = new Set(reuse.groups.flat());
  const affected = snapshot.payload.entries.filter((entry) => weak.has(entry.id) || reused.has(entry.id));
  return <View style={[styles.panel, dark && styles.darkPanel]}>
    <Text accessibilityRole="header" style={[textStyle, styles.heading]}>Password checks</Text>
    {strength.length === 0 ? <Text style={textStyle}>No credential passwords to analyze.</Text> : <>
      <Text style={textStyle}>Weak estimates: {weak.size}</Text>
      <Text style={textStyle}>Reused passwords: {reuse.affectedCount} logins in {reuse.groups.length} groups</Text>
      <Text style={textStyle}>Estimates below Good need attention. These local estimates do not include breach data or guarantee safety.</Text>
      {affected.map((entry) => <View key={entry.id}>
        <Text style={textStyle}>{entry.title}</Text>
        <Text style={textStyle}>{[weak.has(entry.id) ? 'Weak estimate' : '', reused.has(entry.id) ? 'Password reused' : ''].filter(Boolean).join(' · ')}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${entry.title}`} onPress={() => onEdit(entry.id)} style={styles.button}>
          <Text style={styles.buttonText}>Edit {entry.title}</Text>
        </Pressable>
      </View>)}
      <BreachChecks snapshot={snapshot} onEdit={onEdit} />
    </>}
  </View>;
}

const styles = StyleSheet.create({
  panel: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 12, marginBottom: 16 },
  darkPanel: { backgroundColor: '#162B3A' },
  text: { color: '#203747', fontSize: 16 },
  darkText: { color: '#E6EEF4' },
  heading: { fontWeight: '700', fontSize: 20 },
  button: { minHeight: 48, justifyContent: 'center', padding: 12, backgroundColor: '#0F766E', borderRadius: 10, marginTop: 8 },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
