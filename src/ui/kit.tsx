import { Children, Fragment, isValidElement, useEffect, useRef, useState, type ComponentProps, type ReactNode, type Ref } from 'react';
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
  return { style: [s.input, multiline && s.multiline], placeholderTextColor: c.border, selectionColor: c.accent, cursorColor: c.accent };
}

export function Icon({ name, color, small = false, style }: { name: IconName; color?: string; small?: boolean; style?: StyleProp<TextStyle> }) {
  const { c } = usePalette();
  return <MaterialCommunityIcons accessibilityElementsHidden importantForAccessibility="no-hide-descendants" name={name} size={small ? size.iconSmall : size.icon} color={color ?? c.textSecondary} style={style} />;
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

export function AppBar({ onBack, backLabel, actions, leading, title }: { onBack?(): void; backLabel?: string; actions?: ReactNode; leading?: ReactNode; title?: string }) {
  const { s } = usePalette();
  return (
    <View style={s.appBar}>
      {onBack ? <IconButton icon="arrow-left" label={backLabel ?? 'Back'} onPress={onBack} /> : leading}
      <Text numberOfLines={1} style={s.appBarTitle}>{title ?? ''}</Text>
      {actions ? <View style={base.row}>{actions}</View> : null}
    </View>
  );
}

export function PageHeader({ title, description, right }: { title: string; description?: string; right?: ReactNode }) {
  const { s } = usePalette();
  return (
    <View style={base.pageHeader}>
      <View style={base.pageHeaderRow}>
        <Text accessibilityRole="header" style={[s.largeTitle, base.grow]}>{title}</Text>
        {right}
      </View>
      {description ? <Text style={s.secondary}>{description}</Text> : null}
    </View>
  );
}

export function SectionHeader({ children }: { children: string }) {
  const { s } = usePalette();
  return <Text accessibilityRole="header" style={s.sectionHeader}>{children}</Text>;
}

export function Footnote({ children }: { children: ReactNode }) {
  const { s } = usePalette();
  return <Text style={s.groupFooter}>{children}</Text>;
}

export function Group({ header, footer, children }: { header?: string; footer?: ReactNode; children: ReactNode }) {
  const { s } = usePalette();
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View style={base.group}>
      {header ? <SectionHeader>{header}</SectionHeader> : null}
      <View style={s.groupBody}>
        {items.map((child, index) => <Fragment key={child.key ?? index}>
          {index > 0 ? <View style={s.insetSeparator} /> : null}
          {child}
        </Fragment>)}
      </View>
      {footer ? <Footnote>{footer}</Footnote> : null}
    </View>
  );
}

