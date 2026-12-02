import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Avatar, Badge, Button, Card, usePalette } from '../ui/kit';
import { analyzePasswordReuse } from './password-analysis';
import { analyzePasswordStrength } from './password-strength';
import { BreachChecks } from './breach-checks';
import type { SessionSnapshot } from './session';

export function SecurityDashboard({ snapshot, busy, onEdit }: { snapshot: SessionSnapshot; busy: boolean; onEdit(id: string): void }) {
  const { c, s: kit } = usePalette();
  const strength = useMemo(() => analyzePasswordStrength(snapshot), [snapshot]);
  const reuse = useMemo(() => analyzePasswordReuse(snapshot), [snapshot]);
  if (snapshot.status !== 'unlocked' || !strength || !reuse) return <Card><Text style={kit.body}>Unlock your vault to view password checks.</Text></Card>;
  if (busy) return <Card><Text style={kit.body}>Updating password checks…</Text></Card>;
  const weak = new Set(strength.filter((result) => result.score <= 2).map((result) => result.id));
  const reused = new Set(reuse.groups.flat());
  const affected = snapshot.payload.entries.filter((entry) => weak.has(entry.id) || reused.has(entry.id));
  return <>
    <Card title="Password checks" right={strength.length ? <Badge tone={affected.length ? 'warning' : 'accent'}>{affected.length ? `${affected.length} to review` : 'All clear'}</Badge> : null}>
      {strength.length === 0 ? <Text style={kit.body}>No credential passwords to analyze.</Text> : <>
        <View style={styles.summary}>
          <View style={[styles.summaryRow, { backgroundColor: c.surfaceMuted }]}>
            <View style={[styles.dot, { backgroundColor: weak.size ? c.warning : c.accent }]} />
            <Text style={kit.bodyStrong}>Weak estimates: {weak.size}</Text>
          </View>
          <View style={[styles.summaryRow, { backgroundColor: c.surfaceMuted }]}>
            <View style={[styles.dot, { backgroundColor: reuse.affectedCount ? c.warning : c.accent }]} />
            <Text style={kit.bodyStrong}>Reused passwords: {reuse.affectedCount} logins in {reuse.groups.length} groups</Text>
          </View>
        </View>
        <Text style={kit.small}>Estimates below Good need attention. These local estimates do not include breach data or guarantee safety.</Text>
        {affected.map((entry) => <View key={entry.id} style={[styles.item, { borderColor: c.hairline }]}>
          <Avatar name={entry.title} />
          <View style={styles.grow}>
            <Text style={kit.bodyStrong}>{entry.title}</Text>
            <Text style={kit.small}>{[weak.has(entry.id) ? 'Weak estimate' : '', reused.has(entry.id) ? 'Password reused' : ''].filter(Boolean).join(' · ')}</Text>
          </View>
          <Button compact title="Edit" label={`Edit ${entry.title}`} onPress={() => onEdit(entry.id)} />
        </View>)}
      </>}
    </Card>
    {strength.length ? <BreachChecks snapshot={snapshot} onEdit={onEdit} /> : null}
  </>;
}

const styles = StyleSheet.create({
  summary: { gap: 8 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, paddingTop: 12 },
  grow: { flexGrow: 1, flexShrink: 1 },
});
