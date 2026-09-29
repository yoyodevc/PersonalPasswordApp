import { Pressable, StyleSheet, Text, type ButtonProps } from 'react-native';
import { theme } from './theme';

type Props = Pick<ButtonProps, 'title' | 'onPress' | 'disabled'>;

export default function ActionButton({ title, onPress, disabled = false }: Props) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.disabled]}>
    <Text style={styles.text}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { minHeight: 48, minWidth: 48, padding: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.primary, borderRadius: 10 },
  pressed: { backgroundColor: theme.pressed },
  disabled: { backgroundColor: theme.disabled },
  text: { color: theme.onPrimary, fontSize: 16, fontWeight: '600', textAlign: 'center' },
});
