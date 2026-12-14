/** Dalle 19:00 (Europe/Rome) i consulti sono solo online — allineato a v2tarotitalia. */
export const EVENING_SLOT_HOUR = 19;

export type BookingMode = 'studio' | 'remote';

/**
 * How long a `pending_payment` booking keeps its slot.
 * Stripe Checkout is given the same expiry (Stripe requires at least 30
 * minutes), so a session never outlives the hold.
 */
export const BOOKING_HOLD_MINUTES = 35;

/** End of the slot hold started at `from` (default: now). */
export function bookingHoldExpiresAt(from: Date = new Date()): Date {
  return new Date(from.getTime() + BOOKING_HOLD_MINUTES * 60_000);
}

export function isEveningSlot(slot: string): boolean {
  const hour = Number(String(slot).slice(0, 2));
  return Number.isFinite(hour) && hour >= EVENING_SLOT_HOUR;
}

/** Di persona: niente slot serali (solo online dalle 19:00). */
export function isSlotAllowedForMode(mode: BookingMode, slot: string): boolean {
  if (mode === 'studio' && isEveningSlot(slot)) return false;
  return true;
}

export function resolveBookingMode(mode: string, slot: string): BookingMode {
  if (isEveningSlot(slot)) return 'remote';
  return mode === 'studio' ? 'studio' : 'remote';
}

export function sessionModeLabel(mode: string, slot?: string): string {
  const resolved =
    slot != null ? resolveBookingMode(mode, slot) : mode === 'studio' ? 'studio' : 'remote';
  const base =
    resolved === 'remote'
      ? 'Online · chiamata vocale'
      : 'Di persona a Macerata';
  if (slot != null && isEveningSlot(slot) && mode === 'studio') {
    return `${base} · dalle 19:00 solo online`;
  }
  return base;
}
