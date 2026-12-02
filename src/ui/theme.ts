// Design tokens. Screens read these and never hardcode colors, sizes or spacing.
// Neutral ink and gray do the work; the brand teal is reserved for focus, selection and links.
// Every text pairing below meets WCAG AA (4.5:1), and control boundaries meet 3:1.

const light = {
  primary: '#111618',
  onPrimary: '#FFFFFF',
  primaryPressed: '#2A3134',
  accent: '#0D7A70',
  accentSoft: '#E6F3F1',
  onAccentSoft: '#0B6B62',
  background: '#F4F5F6',
  surface: '#FFFFFF',
  fill: '#EEF0F2',
  fillPressed: '#E2E5E8',
  text: '#111618',
  textSecondary: '#5B656C',
  placeholder: '#626C73',
  separator: '#E3E6E9',
  outline: '#8C969C',
  disabledContainer: '#E7EAEC',
  onDisabled: '#626C73',
  success: '#1A7F37',
  warning: '#9A6700',
  warningSoft: '#FFF5DB',
  danger: '#CF222E',
  dangerPressed: '#A40E26',
  dangerSoft: '#FFEBE9',
  onDanger: '#FFFFFF',
  inverse: '#111618',
  onInverse: '#F4F5F6',
  brand: '#0F1720',
  brandAccent: '#2DD4BF',
};

const dark: typeof light = {
  primary: '#F2F4F5',
  onPrimary: '#0F1417',
  primaryPressed: '#D5DADD',
  accent: '#4FD1C1',
  accentSoft: '#0F2A28',
  onAccentSoft: '#4FD1C1',
  background: '#0B0F11',
  surface: '#15191C',
  fill: '#1E2327',
  fillPressed: '#2A3035',
  text: '#ECEFF1',
  textSecondary: '#9AA4AB',
  placeholder: '#8A949B',
  separator: '#262C30',
  outline: '#5E686F',
  disabledContainer: '#22272B',
  onDisabled: '#8A949B',
  success: '#3FB950',
  warning: '#D29922',
  warningSoft: '#2B2111',
  danger: '#FF7B72',
  dangerPressed: '#FFA198',
  dangerSoft: '#2D1416',
  onDanger: '#1A0A09',
  inverse: '#ECEFF1',
  onInverse: '#111618',
  brand: '#0F1720',
  brandAccent: '#2DD4BF',
};

const withAliases = (c: typeof light) => ({
  ...c,
  onSurface: c.text,
  muted: c.textSecondary,
  border: c.placeholder,
  input: c.surface,
  progress: c.accent,
  error: c.danger,
});

export const theme = { light: withAliases(light), dark: withAliases(dark) } as const;
export type Palette = ReturnType<typeof withAliases>;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;
export const radius = { sm: 8, md: 10, lg: 12, xl: 16, full: 999 } as const;
export const size = { touch: 48, icon: 22, iconSmall: 18, tile: 36, appBar: 56, navBar: 64, contentMax: 640, formMax: 400 } as const;
export const motion = { short: 150, medium: 220 } as const;

// Four sizes: large title, title, body, footnote.
export const type = {
  largeTitle: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.4 },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  bodyStrong: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  footnoteStrong: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
} as const;

export const elevation = {
  raised: { elevation: 2, shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  floating: { elevation: 6, shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
} as const;