export function Card({ title, description, right, children, style }: { title?: string; description?: string; right?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { s } = usePalette();
  return (
    <View collapsable={false} style={[s.card, style]}>
      {title || right ? <View style={base.cardHeader}>
        <View style={base.grow}>{title ? <Text accessibilityRole="header" style={s.title}>{title}</Text> : null}</View>
        {right}
      </View> : null}
      {description ? <Text style={s.secondary}>{description}</Text> : null}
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
  if (tone === 'success') return { bg: c.fill, fg: c.success };
  if (tone === 'warning') return { bg: c.warningSoft, fg: c.warning };
  if (tone === 'error') return { bg: c.dangerSoft, fg: c.danger };
  return { bg: c.fill, fg: c.textSecondary };
}

export function Banner({ text, tone = 'info', alert = false, textColor, action }: { text: ReactNode; tone?: Tone; alert?: boolean; textColor?: string; action?: ReactNode }) {
  const { c, s } = usePalette();
  const colors = toneColors(c, tone);
  return (
    <View style={[base.banner, { backgroundColor: colors.bg }]}>
      <Icon name={toneIcon[tone]} small color={colors.fg} style={base.bannerIcon} />
      <View style={[base.grow, base.gapSm]}>
        <Text accessibilityRole={alert ? 'alert' : undefined} style={[s.footnote, s.onSurface, textColor ? { color: textColor } : null]}>{text}</Text>
        {action}
      </View>
    </View>
  );
}

export function StateView({ icon, title, message, alert = false, action }: { icon: IconName; title: string; message?: string; alert?: boolean; action?: ReactNode }) {
  const { s } = usePalette();
  return (
    <View style={s.stateView}>
      <View style={s.stateIcon}><Icon name={icon} /></View>
      <Text style={[s.bodyStrong, base.center]}>{title}</Text>
      {message ? <Text accessibilityRole={alert ? 'alert' : undefined} style={[s.footnote, base.center]}>{message}</Text> : null}
      {action}
    </View>
  );
}

export function Skeleton({ width = '100%', height = space.md }: { width?: ViewStyle['width']; height?: number }) {
  const { c } = usePalette();
  const pulse = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.6, duration: 800, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={{ width, height, borderRadius: radius.sm, backgroundColor: c.fill, opacity: pulse }} />;
}

type Variant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger' | 'dangerText';

export function Button({ title, label, icon, onPress, disabled, state, variant = 'tonal', compact = false, testId, style }: {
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
  const fg = off ? c.onDisabled : variant === 'filled' ? c.onPrimary : variant === 'danger' ? c.onDanger : variant === 'text' ? c.accent : variant === 'dangerText' ? c.danger : c.text;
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
      <Text style={[s.bodyStrong, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, selected, color }: { icon: IconName; label: string; onPress(): void; selected?: boolean; color?: string }) {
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
      style={({ pressed }) => [base.iconButton, pressed && { backgroundColor: c.fillPressed }, focused && s.focused]}>
      <Icon name={icon} color={color ?? c.textSecondary} />
    </Pressable>
  );
}

export function ListItem({ icon, title, supporting, value, trailing = 'chevron', onPress, disabled, state, label, destructive = false }: { icon?: IconName; title: string; supporting?: string; value?: string; trailing?: 'chevron' | 'none' | ReactNode; onPress?(): void; disabled?: boolean; state?: AccessibilityState; label?: string; destructive?: boolean }) {
  const { c, s } = usePalette();
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const off = disabled === true;
  const titleColor = off ? c.onDisabled : destructive ? c.danger : c.text;
  const content = <>
    {icon ? <Icon name={icon} color={off ? c.onDisabled : destructive ? c.danger : c.textSecondary} /> : null}
    <View style={base.grow}>
      <Text style={[s.body, { color: titleColor }]}>{title}</Text>
      {supporting ? <Text style={[s.footnote, off && { color: c.onDisabled }]}>{supporting}</Text> : null}
    </View>
    {value ? <Text style={s.secondary}>{value}</Text> : null}
    {trailing === 'chevron' ? <Icon name="chevron-right" small color={off ? c.onDisabled : c.outline} /> : trailing === 'none' ? null : trailing}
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
      style={[s.listItem, pressed && !off && { backgroundColor: c.fillPressed }, off && s.disabled, !off && focused && s.focused]}>
      {content}
    </Pressable>
  );
}

export function Chip({ title, label, selected, onPress, icon, role = 'button' }: { title: string; label?: string; selected: boolean; onPress(): void; icon?: IconName; role?: 'button' | 'switch' }) {
  const { c, s } = usePalette();
  const [focused, setFocused] = useState(false);
  const fg = selected ? c.onPrimary : c.text;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label ?? title}
      accessibilityState={role === 'switch' ? { checked: selected } : { selected }}
      focusable
      hitSlop={space.sm}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={({ pressed }) => [s.chip, selected && s.chipSelected, pressed && !selected && { backgroundColor: c.fillPressed }, focused && s.focused]}>
      {icon ? <Icon name={icon} small color={selected ? c.onPrimary : c.textSecondary} /> : null}
      <Text numberOfLines={1} style={[s.footnoteStrong, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({ options, value, onChange }: { options: readonly { key: T; title: string }[]; value: T; onChange(key: T): void }) {
  const { c, s } = usePalette();
  return (
    <View accessibilityRole="tablist" style={s.segmented}>
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable key={option.key} accessibilityRole="tab" accessibilityLabel={option.title} accessibilityState={{ selected }} focusable onPress={() => onChange(option.key)} style={[base.segment, selected && s.segmentSelected]}>
            <Text numberOfLines={1} style={[s.footnoteStrong, { color: selected ? c.text : c.textSecondary }]}>{option.title}</Text>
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
        const color = selected ? c.text : c.textSecondary;
        return (
          <Pressable key={item.key} accessibilityRole="tab" accessibilityLabel={item.title} accessibilityState={{ selected }} focusable onPress={() => onChange(item.key)} style={base.navItem}>
            <Icon name={selected ? item.activeIcon : item.icon} color={selected ? c.accent : c.textSecondary} />
            <Text numberOfLines={1} style={[s.footnoteStrong, { color }]}>{item.title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Fab({ label, icon, onPress }: { label: string; icon: IconName; onPress(): void }) {
  const { c, s } = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} focusable onPress={onPress} style={({ pressed }) => [s.fab, pressed && { backgroundColor: c.primaryPressed }]}>
      <MaterialCommunityIcons accessibilityElementsHidden importantForAccessibility="no-hide-descendants" name={icon} size={size.icon + space.xs} color={c.onPrimary} />
    </Pressable>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'warning' | 'error' | 'success' }) {
  const { c, s } = usePalette();
  const fg = tone === 'warning' ? c.warning : tone === 'error' ? c.danger : tone === 'success' ? c.success : c.textSecondary;
  const bg = tone === 'warning' ? c.warningSoft : tone === 'error' ? c.dangerSoft : c.fill;
  return (
    <View style={[base.badge, { backgroundColor: bg }]}>
      <Text numberOfLines={1} style={[s.footnoteStrong, { color: fg }]}>{children}</Text>
    </View>
  );
}

export function Monogram({ name, icon }: { name: string; icon?: IconName }) {
  const { c, s } = usePalette();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[base.tile, { backgroundColor: c.fill }]}>
      {icon ? <Icon name={icon} small color={c.textSecondary} /> : <Text style={[s.bodyStrong, { color: c.textSecondary }]}>{(name.trim()[0] ?? '?').toUpperCase()}</Text>}
    </View>
  );
}

export function BrandMark({ large = false }: { large?: boolean }) {
  const { dark, c } = usePalette();
  const box = large ? size.touch + space.md : size.tile - space.xs;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[base.brand, { width: box, height: box, borderRadius: large ? radius.xl : radius.sm, backgroundColor: c.brand, borderWidth: dark ? StyleSheet.hairlineWidth : 0, borderColor: c.outline }]}>
      <MaterialCommunityIcons name="lock" size={large ? size.icon + space.md : size.iconSmall} color={c.brandAccent} />
    </View>
  );
}

export function StrengthMeter({ score, label }: { score: number; label: string }) {
  const { c, s } = usePalette();
  const color = score <= 1 ? c.danger : score === 2 ? c.warning : c.success;
  return (
    <View style={base.meterWrap}>
      <View style={base.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[0, 1, 2, 3].map((index) => <View key={index} style={[base.meterBar, { backgroundColor: index < Math.max(1, score) ? color : c.fill }]} />)}
      </View>
      <Text style={[s.footnoteStrong, { color }]}>Strength: {label}</Text>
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
    <Animated.View style={[s.snackbar, { opacity, transform: [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [space.sm, 0] }) }] }]}>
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
  row: { flexDirection: 'row', alignItems: 'center' },
  gapSm: { gap: space.sm },
  center: { textAlign: 'center' },
  content: { width: '100%', maxWidth: size.contentMax, alignSelf: 'center', gap: space.lg, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.xxl + space.xl },
  centered: { flexGrow: 1, justifyContent: 'center', maxWidth: size.formMax + space.xl, paddingTop: space.xl },
  pageHeader: { gap: space.xs, paddingTop: space.md },
  pageHeaderRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  group: { gap: space.sm },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  banner: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm + space.xs },
  bannerIcon: { marginTop: 1 },
  button: { minHeight: size.touch, minWidth: size.touch, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm, borderRadius: radius.md, paddingHorizontal: space.md + space.xs, paddingVertical: space.sm, borderWidth: 2, borderColor: 'transparent' },
  buttonCompact: { paddingHorizontal: space.sm + space.xs },
  iconButton: { width: size.touch, height: size.touch, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  segment: { flex: 1, minHeight: size.touch - space.sm - space.xs, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, paddingHorizontal: space.sm },
  navItem: { flex: 1, minHeight: size.touch, alignItems: 'center', justifyContent: 'center', gap: space.xs / 2, paddingVertical: space.sm },
  badge: { borderRadius: radius.sm - space.xs / 2, paddingHorizontal: space.sm - space.xs / 2, paddingVertical: space.xs / 2, alignSelf: 'flex-start' },
  tile: { width: size.tile, height: size.tile, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  brand: { alignItems: 'center', justifyContent: 'center' },
  meterWrap: { gap: space.sm },
  meter: { flexDirection: 'row', gap: space.xs },
  meterBar: { flex: 1, height: space.xs, borderRadius: radius.full },
});

