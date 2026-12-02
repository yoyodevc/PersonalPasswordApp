import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Badge, Card, Group, Icon, IconButton, Monogram, Skeleton, StateView, themed, usePalette } from '../ui/kit';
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
  if (snapshot.status !== 'unlocked' || !strength || !reuse) return <StateView icon="lock-outline" title="Unlock your vault to view password checks." />;
  if (busy) return <Card><Text style={kit.secondary}>Updating password checks…</Text><Skeleton /><Skeleton width="70%" /></Card>;
  const weak = new Set(strength.filter((result) => result.score <= 2).map((result) => result.id));
  const reused = new Set(reuse.groups.flat());
  const affected = snapshot.payload.entries.filter((entry) => weak.has(entry.id) || reused.has(entry.id));
  if (strength.length === 0) return <StateView icon="shield-outline" title="No credential passwords to analyze." message="Add a login with a password to see checks here." />;
  const healthy = affected.length === 0;
  return <>
    <Card>
      <View style={st.summary}>
        <View style={[st.badge, { backgroundColor: healthy ? c.fill : c.warningSoft }]}>
          <Icon name={healthy ? 'shield-check-outline' : 'shield-alert-outline'} color={healthy ? c.success : c.warning} />
        </View>
        <View style={st.grow}>
          <Text accessibilityRole="header" style={kit.title}>{healthy ? 'No issues found' : `${affected.length} ${affected.length === 1 ? 'item needs' : 'items need'} attention`}</Text>
          <Text style={kit.footnote}>Checked on this device for weak and reused passwords. Results are estimates, not a guarantee.</Text>
        </View>
      </View>
    </Card>
    <Group header="Password checks">
      <View style={st.metric}>
        <Icon name={weak.size ? 'alert-outline' : 'check'} small color={weak.size ? c.warning : c.success} />
        <Text style={[kit.body, st.grow]}>Weak estimates: {weak.size}</Text>
      </View>
      <View style={st.metric}>
        <Icon name={reuse.affectedCount ? 'content-duplicate' : 'check'} small color={reuse.affectedCount ? c.warning : c.success} />
        <Text style={[kit.body, st.grow]}>Reused passwords: {reuse.affectedCount} logins in {`${reuse.groups.length} ${reuse.groups.length === 1 ? 'group' : 'groups'}`}</Text>
      </View>
    </Group>
    {affected.length ? <Group header="Needs attention">
      {affected.map((entry) => <View key={entry.id} style={st.item}>
        <Monogram name={entry.title} />
        <View style={st.grow}>
          <Text numberOfLines={1} style={kit.bodyStrong}>{entry.title}</Text>
          <View style={st.badges}>
            {weak.has(entry.id) ? <Badge tone="warning">Weak</Badge> : null}
            {reused.has(entry.id) ? <Badge tone="warning">Reused</Badge> : null}
          </View>
        </View>
        <IconButton icon="pencil-outline" label={`Edit ${entry.title}`} onPress={() => onEdit(entry.id)} />
      </View>)}
    </Group> : null}
    <BreachChecks snapshot={snapshot} onEdit={onEdit} />
  </>;
}

const useStyles = themed(() => ({
  grow: { flexGrow: 1, flexShrink: 1 },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  badge: { width: size.tile, height: size.tile, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  metric: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touch + space.xs, paddingHorizontal: space.md, paddingVertical: space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.md, paddingRight: space.xs, paddingVertical: space.sm },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingTop: space.xs },
}));
