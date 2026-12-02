import { useState, type ReactNode, type Ref } from 'react';
import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme, type AccessibilityState, type ScrollViewProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme, type Palette } from './theme';

export function usePalette() {
  const dark = useColorScheme() === 'dark';
  const c: Palette = dark ? theme.dark : theme.light;
  return { dark, c, s: dark ? darkSheet : lightSheet };
}

export function useInputProps(multiline = false) {
  const { c, s } = usePalette();
  return { style: [s.input, multiline && s.multiline], placeholderTextColor: c.border, selectionColor: c.accent };
}

export function Screen({ children, header, scrollRef, scrollProps, contentStyle, keyboardBehavior, centered = false }: {
  children: ReactNode;
  header?: ReactNode;
  scrollRef?: Ref<ScrollView>;
  scrollProps?: ScrollViewProps;
  contentStyle?: StyleProp<ViewStyle>;
  keyboardBehavior?: 'height' | 'padding';
  centered?: boolean;
}) {
  const { dark, s } = usePalette();
  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={base.flex} behavior={Platform.OS === 'ios' ? 'padding' : keyboardBehavior}>
        {header}
        <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" {...scrollProps} contentContainerStyle={[base.content, centered && base.centered, contentStyle]}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
      <StatusBar style={dark ? 'light' : 'dark'} />
    </SafeAreaView>
  );
}

export function TopBar({ backLabel, onBack, title, right }: { backLabel?: string; onBack?(): void; title?: string; right?: ReactNode }) {
  const { s } = usePalette();
  return (
    <View style={s.topBar}>
      <View style={base.topBarSide}>
        {onBack ? <Button variant="ghost" compact title="‹  Back" label={backLabel ?? 'Back'} onPress={onBack} /> : null}
        {title ? <Text numberOfLines={1} style={s.topBarTitle}>{title}</Text> : null}
      </View>
      {right ? <View style={base.topBarRight}>{right}</View> : null}
    </View>
  );
}

export function PageHeader({ title, description, eyebrow }: { title: string; description?: string; eyebrow?: string }) {
  const { s } = usePalette();
  return (
    <View style={base.pageHeader}>
      {eyebrow ? <Text style={s.eyebrow}>{eyebrow}</Text> : null}
      <Text accessibilityRole="header" style={s.pageTitle}>{title}</Text>
      {description ? <Text style={s.muted}>{description}</Text> : null}
    </View>
  );
}

