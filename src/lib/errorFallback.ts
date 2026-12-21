/** Copy for the top-level crash recovery screen. Keep it free of stack traces. */
export const ERROR_FALLBACK = {
  title: 'Something went wrong',
  body: 'Keptly hit an unexpected problem. Your scans are still on this iPhone.',
  retry: 'Try again',
} as const;

export function errorBoundaryStateFromError(): { failed: true } {
  return { failed: true };
}
