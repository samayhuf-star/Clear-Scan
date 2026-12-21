/** User-facing purchase copy. Never surface SDK or configuration strings. */

export const PURCHASE_COPY = {
  loadingPrices: 'Loading App Store prices…',
  unavailableTitle: 'Plans unavailable',
  unavailableBody: 'We could not load App Store prices. Check your connection and try again.',
  retry: 'Retry',
  purchaseFailedTitle: 'Purchase failed',
  purchaseFailedBody: 'The purchase could not be completed. Please try again.',
  restoreFailedTitle: 'Restore failed',
  restoreFailedBody: 'Purchases could not be restored. Please try again.',
  nothingToRestoreTitle: 'Nothing to restore',
  nothingToRestoreBody: 'We could not find an active Keptly Plus purchase on this Apple ID.',
} as const;

const CANCELLED_CODES = new Set(['1', 'PURCHASE_CANCELLED_ERROR']);

/** True when the user dismissed the App Store sheet. Those cases must not show an error. */
export function isUserCancelledPurchase(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { userCancelled?: unknown; code?: unknown; readableErrorCode?: unknown };
  if (e.userCancelled === true) return true;
  if (e.code === 1 || CANCELLED_CODES.has(String(e.code ?? ''))) return true;
  return e.readableErrorCode === 'PURCHASE_CANCELLED_ERROR';
}

export function purchaseFailureAlert(error: unknown): { title: string; message: string } | null {
  if (isUserCancelledPurchase(error)) return null;
  return { title: PURCHASE_COPY.purchaseFailedTitle, message: PURCHASE_COPY.purchaseFailedBody };
}

export function restoreFailureAlert(): { title: string; message: string } {
  return { title: PURCHASE_COPY.restoreFailedTitle, message: PURCHASE_COPY.restoreFailedBody };
}
