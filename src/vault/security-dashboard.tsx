import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Avatar, Badge, Card, Divider, Icon, IconButton, Skeleton, StateView, themed, usePalette } from '../ui/kit';
import { radius, size, space } from '../ui/theme';
import { analyzePasswordReuse } from './password-analysis';
import { analyzePasswordStrength } from './password-strength';
import { BreachChecks } from './breach-checks';
import type { SessionSnapshot } from './session';

export function SecurityDashboard({ snapshot, busy, onEdit }: { snapshot: SessionSnapshot; busy: boolean; onEdit(id: string): void }) {
  const { c, s: kit } = usePalette();
  const st = useStyles();
  const strength = useMemo(() => analyzePasswordStrength(snapshot), [snapshot]);
  const reuse = useMemo(() => analyzePasswordReuse(snapshot), [snapshot]);
  if (snapshot.status !== 'unlocked' || !strength || !reuse) return <Card><StateView icon="lock-outline" title="Unlock your vault to view password checks." /></Card>;
  if (busy) return <Card><Text style={kit.body}>Updating password checks…</Text><Skeleton /><Skeleton width="70%" /></Card>;
  const weak = new Set(strength.filter((result) => result.score <= 2).map((result) => result.id));
  const reused = new Set(reuse.groups.flat());
  const affected = snapshot.payload.entries.filter((entry) => weak.has(entry.id) || reused.has(entry.id));
  if (strength.length === 0) return <Card><StateView icon="shield-outline" title="No credential passwords to analyze." message="Add a login with a password to see checks here." /></Card>;
  const healthy = affected.length === 0;
  return <>
    <View style={[st.hero, { backgroundColor: healthy ? c.successContainer : c.warningContainer }]}>
      <Icon name={healthy ? 'shield-check' : 'shield-alert'} color={healthy ? c.success : c.warning} />
      <View style={st.grow}>
        <Text accessibilityRole="header" style={kit.title}>{healthy ? 'No issues found' : `${affected.length} ${affected.length === 1 ? 'item needs' : 'items need'} attention`}</Text>
        <Text style={[kit.bodySmall, kit.onSurface]}>Estimates below Good need attention. These local estimates do not include breach data or guarantee safety.</Text>
      </View>
    </View>
    <Card title="Password checks">
      <View style={st.metric}>
        <Icon name={weak.size ? 'alert-outline' : 'check-circle-outline'} small color={weak.size ? c.warning : c.success} />
        <Text style={[kit.body, st.grow]}>Weak estimates: {weak.size}</Text>
      </View>
      <Divider />
      <View style={st.metric}>
        <Icon name={reuse.affectedCount ? 'content-duplicate' : 'check-circle-outline'} small color={reuse.affectedCount ? c.warning : c.success} />
        <Text style={[kit.body, st.grow]}>Reused passwords: {reuse.affectedCount} logins in {reuse.groups.length} groups</Text>
      </View>
    </Card>
    {affected.length ? <Card title="Needs attention">
      {affected.map((entry, index) => <View key={entry.id} style={st.gap}>
        {index > 0 ? <Divider /> : null}
        <View style={st.item}>
          <Avatar name={entry.title} />
          <View style={st.grow}>
            <Text numberOfLines={1} style={kit.title}>{entry.title}</Text>
            <View style={st.badges}>
              {weak.has(entry.id) ? <Badge tone="warning" icon="alert-outline">Weak estimate</Badge> : null}
              {reused.has(entry.id) ? <Badge tone="warning" icon="content-duplicate">Password reused</Badge> : null}
            </View>
          </View>
          <IconButton icon="pencil-outline" label={`Edit ${entry.title}`} onPress={() => onEdit(entry.id)} />
        </View>
      </View>)}
    </Card> : null}
    <BreachChecks snapshot={snapshot} onEdit={onEdit} />
  </>;
}

const useStyles = themed(() => ({
  grow: { flexGrow: 1, flexShrink: 1 },
  gap: { gap: space.md },
  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, borderRadius: radius.lg, padding: space.md },
  metric: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touch },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingTop: space.xs },
}));
