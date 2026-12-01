/**
 * SwiftGet Warm Neumorphism Design Tokens
 *
 * Strict 6-color palette:
 * - Cream-Vanilla Base: #F7F1DF
 * - Vanilla:            #FFF3B0
 * - French Puce:        #540B0E (text & borders)
 * - Auburn:             #9E2A2B (primary actions)
 * - Hunyadi Yellow:     #E09F3E (active progress & highlights)
 * - Police Blue:        #335C67 (completed & charts)
 *
 * Supports Light Mode (:root) and Dark Mode (:root[data-theme="dark"]).
 */

export const PALETTE = {
  /** Base warm cream-vanilla canvas */
  creamBase: '#F7F1DF',
  /** Soft vanilla highlight surface */
  vanilla: '#FFF3B0',
  /** French Puce for primary typography and crisp borders */
  frenchPuce: '#540B0E',
  /** Auburn for primary call-to-action buttons and emphasis */
  auburn: '#9E2A2B',
  /** Hunyadi Yellow for active downloads, progress, and highlights */
  hunyadiYellow: '#E09F3E',
  /** Police Blue for completed states, charts, and secondary accents */
  policeBlue: '#335C67',
} as const;

export const SEMANTIC_COLORS = {
  background: PALETTE.creamBase,
  surface: PALETTE.creamBase,
  surfaceElevated: '#FAF5E7',
  surfaceHighlight: PALETTE.vanilla,
  textPrimary: PALETTE.frenchPuce,
  textSecondary: 'rgba(84, 11, 14, 0.76)',
  textMuted: 'rgba(84, 11, 14, 0.56)',
  textOnAccent: PALETTE.creamBase,
  borderSubtle: 'rgba(84, 11, 14, 0.10)',
  borderDefault: 'rgba(84, 11, 14, 0.18)',
  borderStrong: PALETTE.frenchPuce,
  primaryAction: PALETTE.auburn,
  activeProgress: PALETTE.hunyadiYellow,
  completed: PALETTE.policeBlue,
  chartPrimary: PALETTE.policeBlue,
  chartSecondary: PALETTE.hunyadiYellow,
  error: PALETTE.auburn,
} as const;

export const DARK_THEME_COLORS = {
  canvas: '#1D1416',
  sidebar: '#160F11',
  surface: '#24191C',
  insetBg: '#181012',
  text: PALETTE.vanilla,
  textMuted: 'rgba(255, 243, 176, 0.68)',
  divider: 'rgba(255, 243, 176, 0.12)',
  trackOff: '#2D2024',
  shadowLight: '#322327',
  shadowDark: '#0D0809',
  selectedBorder: PALETTE.auburn,
} as const;

export const CSS_VARS = {
  canvas: 'var(--neu-canvas)',
  sidebar: 'var(--neu-sidebar)',
  surface: 'var(--neu-surface)',
  surfaceSolid: 'var(--neu-surface-solid)',
  insetBg: 'var(--neu-inset-bg)',
  text: 'var(--neu-text)',
  textMuted: 'var(--neu-text-muted)',
  divider: 'var(--neu-divider)',
  trackOff: 'var(--neu-track-off)',
  shadowLight: 'var(--neu-shadow-light)',
  shadowDark: 'var(--neu-shadow-dark)',
} as const;

export const NEU_SHADOWS = {
  /** Warm top-left light + taupe bottom-right for standard cards & containers */
  raised:
    '-6px -6px 14px rgba(255, 253, 246, 0.92), 6px 6px 14px rgba(182, 168, 138, 0.45)',
  /** Compact raised shadow for buttons, icon badges, and small tiles */
  raisedSm:
    '-3px -3px 8px rgba(255, 253, 246, 0.92), 3px 3px 8px rgba(182, 168, 138, 0.42)',
  /** Prominent raised shadow for outer shell or floating panels */
  raisedLg:
    '-10px -10px 24px rgba(255, 253, 246, 0.94), 10px 10px 24px rgba(176, 162, 132, 0.48)',
  /** Recessed well shadow for inputs, progress tracks, and chart wells */
  inset:
    'inset 4px 4px 10px rgba(176, 162, 132, 0.46), inset -4px -4px 10px rgba(255, 253, 246, 0.90)',
  /** Subtle inset shadow for compact wells */
  insetSm:
    'inset 2px 2px 5px rgba(176, 162, 132, 0.42), inset -2px -2px 5px rgba(255, 253, 246, 0.88)',
  /** Depressed tactile state for active/clicked controls */
  pressed:
    'inset 3px 3px 7px rgba(170, 156, 126, 0.52), inset -2px -2px 6px rgba(255, 253, 246, 0.85)',
  /** Soft pill shadow for chips, tabs, and speech bubbles */
  pill:
    '-3px -3px 7px rgba(255, 253, 246, 0.90), 3px 3px 7px rgba(182, 168, 138, 0.38)',
  /** Tactile shadow for Auburn primary CTA buttons */
  auburnAction:
    '-3px -3px 8px rgba(255, 253, 246, 0.82), 4px 4px 10px rgba(84, 11, 14, 0.28)',
} as const;

export const NEU_RADII = {
  shell: '24px',
  card: '18px',
  control: '12px',
  badge: '10px',
  pill: '9999px',
} as const;

export const NEU_TRANSITIONS = {
  tactile: 'all 180ms cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

export const NEU_TOKENS = {
  palette: PALETTE,
  semantic: SEMANTIC_COLORS,
  dark: DARK_THEME_COLORS,
  cssVars: CSS_VARS,
  shadows: NEU_SHADOWS,
  radii: NEU_RADII,
  transitions: NEU_TRANSITIONS,
} as const;

export type ThemeMode = 'light' | 'dark';
export type PaletteKey = keyof typeof PALETTE;
export type SemanticColorKey = keyof typeof SEMANTIC_COLORS;
export type NeuShadowKey = keyof typeof NEU_SHADOWS;
export type NeuRadiusKey = keyof typeof NEU_RADII;
