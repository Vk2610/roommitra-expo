import { gray } from './colors';

// Swappable Brand Variable Collection (swap palette in one place later)
export const brand = {
  primary: gray[900],
  accent: gray[600],
  surface: gray[100],
  onPrimary: gray.white,
} as const;