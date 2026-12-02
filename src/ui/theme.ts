// Design tokens. Screens use these and never hardcode colors, sizes or spacing.
// Color roles follow Material 3. Every text pairing meets WCAG AA (4.5:1).

const light = {
  primary: '#0F766E',
  onPrimary: '#FFFFFF',
  primaryPressed: '#0B5D57',
  primaryContainer: '#CDEFEA',
  onPrimaryContainer: '#00332E',
  surface: '#F5F7F8',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#EFF2F3',
  surfaceContainer: '#E8ECEE',
  surfaceContainerHigh: '#E1E6E8',
  onSurface: '#151C1F',
  onSurfaceVariant: '#45525A',
  outline: '#6B7980',
  outlineVariant: '#D5DCDF',
  inverseSurface: '#2A3134',
  inverseOnSurface: '#EEF2F3',
  inversePrimary: '#7FD8CC',
  stateHover: '#E3E8EA',
  statePressed: '#D9E0E3',
  disabledContainer: '#DDE2E4',
  onDisabled: '#5F6B71',
  success: '#1E6B37',
  successContainer: '#D7F0DD',
  warning: '#8A4F00',
  warningContainer: '#FFE8C7',
  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorPressed: '#951313',
  errorContainer: '#FFE1DD',
  onErrorContainer: '#5C0007',
  scrim: '#000000',
  brand: '#0F1720',
  brandAccent: '#2DD4BF',
};

const dark: typeof light = {
  primary: '#7FD8CC',
  onPrimary: '#00332E',
  primaryPressed: '#A1E6DC',
  primaryContainer: '#0D4E48',
  onPrimaryContainer: '#B9F3EA',
  surface: '#0E1417',
  surfaceContainerLowest: '#090E10',
  surfaceContainerLow: '#161D20',
  surfaceContainer: '#1B2225',
  surfaceContainerHigh: '#252D31',
  onSurface: '#DEE4E7',
  onSurfaceVariant: '#B5C1C7',
  outline: '#8A979D',
  outlineVariant: '#323C41',
  inverseSurface: '#DEE4E7',
  inverseOnSurface: '#2A3134',
  inversePrimary: '#0B5D57',
  stateHover: '#20282C',
  statePressed: '#2A3337',
  disabledContainer: '#262E32',
  onDisabled: '#8E9A9F',
  success: '#8FD9A3',
  successContainer: '#123D20',
  warning: '#FFC069',
  warningContainer: '#3F2A00',
  error: '#FFB4AB',
  onError: '#690005',
  errorPressed: '#FFCFC9',
  errorContainer: '#5C0D0D',
  onErrorContainer: '#FFDAD6',
  scrim: '#000000',
  brand: '#0F1720',
  brandAccent: '#2DD4BF',
};

const withAliases = (c: typeof light) => ({
  ...c,
  background: c.surface,
  text: c.onSurface,
  muted: c.onSurfaceVariant,
  border: c.onSurfaceVariant,
  input: c.surfaceContainerLowest,
  progress: c.primary,
});

export const theme = { light: withAliases(light), dark: withAliases(dark) } as const;
export type Palette = ReturnType<typeof withAliases>;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 28, full: 999 } as const;
export const size = { touch: 48, icon: 24, iconSmall: 20, avatar: 40, appBar: 64, navBar: 80, contentMax: 640, formMax: 440 } as const;
export const motion = { short: 150, medium: 250 } as const;

// Four sizes on the Material 3 scale: headline small, title/body large, body/label medium, label small.
export const type = {
  headline: { fontSize: 24, lineHeight: 32, fontWeight: '600' },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  bodySmall: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.4 },
  mono: { fontSize: 16, lineHeight: 24, fontWeight: '400', fontFamily: 'monospace' },
} as const;

export const elevation = {
  level0: { elevation: 0 },
  level2: { elevation: 3, shadowColor: '#000000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  level3: { elevation: 6, shadowColor: '#000000', shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
} as const;
