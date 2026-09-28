import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { checkPwnedPassword, type BreachStatus } from './pwned-passwords';
import type { SessionSnapshot } from './session';

const disclosure = 'Have I Been Pwned and its network provider receive the first five characters of a password hash and your IP address. Your password and full hash stay on this device.';
const statusText: Record<BreachStatus, string> = { checking: 'Checking…', compromised: 'Found in known breaches. Change this password.', 'no-match': 'No match in this dataset. This does not guarantee safety.', unknown: 'Unknown: the check could not be completed. Try again.' };

export function BreachChecks({ snapshot, onEdit }: { snapshot: SessionSnapshot; onEdit(id: string): void }) {
  const dark = useColorScheme() === 'dark';
  const textStyle = [styles.text, dark && styles.darkText];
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
  return <View style={styles.section}>
    <Text accessibilityRole="header" style={textStyle}>Known breach checks (optional)</Text>
    <Text style={textStyle}>{disclosure} Nothing is sent until you confirm a check.</Text>
    {entries.map(({ id, title }) => <View key={id} style={styles.section}>
      <Text style={textStyle}>{title}: {results[id] ? statusText[results[id]] : 'Not checked'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Check breaches for ${title}`} disabled={results[id] === 'checking'} style={styles.button} onPress={() => Alert.alert('Check known breaches?', disclosure, [{ text: 'Cancel', style: 'cancel' }, { text: 'Check', onPress: () => { void check(id); } }])}>
        <Text style={styles.buttonText}>{results[id] === 'checking' ? 'Checking…' : `Check ${title}`}</Text>
      </Pressable>
      {results[id] === 'compromised' ? <Pressable accessibilityRole="button" accessibilityLabel={`Change breached password for ${title}`} onPress={() => onEdit(id)} style={styles.button}><Text style={styles.buttonText}>Change password</Text></Pressable> : null}
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 8, marginTop: 12 },
  text: { color: '#203747', fontSize: 16 },
  darkText: { color: '#E6EEF4' },
  button: { minHeight: 48, justifyContent: 'center', padding: 12, backgroundColor: '#0F766E', borderRadius: 10 },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