export function Card({ title, description, children, style, right }: { title?: string; description?: string; children?: ReactNode; style?: StyleProp<ViewStyle>; right?: ReactNode }) {
  const { s } = usePalette();
  return (
    <View collapsable={false} style={[s.card, style]}>
      {title || right ? <View style={base.cardHeader}>
        <View style={base.flexShrink}>
          {title ? <Text accessibilityRole="header" style={s.cardTitle}>{title}</Text> : null}
        </View>
        {right}
      </View> : null}
      {description ? <Text style={s.muted}>{description}</Text> : null}
      {children}
    </View>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  const { s } = usePalette();
  return <Text style={s.sectionLabel}>{children}</Text>;
}

export function FieldLabel({ children, onLayout }: { children: ReactNode; onLayout?: Text['props']['onLayout'] }) {
  const { s } = usePalette();
  return <Text onLayout={onLayout} style={s.label}>{children}</Text>;
}

export function Notice({ children, tone = 'info', alert = false }: { children: ReactNode; tone?: 'info' | 'error' | 'warning' | 'success'; alert?: boolean }) {
  const { c, s } = usePalette();
  const background = tone === 'error' ? c.errorSoft : tone === 'warning' ? c.warningSoft : tone === 'success' ? c.accentSoft : c.surfaceMuted;
  const accent = tone === 'error' ? c.error : tone === 'warning' ? c.warning : tone === 'success' ? c.accent : c.outline;
  return (
    <View style={[base.notice, { backgroundColor: background, borderLeftColor: accent }]}>
      <Text accessibilityRole={alert ? 'alert' : undefined} style={s.body}>{children}</Text>
    </View>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSubtle';

export function Button({ title, label, onPress, disabled, state, variant = 'secondary', compact = false, testId, style }: {
  title: string;
  label?: string;
  onPress?(): void;
  disabled?: boolean;
  state?: AccessibilityState;
  variant?: Variant;
  compact?: boolean;
  testId?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { s } = usePalette();
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const off = disabled === true;
  const filled = variant === 'primary' || variant === 'danger';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={state ?? { disabled: off }}
      {...(disabled === undefined ? {} : { disabled })}
      focusable={!off}
      testID={testId}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      onPress={onPress}
      style={[base.button, compact && base.compact, s[variant], pressed && !off && s[`${variant}Pressed`], off && base.disabledButton, !off && focused && (filled ? base.focusedFilled : s.focused), style]}>
      <Text style={[base.buttonText, s[`${variant}Text`], off && base.disabledText]}>{title}</Text>
    </Pressable>
  );
}

export function NavRow({ title, description, onPress, disabled, state }: { title: string; description?: string; onPress(): void; disabled?: boolean; state?: AccessibilityState }) {
  const { s } = usePalette();
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const off = disabled === true;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={state ?? { disabled: off }}
      {...(disabled === undefined ? {} : { disabled })}
      focusable={!off}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      onPress={onPress}
      style={[s.navRow, pressed && !off && s.navRowPressed, off && base.disabledButton, !off && focused && s.focused]}>
      <View style={base.flexShrink}>
        <Text style={[s.navTitle, off && base.disabledText]}>{title}</Text>
        {description ? <Text style={[s.small, off && base.disabledText]}>{description}</Text> : null}
      </View>
      <Text style={[s.chevron, off && base.disabledText]}>›</Text>
    </Pressable>
  );
}

export function Chip({ title, label, selected, onPress, role = 'button' }: { title: string; label?: string; selected: boolean; onPress(): void; role?: 'button' | 'switch' }) {
  const { s } = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label ?? title}
      accessibilityState={role === 'switch' ? { checked: selected } : { selected }}
      focusable
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={[s.chip, selected && s.chipSelected, focused && s.focused]}>
      <Text style={[s.chipText, selected && s.chipTextSelected]}>{selected ? `✓  ${title}` : title}</Text>
    </Pressable>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: readonly { key: T; title: string }[]; value: T; onChange(key: T): void }) {
  const { s } = usePalette();
  return (
    <View accessibilityRole="tablist" style={s.tabs}>
      {tabs.map((tab) => {
        const selected = tab.key === value;
        return (
          <Pressable key={tab.key} accessibilityRole="tab" accessibilityLabel={tab.title} accessibilityState={{ selected }} focusable onPress={() => onChange(tab.key)} style={[base.tab, selected && s.tabSelected]}>
            <Text style={[s.tabText, selected && s.tabTextSelected]}>{tab.title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'warning' | 'error' }) {
  const { c } = usePalette();
  const colors = tone === 'accent' ? [c.accentSoft, c.accentText] : tone === 'warning' ? [c.warningSoft, c.warning] : tone === 'error' ? [c.errorSoft, c.error] : [c.surfaceMuted, c.muted];
  return <View style={[base.badge, { backgroundColor: colors[0] }]}><Text style={[base.badgeText, { color: colors[1] }]}>{children}</Text></View>;
}

const avatarHues = ['#0F766E', '#1D4ED8', '#7C3AED', '#B45309', '#BE185D', '#0E7490', '#4D7C0F', '#9333EA'];

export function Avatar({ name, note = false }: { name: string; note?: boolean }) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  const hue = avatarHues[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % avatarHues.length];
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[base.avatar, { backgroundColor: note ? '#475569' : hue }]}>
      <Text style={base.avatarText}>{note ? '≡' : initial}</Text>
    </View>
  );
}

export function BrandMark({ size = 64 }: { size?: number }) {
  const unit = size / 64;
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: size, height: size, borderRadius: 18 * unit, backgroundColor: '#0F1720', borderWidth: 1, borderColor: '#2A3B4E', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 20 * unit, height: 15 * unit, borderWidth: 4 * unit, borderBottomWidth: 0, borderColor: '#2DD4BF', borderTopLeftRadius: 10 * unit, borderTopRightRadius: 10 * unit, marginBottom: -1 }} />
      <View style={{ width: 30 * unit, height: 21 * unit, borderRadius: 6 * unit, backgroundColor: '#14B8A6', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 5 * unit, height: 9 * unit, borderRadius: 2.5 * unit, backgroundColor: '#0F1720' }} />
      </View>
    </View>
  );
}

export function StrengthMeter({ score, label }: { score: number; label: string }) {
  const { c, s } = usePalette();
  const color = score <= 1 ? c.error : score === 2 ? c.warning : c.accent;
  return (
    <View style={base.meterWrap}>
      <View style={base.meter} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {[0, 1, 2, 3].map((index) => <View key={index} style={[base.meterBar, { backgroundColor: index < Math.max(1, score) ? color : c.hairline }]} />)}
      </View>
      <Text style={s.bodyStrong}>Strength: {label}</Text>
    </View>
  );
}

export function Stat({ value, label, tone = 'neutral' }: { value: number | string; label: string; tone?: 'neutral' | 'warning' | 'error' | 'accent' }) {
  const { c, s } = usePalette();
  const color = tone === 'error' ? c.error : tone === 'warning' ? c.warning : tone === 'accent' ? c.accent : c.text;
  return (
    <View style={s.stat}>
      <Text style={[base.statValue, { color }]}>{value}</Text>
      <Text style={s.small}>{label}</Text>
    </View>
  );
}

