import { useState } from 'react';
import { Pressable, StyleSheet, Text, type ButtonProps } from 'react-native';
import { theme } from './theme';

type Props = Pick<ButtonProps, 'title' | 'onPress' | 'disabled'>;

export default function ActionButton({ title, onPress, disabled = false }: Props) {
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} focusable={!disabled} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.disabled, focused && styles.focused]}>
    <Text style={styles.text}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { minHeight: 48, minWidth: 48, padding: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.primary, borderRadius: 10, borderWidth: 2, borderColor: 'transparent' },
  pressed: { backgroundColor: theme.pressed },
  disabled: { backgroundColor: theme.disabled },
  focused: { borderColor: theme.onPrimary },
  text: { color: theme.onPrimary, fontSize: 16, fontWeight: '600', textAlign: 'center' },
});
