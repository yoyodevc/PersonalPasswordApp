import { Pressable, StyleSheet, Text, type ButtonProps } from 'react-native';

type Props = Pick<ButtonProps, 'title' | 'onPress' | 'disabled'>;

export default function ActionButton({ title, onPress, disabled = false }: Props) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.disabled]}>
    <Text style={styles.text}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { minHeight: 48, minWidth: 48, padding: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F766E', borderRadius: 10 },
  pressed: { backgroundColor: '#115E59' },
  disabled: { backgroundColor: '#526777' },
  text: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', textAlign: 'center' },
});
