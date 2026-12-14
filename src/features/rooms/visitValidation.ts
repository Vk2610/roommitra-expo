import type { BookVisitVariables } from './visitTypes';
import { isMessListingId } from '../mess/types';
export function istToday(now = new Date()): string {
  return new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);
}
export function visitDates(now = new Date()): string[] {
  const start = Date.parse(istToday(now) + 'T00:00:00Z');
  return Array.from({ length: 31 }, (_, i) =>
    new Date(start + i * 86400000).toISOString().slice(0, 10)
  );
}
export function visitDateLabel(date: string): string {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-IN', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
// Frontend preferences, NOT backend-confirmed availability. No availability API is documented.
export const VISIT_SLOTS = ['10:00 AM - 11:00 AM', '5:00 PM - 6:00 PM'];
export function validateBooking(input: BookVisitVariables): void {
  if (
    !isMessListingId(input.listingId) ||
    !isMessListingId(input.idempotencyKey) ||
    input.idempotencyKey.length > 80
  )
    throw new Error('Invalid listing or booking key.');
  if (!visitDates().includes(input.visitDate))
    throw new Error('Choose a date from today through 30 days ahead (IST).');
  if (
    typeof input.visitTimeSlot !== 'string' ||
    !input.visitTimeSlot.trim() ||
    input.visitTimeSlot.length > 30
  )
    throw new Error('Choose a valid time slot (maximum 30 characters).');
}