function makeSheet(c: Palette) {
  const pressed = { backgroundColor: c.fillPressed };
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    onSurface: { color: c.text },
    largeTitle: { ...type.largeTitle, color: c.text },
    title: { ...type.title, color: c.text },
    body: { ...type.body, color: c.text },
    bodyStrong: { ...type.bodyStrong, color: c.text },
    secondary: { ...type.body, color: c.textSecondary },
    footnote: { ...type.footnote, color: c.textSecondary },
    footnoteStrong: { ...type.footnoteStrong, color: c.textSecondary },
    mono: { ...type.body, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), color: c.text, letterSpacing: 0.3 },
    sectionHeader: { ...type.footnoteStrong, color: c.textSecondary, paddingHorizontal: space.md },
    groupFooter: { ...type.footnote, color: c.textSecondary, paddingHorizontal: space.md },
    groupBody: { backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' },
    insetSeparator: { height: StyleSheet.hairlineWidth, backgroundColor: c.separator, marginLeft: space.md },
    fieldLabel: { ...type.footnoteStrong, color: c.text },
    appBar: { minHeight: size.appBar, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs, backgroundColor: c.background },
    appBarTitle: { ...type.title, color: c.text, flex: 1, paddingHorizontal: space.sm },
    card: { backgroundColor: c.surface, borderRadius: radius.lg, padding: space.md, gap: space.md },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: c.separator },
    stateView: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl, paddingHorizontal: space.lg },
    stateIcon: { width: size.touch + space.sm, height: size.touch + space.sm, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: c.fill, marginBottom: space.xs },
    input: { ...type.body, color: c.text, backgroundColor: c.surface, borderColor: c.outline, borderRadius: radius.md, borderWidth: 1, minHeight: size.touch, paddingHorizontal: space.md, paddingVertical: space.sm + space.xs },
    multiline: { minHeight: size.touch * 2, textAlignVertical: 'top' },
    focused: { borderColor: c.text, borderWidth: 2 },
    disabled: { backgroundColor: c.disabledContainer, borderColor: 'transparent' },
    filled: { backgroundColor: c.primary },
    filledPressed: { backgroundColor: c.primaryPressed },
    tonal: { backgroundColor: c.fill },
    tonalPressed: pressed,
    outlined: { backgroundColor: c.surface, borderColor: c.outline, borderWidth: 1 },
    outlinedPressed: pressed,
    text: { paddingHorizontal: space.sm + space.xs },
    textPressed: pressed,
    danger: { backgroundColor: c.danger },
    dangerPressed: { backgroundColor: c.dangerPressed },
    dangerText: { paddingHorizontal: space.sm + space.xs },
    dangerTextPressed: { backgroundColor: c.dangerSoft },
    listItem: { minHeight: size.touch + space.sm, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm + space.xs, borderWidth: 2, borderColor: 'transparent' },
    chip: { minHeight: size.touch - space.md, flexDirection: 'row', alignItems: 'center', gap: space.xs + space.xs / 2, borderRadius: radius.full, paddingHorizontal: space.sm + space.xs, backgroundColor: c.surface, borderWidth: 2, borderColor: 'transparent' },
    chipSelected: { backgroundColor: c.primary },
    segmented: { flexDirection: 'row', padding: space.xs / 2, borderRadius: radius.md, backgroundColor: c.fill },
    segmentSelected: { backgroundColor: c.surface, ...elevation.raised },
    navBar: { flexDirection: 'row', minHeight: size.navBar, paddingHorizontal: space.sm, backgroundColor: c.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.separator },
    fab: { position: 'absolute', right: space.md, bottom: space.md, width: size.touch + space.sm, height: size.touch + space.sm, alignItems: 'center', justifyContent: 'center', borderRadius: radius.xl, backgroundColor: c.primary, ...elevation.floating },
    snackbar: { position: 'absolute', left: space.md, right: space.md, bottom: space.md, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touch, paddingLeft: space.md, paddingRight: space.xs, paddingVertical: space.sm, borderRadius: radius.lg, backgroundColor: c.inverse, ...elevation.floating },
    snackbarText: { ...type.bodyStrong, color: c.onInverse },
    snackbarDetail: { ...type.footnote, color: c.onInverse },
  });
}

const lightSheet = makeSheet(theme.light);
const darkSheet = makeSheet(theme.dark);
