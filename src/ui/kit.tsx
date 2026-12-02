import { useEffect, useRef, useState, type ComponentProps, type ReactNode, type Ref } from 'react';
import { StatusBar } from 'expo-status-bar';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Animated, KeyboardAvoidingView, LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme, type AccessibilityState, type ScrollViewProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { elevation, motion, radius, size, space, theme, type, type Palette } from './theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function usePalette() {
  const dark = useColorScheme() === 'dark';
  const c: Palette = dark ? theme.dark : theme.light;
  return { dark, c, s: dark ? darkSheet : lightSheet };
}

export function themed<T extends StyleSheet.NamedStyles<T>>(factory: (c: Palette) => T) {
  const sheets = { light: StyleSheet.create(factory(theme.light)), dark: StyleSheet.create(factory(theme.dark)) };
  return () => sheets[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

export function animateNext() {
  LayoutAnimation.configureNext(LayoutAnimation.create(motion.short, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
}

export function useInputProps(multiline = false) {
  const { c, s } = usePalette();
  return { style: [s.input, multiline && s.multiline], placeholderTextColor: c.border, selectionColor: c.primary, cursorColor: c.primary };
}

export function Icon({ name, color, small = false, style }: { name: IconName; color?: string; small?: boolean; style?: StyleProp<TextStyle> }) {
  const { c } = usePalette();
  return <MaterialCommunityIcons accessibilityElementsHidden importantForAccessibility="no-hide-descendants" name={name} size={small ? size.iconSmall : size.icon} color={color ?? c.onSurfaceVariant} style={style} />;
}

export function Screen({ children, header, footer, overlay, scrollRef, scrollProps, contentStyle, keyboardBehavior, centered = false }: {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  overlay?: ReactNode;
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
        <View style={base.flex}>
          <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" {...scrollProps} contentContainerStyle={[base.content, centered && base.centered, contentStyle]}>
            {children}
          </ScrollView>
          {overlay}
        </View>
        {footer}
      </KeyboardAvoidingView>
      <StatusBar style={dark ? 'light' : 'dark'} />
    </SafeAreaView>
  );
}

export function AppBar({ title, onBack, backLabel, actions, leading }: { title?: string; onBack?(): void; backLabel?: string; actions?: ReactNode; leading?: ReactNode }) {
  const { s } = usePalette();
  return (
    <View style={s.appBar}>
      {onBack ? <IconButton icon="arrow-left" label={backLabel ?? 'Back'} onPress={onBack} /> : leading}
      <Text accessibilityRole={title ? 'header' : undefined} numberOfLines={1} style={[s.appBarTitle, !onBack && !leading && base.appBarTitleInset]}>{title ?? ''}</Text>
      {actions ? <View style={base.row}>{actions}</View> : null}
    </View>
  );
}

export function PageHeader({ title, description }: { title: string; description?: string }) {
  const { s } = usePalette();
  return (
    <View style={base.pageHeader}>
      <Text accessibilityRole="header" style={s.headline}>{title}</Text>
      {description ? <Text style={s.supporting}>{description}</Text> : null}
    </View>
  );
}

export function SectionHeader({ children }: { children: string }) {
  const { s } = usePalette();
  return <Text accessibilityRole="header" style={s.sectionHeader}>{children}</Text>;
}

export function Card({ title, description, icon, right, children, style, tone = 'default' }: { title?: string; description?: string; icon?: IconName; right?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'default' | 'muted' }) {
  const { c, s } = usePalette();
  return (
    <View collapsable={false} style={[tone === 'muted' ? s.cardMuted : s.card, style]}>
      {title || right ? <View style={base.cardHeader}>
        {icon ? <Icon name={icon} color={c.primary} /> : null}
        <View style={base.grow}>{title ? <Text accessibilityRole="header" style={s.title}>{title}</Text> : null}</View>
        {right}
      </View> : null}
      {description ? <Text style={s.supporting}>{description}</Text> : null}
      {children}
    </View>
  );
}

export function FieldLabel({ children, onLayout }: { children: ReactNode; onLayout?: Text['props']['onLayout'] }) {
  const { s } = usePalette();
  return <Text onLayout={onLayout} style={s.fieldLabel}>{children}</Text>;
}

export function Divider() {
  const { s } = usePalette();
  return <View style={s.divider} />;
}

type Tone = 'info' | 'success' | 'warning' | 'error';
const toneIcon: Record<Tone, IconName> = { info: 'information-outline', success: 'check-circle-outline', warning: 'alert-outline', error: 'alert-circle-outline' };
function toneColors(c: Palette, tone: Tone) {
  if (tone === 'success') return { bg: c.successContainer, fg: c.success };
  if (tone === 'warning') return { bg: c.warningContainer, fg: c.warning };
  if (tone === 'error') return { bg: c.errorContainer, fg: c.error };
  return { bg: c.surfaceContainer, fg: c.onSurfaceVariant };
}

export function Banner({ text, tone = 'info', alert = false, textColor, action }: { text: ReactNode; tone?: Tone; alert?: boolean; textColor?: string; action?: ReactNode }) {
  const { c, s } = usePalette();
  const colors = toneColors(c, tone);
  return (
    <View style={[base.banner, { backgroundColor: colors.bg }]}>
      <Icon name={toneIcon[tone]} color={colors.fg} />
      <View style={[base.grow, base.gapSm]}>
        <Text accessibilityRole={alert ? 'alert' : undefined} style={[s.bodySmall, s.onSurface, textColor ? { color: textColor } : null]}>{text}</Text>
        {action}
      </View>
    </View>
  );
}

export function StateView({ icon, title, message, tone = 'info', alert = false, action }: { icon: IconName; title: string; message?: string; tone?: Tone; alert?: boolean; action?: ReactNode }) {
  const { c, s } = usePalette();
  const colors = toneColors(c, tone);
  return (
    <View style={s.stateView}>
      <View style={[base.stateIcon, { backgroundColor: colors.bg }]}><Icon name={icon} color={colors.fg} /></View>
      <Text style={[s.title, base.center]}>{title}</Text>
      {message ? <Text accessibilityRole={alert ? 'alert' : undefined} style={[s.bodySmall, s.onSurface, base.center]}>{message}</Text> : null}
      {action}
    </View>
  );
}

export function Skeleton({ width = '100%', height = space.md, round = false }: { width?: ViewStyle['width']; height?: number; round?: boolean }) {
  const { c } = usePalette();
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={{ width, height, borderRadius: round ? radius.full : radius.sm, backgroundColor: c.surfaceContainerHigh, opacity: pulse }} />;
}

type Variant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger' | 'dangerText';

export function Button({ title, label, icon, onPress, disabled, state, variant = 'outlined', compact = false, testId, style }: {
  title: string;
  label?: string;
  icon?: IconName;
  onPress?(): void;
  disabled?: boolean;
  state?: AccessibilityState;
  variant?: Variant;
  compact?: boolean;
  testId?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c, s } = usePalette();
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const off = disabled === true;
  const filled = variant === 'filled' || variant === 'danger';
  const fg = off ? c.onDisabled : variant === 'filled' ? c.onPrimary : variant === 'danger' ? c.onError : variant === 'tonal' ? c.onPrimaryContainer : variant === 'dangerText' ? c.error : c.primary;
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
      style={[base.button, compact && base.buttonCompact, s[variant], pressed && !off && s[`${variant}Pressed`], off && s.disabled, !off && focused && (filled ? { borderColor: fg } : s.focused), style]}>
      {icon ? <Icon name={icon} small color={fg} /> : null}
      <Text style={[s.label, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, selected, tone = 'standard', color }: { icon: IconName; label: string; onPress(): void; selected?: boolean; tone?: 'standard' | 'tonal'; color?: string }) {
  const { c, s } = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      focusable
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={({ pressed }) => [base.iconButton, tone === 'tonal' && { backgroundColor: c.surfaceContainerHigh }, pressed && { backgroundColor: c.statePressed }, focused && s.focused]}>
      <Icon name={icon} color={color ?? c.onSurfaceVariant} />
    </Pressable>
  );
}

export function ListItem({ icon, title, supporting, trailing = 'chevron', onPress, disabled, state, label }: { icon?: IconName; title: string; supporting?: string; trailing?: 'chevron' | ReactNode; onPress?(): void; disabled?: boolean; state?: AccessibilityState; label?: string }) {
  const { c, s } = usePalette();
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const off = disabled === true;
  const content = <>
    {icon ? <View style={[base.listIcon, { backgroundColor: off ? 'transparent' : c.primaryContainer }]}><Icon name={icon} small color={off ? c.onDisabled : c.onPrimaryContainer} /></View> : null}
    <View style={base.grow}>
      <Text style={[s.title, off && { color: c.onDisabled }]}>{title}</Text>
      {supporting ? <Text style={[s.bodySmall, off && { color: c.onDisabled }]}>{supporting}</Text> : null}
    </View>
    {trailing === 'chevron' ? <Icon name="chevron-right" color={off ? c.onDisabled : c.onSurfaceVariant} /> : trailing}
  </>;
  if (!onPress) return <View style={s.listItem}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityHint={supporting}
      accessibilityState={state ?? { disabled: off }}
      {...(disabled === undefined ? {} : { disabled })}
      focusable={!off}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      onPress={onPress}
      style={[s.listItem, pressed && !off && { backgroundColor: c.statePressed }, off && s.disabled, !off && focused && s.focused]}>
      {content}
    </Pressable>
  );
}

export function Chip({ title, label, selected, onPress, icon, role = 'button' }: { title: string; label?: string; selected: boolean; onPress(): void; icon?: IconName; role?: 'button' | 'switch' }) {
  const { c, s } = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label ?? title}
      accessibilityState={role === 'switch' ? { checked: selected } : { selected }}
      focusable
      hitSlop={space.xs}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={({ pressed }) => [s.chip, selected && s.chipSelected, pressed && { backgroundColor: c.statePressed }, focused && s.focused]}>
      {selected ? <Icon name="check" small color={c.onPrimaryContainer} /> : icon ? <Icon name={icon} small /> : null}
      <Text numberOfLines={1} style={[s.label, { color: selected ? c.onPrimaryContainer : c.onSurfaceVariant }]}>{title}</Text>
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({ options, value, onChange }: { options: readonly { key: T; title: string; icon?: IconName }[]; value: T; onChange(key: T): void }) {
  const { c, s } = usePalette();
  return (
    <View accessibilityRole="tablist" style={s.segmented}>
      {options.map((option, index) => {
        const selected = option.key === value;
        return (
          <Pressable key={option.key} accessibilityRole="tab" accessibilityLabel={option.title} accessibilityState={{ selected }} focusable onPress={() => onChange(option.key)} style={[base.segment, index > 0 && { borderLeftWidth: 1, borderColor: c.outline }, selected && { backgroundColor: c.primaryContainer }]}>
            {selected ? <Icon name="check" small color={c.onPrimaryContainer} /> : option.icon ? <Icon name={option.icon} small /> : null}
            <Text numberOfLines={1} style={[s.label, { color: selected ? c.onPrimaryContainer : c.onSurface }]}>{option.title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function NavigationBar<T extends string>({ items, value, onChange }: { items: readonly { key: T; title: string; icon: IconName; activeIcon: IconName }[]; value: T; onChange(key: T): void }) {
  const { c, s } = usePalette();
  return (
    <View accessibilityRole="tablist" style={s.navBar}>
      {items.map((item) => {
        const selected = item.key === value;
        return (
          <Pressable key={item.key} accessibilityRole="tab" accessibilityLabel={item.title} accessibilityState={{ selected }} focusable onPress={() => onChange(item.key)} style={base.navItem}>
            <View style={[base.navIndicator, selected && { backgroundColor: c.primaryContainer }]}>
              <Icon name={selected ? item.activeIcon : item.icon} color={selected ? c.onPrimaryContainer : c.onSurfaceVariant} />
            </View>
            <Text numberOfLines={1} style={[s.caption, { color: selected ? c.onSurface : c.onSurfaceVariant }]}>{item.title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Fab({ title, icon, onPress }: { title: string; icon: IconName; onPress(): void }) {
  const { c, s } = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} focusable onPress={onPress} style={({ pressed }) => [s.fab, pressed && { backgroundColor: c.primaryPressed }]}>
      <Icon name={icon} color={c.onPrimary} />
      <Text style={[s.label, { color: c.onPrimary }]}>{title}</Text>
    </Pressable>
  );
}

export function Badge({ children, tone = 'neutral', icon }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'warning' | 'error' | 'success'; icon?: IconName }) {
  const { c, s } = usePalette();
  const colors = tone === 'accent' ? { bg: c.primaryContainer, fg: c.onPrimaryContainer } : tone === 'neutral' ? { bg: c.surfaceContainerHigh, fg: c.onSurfaceVariant } : toneColors(c, tone);
  return (
    <View style={[base.badge, { backgroundColor: colors.bg }]}>
      {icon ? <MaterialCommunityIcons accessibilityElementsHidden importantForAccessibility="no-hide-descendants" name={icon} size={type.caption.lineHeight} color={colors.fg} /> : null}
      <Text numberOfLines={1} style={[s.caption, { color: colors.fg }]}>{children}</Text>
    </View>
  );
}

export function Avatar({ name, icon }: { name: string; icon?: IconName }) {
  const { c, s } = usePalette();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[base.avatar, { backgroundColor: c.primaryContainer }]}>
      {icon ? <Icon name={icon} small color={c.onPrimaryContainer} /> : <Text style={[s.title, { color: c.onPrimaryContainer }]}>{(name.trim()[0] ?? '?').toUpperCase()}</Text>}
    </View>
  );
}

export function BrandMark({ large = false }: { large?: boolean }) {
  const { c } = usePalette();
  const box = large ? size.touch + space.lg : size.avatar;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[base.brand, { width: box, height: box, borderRadius: large ? radius.lg + space.xs : radius.md, backgroundColor: c.brand, borderColor: c.outlineVariant }]}>
      <MaterialCommunityIcons name="lock" size={large ? size.touch - space.sm : size.icon} color={c.brandAccent} />
    </View>
  );
}

export function StrengthMeter({ score, label }: { score: number; label: string }) {
  const { c, s } = usePalette();
  const color = score <= 1 ? c.error : score === 2 ? c.warning : c.success;
  const icon: IconName = score <= 1 ? 'shield-alert-outline' : score === 2 ? 'shield-half-full' : 'shield-check-outline';
  return (
    <View style={base.gapSm}>
      <View style={base.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[0, 1, 2, 3].map((index) => <View key={index} style={[base.meterBar, { backgroundColor: index < Math.max(1, score) ? color : c.surfaceContainerHigh }]} />)}
      </View>
      <View style={base.row}>
        <Icon name={icon} small color={color} />
        <Text style={[s.label, s.onSurface]}>Strength: {label}</Text>
      </View>
    </View>
  );
}

export function Snackbar({ message, detail, action }: { message: string | null; detail?: string; action?: ReactNode }) {
  const { s } = usePalette();
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, { toValue: message ? 1 : 0, duration: motion.short, useNativeDriver: true }).start();
  }, [message, opacity]);
  if (!message) return null;
  return (
    <Animated.View style={[s.snackbar, { opacity, transform: [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [space.md, 0] }) }] }]}>
      <View style={base.grow}>
        <Text accessibilityLiveRegion="polite" style={s.snackbarText}>{message}</Text>
        {detail ? <Text style={s.snackbarDetail}>{detail}</Text> : null}
      </View>
      {action}
    </Animated.View>
  );
}

const base = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flexGrow: 1, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  gapSm: { gap: space.sm },
  center: { textAlign: 'center' },
  content: { width: '100%', maxWidth: size.contentMax, alignSelf: 'center', gap: space.md, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.xxl + space.xl },
  centered: { flexGrow: 1, justifyContent: 'center', maxWidth: size.formMax, paddingTop: space.xl },
  appBarTitleInset: { paddingLeft: space.sm },
  pageHeader: { gap: space.sm, paddingVertical: space.sm },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  banner: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, borderRadius: radius.md, padding: space.md },
  stateIcon: { width: size.touch, height: size.touch, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: size.touch, minWidth: size.touch, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm, borderRadius: radius.full, paddingHorizontal: space.lg, paddingVertical: space.sm, borderWidth: 2, borderColor: 'transparent' },
  buttonCompact: { paddingHorizontal: space.md },
  iconButton: { width: size.touch, height: size.touch, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  listIcon: { width: size.avatar, height: size.avatar, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  segment: { flex: 1, minHeight: size.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.sm },
  navItem: { flex: 1, minHeight: size.touch, alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingVertical: space.sm },
  navIndicator: { width: size.touch + space.md, height: space.xl, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: space.xs, borderRadius: radius.full, paddingHorizontal: space.sm, paddingVertical: space.xs / 2, alignSelf: 'flex-start' },
  avatar: { width: size.avatar, height: size.avatar, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  brand: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  meter: { flexDirection: 'row', gap: space.xs },
  meterBar: { flex: 1, height: space.xs, borderRadius: radius.full },
});

function makeSheet(c: Palette) {
  const pressed = { backgroundColor: c.statePressed };
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    onSurface: { color: c.onSurface },
    headline: { ...type.headline, color: c.onSurface },
    title: { ...type.title, color: c.onSurface },
    body: { ...type.body, color: c.onSurface },
    bodySmall: { ...type.bodySmall, color: c.onSurfaceVariant },
    supporting: { ...type.bodySmall, color: c.onSurfaceVariant },
    label: { ...type.label, color: c.onSurface },
    caption: { ...type.caption, color: c.onSurfaceVariant },
    mono: { ...type.mono, fontFamily: Platform.OS === 'android' ? 'monospace' : 'Menlo', color: c.onSurface },
    sectionHeader: { ...type.label, color: c.primary, paddingHorizontal: space.xs, paddingTop: space.sm },
    fieldLabel: { ...type.label, color: c.onSurface },
    appBar: { minHeight: size.appBar, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.xs, backgroundColor: c.surface },
    appBarTitle: { ...type.title, color: c.onSurface, flex: 1 },
    card: { backgroundColor: c.surfaceContainerLowest, borderColor: c.outlineVariant, borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: space.md },
    cardMuted: { backgroundColor: c.surfaceContainerLow, borderRadius: radius.lg, padding: space.md, gap: space.md },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: c.outlineVariant },
    stateView: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl, paddingHorizontal: space.lg },
    input: { ...type.body, color: c.onSurface, backgroundColor: c.input, borderColor: c.outline, borderRadius: radius.sm, borderWidth: 1, minHeight: size.touch + space.xs, paddingHorizontal: space.md, paddingVertical: space.sm },
    multiline: { minHeight: size.touch * 2, textAlignVertical: 'top', paddingTop: space.md },
    focused: { borderColor: c.onSurface, borderWidth: 2 },
    disabled: { backgroundColor: c.disabledContainer, borderColor: 'transparent' },
    filled: { backgroundColor: c.primary },
    filledPressed: { backgroundColor: c.primaryPressed },
    tonal: { backgroundColor: c.primaryContainer },
    tonalPressed: pressed,
    outlined: { borderColor: c.outline, borderWidth: 1 },
    outlinedPressed: pressed,
    text: { paddingHorizontal: space.md },
    textPressed: pressed,
    danger: { backgroundColor: c.error },
    dangerPressed: { backgroundColor: c.errorPressed },
    dangerText: { paddingHorizontal: space.md },
    dangerTextPressed: { backgroundColor: c.errorContainer },
    listItem: { minHeight: size.touch + space.sm, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent' },
    chip: { minHeight: size.touch - space.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.sm, paddingHorizontal: space.md, borderWidth: 1, borderColor: c.outline },
    chipSelected: { backgroundColor: c.primaryContainer, borderColor: c.primaryContainer },
    segmented: { flexDirection: 'row', borderRadius: radius.full, borderWidth: 1, borderColor: c.outline, overflow: 'hidden' },
    navBar: { flexDirection: 'row', minHeight: size.navBar, paddingHorizontal: space.sm, backgroundColor: c.surfaceContainer },
    fab: { position: 'absolute', right: space.md, bottom: space.md, minHeight: size.touch + space.sm, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md + space.xs, borderRadius: radius.lg, backgroundColor: c.primary, ...elevation.level3 },
    snackbar: { position: 'absolute', left: space.md, right: space.md, bottom: space.md, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touch, paddingLeft: space.md, paddingRight: space.sm, paddingVertical: space.sm, borderRadius: radius.sm, backgroundColor: c.inverseSurface, ...elevation.level3 },
    snackbarText: { ...type.bodySmall, color: c.inverseOnSurface },
    snackbarDetail: { ...type.caption, color: c.inverseOnSurface, opacity: 0.85 },
  });
}

const lightSheet = makeSheet(theme.light);
const darkSheet = makeSheet(theme.dark);