const base = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1, flexGrow: 1 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 16, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48 },
  centered: { flexGrow: 1, justifyContent: 'center', maxWidth: 480, paddingVertical: 32 },
  topBarSide: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  topBarRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pageHeader: { gap: 6, paddingTop: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  notice: { borderRadius: 12, borderLeftWidth: 4, paddingHorizontal: 14, paddingVertical: 12 },
  button: { minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12, borderWidth: 2, borderColor: 'transparent' },
  compact: { paddingHorizontal: 12 },
  buttonText: { fontSize: 15, fontWeight: '600', textAlign: 'center', letterSpacing: 0.2 },
  disabledButton: { backgroundColor: theme.disabled, borderColor: 'transparent' },
  disabledText: { color: theme.onPrimary },
  focusedFilled: { borderColor: theme.onPrimary },
  tab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingHorizontal: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '600' },
  avatar: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 19, fontWeight: '700' },
  meterWrap: { gap: 8 },
  meter: { flexDirection: 'row', gap: 6 },
  meterBar: { flex: 1, height: 6, borderRadius: 3 },
  statValue: { fontSize: 28, fontWeight: '700' },
});

function makeSheet(c: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    topBar: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: c.background },
    topBarTitle: { color: c.text, fontSize: 17, fontWeight: '700', paddingHorizontal: 8 },
    eyebrow: { color: c.accentText, fontSize: 12, fontWeight: '700', letterSpacing: 1.6 },
    pageTitle: { color: c.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.3 },
    card: { backgroundColor: c.surface, borderColor: c.hairline, borderWidth: 1, borderRadius: 16, padding: 18, gap: 14 },
    cardTitle: { color: c.text, fontSize: 18, fontWeight: '700' },
    sectionLabel: { color: c.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase', marginTop: 8 },
    label: { color: c.text, fontSize: 14, fontWeight: '600' },
    body: { color: c.text, fontSize: 16, lineHeight: 23 },
    bodyStrong: { color: c.text, fontSize: 15, fontWeight: '600' },
    muted: { color: c.muted, fontSize: 15, lineHeight: 22 },
    small: { color: c.muted, fontSize: 13, lineHeight: 19 },
    input: { color: c.text, backgroundColor: c.input, borderColor: c.outline, borderRadius: 12, borderWidth: 1, fontSize: 16, minHeight: 52, paddingHorizontal: 14, paddingVertical: 12 },
    multiline: { minHeight: 96, textAlignVertical: 'top' },
    focused: { borderColor: c.text, borderWidth: 2 },
    primary: { backgroundColor: theme.primary },
    primaryPressed: { backgroundColor: theme.pressed },
    primaryText: { color: theme.onPrimary },
    secondary: { backgroundColor: c.surface, borderColor: c.outline, borderWidth: 1 },
    secondaryPressed: { backgroundColor: c.pressedSurface },
    secondaryText: { color: c.accentText },
    ghost: { backgroundColor: 'transparent' },
    ghostPressed: { backgroundColor: c.pressedSurface },
    ghostText: { color: c.accentText },
    danger: { backgroundColor: theme.danger },
    dangerPressed: { backgroundColor: theme.dangerPressed },
    dangerText: { color: theme.onPrimary },
    dangerSubtle: { backgroundColor: c.surface, borderColor: c.outline, borderWidth: 1 },
    dangerSubtlePressed: { backgroundColor: c.errorSoft },
    dangerSubtleText: { color: c.error },
    navRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, backgroundColor: c.surfaceMuted, borderWidth: 2, borderColor: 'transparent' },
    navRowPressed: { backgroundColor: c.pressedSurface },
    navTitle: { color: c.text, fontSize: 16, fontWeight: '600' },
    chevron: { color: c.muted, fontSize: 24, lineHeight: 26 },
    chip: { minHeight: 48, justifyContent: 'center', borderRadius: 999, paddingHorizontal: 14, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface },
    chipSelected: { backgroundColor: c.accentSoft, borderColor: c.accent },
    chipText: { color: c.text, fontSize: 14, fontWeight: '600' },
    chipTextSelected: { color: c.accentText },
    tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: c.surfaceMuted, borderWidth: 1, borderColor: c.hairline },
    tabSelected: { backgroundColor: c.tabActive, borderWidth: 1, borderColor: c.hairline },
    tabText: { color: c.muted, fontSize: 15, fontWeight: '600' },
    tabTextSelected: { color: c.text },
    stat: { flex: 1, minWidth: 120, backgroundColor: c.surfaceMuted, borderRadius: 12, padding: 14, gap: 2 },
  });
}

const lightSheet = makeSheet(theme.light);
const darkSheet = makeSheet(theme.dark);
