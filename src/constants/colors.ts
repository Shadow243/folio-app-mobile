export const darkColors = {
  background:    '#0D0D0F',
  surface:       '#1A1A1E',
  surfaceAlt:    '#111115',
  border:        '#2A2A30',
  borderAlt:     '#252528',
  text:          '#FFFFFF',
  textSecondary: '#888896',
  textTertiary:  '#555560',
  accent:        '#B5F23D',
  accentFg:      '#0D0D0F',   // text ON accent bg
  success:       '#22C55E',
  danger:        '#FF4D4D',
  warning:       '#F59E0B',
  info:          '#60A5FA',
} as const;

export const lightColors = {
  background:    '#F2F2F7',
  surface:       '#FFFFFF',
  surfaceAlt:    '#F9F9FB',
  border:        '#E5E5EA',
  borderAlt:     '#D1D1D6',
  text:          '#1C1C1E',
  textSecondary: '#6C6C70',
  textTertiary:  '#AEAEB2',
  accent:        '#4D8010',   // darker green for WCAG AA on white
  accentFg:      '#FFFFFF',
  success:       '#34C759',
  danger:        '#FF3B30',
  warning:       '#FF9500',
  info:          '#007AFF',
} as const;

export type AppColors = typeof darkColors;
