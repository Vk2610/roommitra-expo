import { isMessListingId, type MessEnquiryVariables, type MessEnquirySubmitPayload } from './types';

export const MAX_MESS_ENQUIRY_MESSAGE_LENGTH = 1000;

export function normalizeMessEnquiry(
  input: MessEnquiryVariables
): MessEnquirySubmitPayload & { idempotencyKey: string } {
  if (!isMessListingId(input.messId)) throw new Error('Select a valid mess listing.');
  if (!isMessListingId(input.idempotencyKey)) throw new Error('Invalid enquiry submission key.');
  if (input.enquiryType !== 'TRIAL_MEAL' && input.enquiryType !== 'MONTHLY_TIFFIN')
    throw new Error('Select Trial Meal or Monthly Tiffin to continue.');
  if (input.message != null && typeof input.message !== 'string')
    throw new Error('Message must be text.');
  const message = input.message?.trim();
  if (message && message.length > MAX_MESS_ENQUIRY_MESSAGE_LENGTH)
    throw new Error('Message cannot exceed 1000 characters.');
  return {
    messId: input.messId,
    enquiryType: input.enquiryType,
    ...(message ? { message } : {}),
    idempotencyKey: input.idempotencyKey,
  };
}

// A cancelled view must never interpret a resolved callback as confirmed success.
export class MessEnquiryCancelledError extends Error {}
