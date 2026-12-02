import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button, Card, usePalette } from '../ui/kit';
import { checkPwnedPassword, type BreachStatus } from './pwned-passwords';
import type { SessionSnapshot } from './session';

const disclosure = 'Have I Been Pwned and its network provider receive the first five characters of a password hash and your IP address. Your password and full hash stay on this device.';
const statusText: Record<BreachStatus, string> = { checking: 'Checking…', compromised: 'Found in known breaches. Change this password.', 'no-match': 'No match in this dataset. This does not guarantee safety.', unknown: 'Unknown: the check could not be completed. Try again.' };

export function BreachChecks({ snapshot, onEdit }: { snapshot: SessionSnapshot; onEdit(id: string): void }) {
  const { c, s: kit } = usePalette();
  const currentSnapshot = useRef(snapshot);
  const generation = useRef(0);
  if (currentSnapshot.current !== snapshot) {
    currentSnapshot.current = snapshot;
    generation.current += 1;
  }
  const currentGeneration = generation.current;
  const alive = useRef(true);
  const controllers = useRef(new Set<AbortController>());
  const [state, setState] = useState<{ generation: number; results: Record<string, BreachStatus> }>({ generation: currentGeneration, results: {} });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      controllers.current.forEach((controller) => controller.abort());
      controllers.current.clear();
    };
  }, [snapshot]);
  if (snapshot.status !== 'unlocked') return null;
  const results = state.generation === currentGeneration ? state.results : {};
  const check = async (id: string) => {
    if (!alive.current || generation.current !== currentGeneration || currentSnapshot.current.status !== 'unlocked') return;
    const entry = currentSnapshot.current.payload.entries.find((candidate) => candidate.id === id);
    if (!entry || entry.kind === 'note' || entry.password === '') return;
    const controller = new AbortController();
    controllers.current.add(controller);
    setState((current) => ({ generation: currentGeneration, results: { ...(current.generation === currentGeneration ? current.results : {}), [id]: 'checking' } }));
    const result = await checkPwnedPassword(entry.password, controller.signal);
    controllers.current.delete(controller);
    if (!alive.current || generation.current !== currentGeneration || controller.signal.aborted) return;
    setState((current) => ({ generation: currentGeneration, results: { ...current.results, [id]: result } }));
  };
  const entries = snapshot.payload.entries.filter((entry) => entry.kind !== 'note' && entry.password !== '');
  if (entries.length === 0) return null;
  return <Card title="Known breach checks (optional)" description={`${disclosure} Nothing is sent until you confirm a check.`}>
    {entries.map(({ id, title }) => <View key={id} style={[styles.item, { borderColor: c.hairline }]}>
      <View style={styles.grow}>
        <Text style={kit.bodyStrong}>{title}</Text>
        <Text style={[kit.small, results[id] === 'compromised' && { color: c.error }]}>{results[id] ? statusText[results[id]] : 'Not checked'}</Text>
      </View>
      <View style={styles.actions}>
        <Button compact disabled={results[id] === 'checking'} title={results[id] === 'checking' ? 'Checking…' : 'Check'} label={`Check breaches for ${title}`} onPress={() => Alert.alert('Check known breaches?', disclosure, [{ text: 'Cancel', style: 'cancel' }, { text: 'Check', onPress: () => { void check(id); } }])} />
        {results[id] === 'compromised' ? <Button compact variant="danger" title="Change password" label={`Change breached password for ${title}`} onPress={() => onEdit(id)} /> : null}
      </View>
    </View>)}
  </Card>;
}

const styles = StyleSheet.create({
  item: { gap: 10, borderTopWidth: 1, paddingTop: 12 },
  grow: { flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
