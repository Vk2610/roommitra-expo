const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_PHONE_PATTERN = /^[6-9]\d{9}$/;
const OTP_PATTERN = /^\d{6}$/;
const HTTP_URL_PATTERN = /^https?:\/\/.+/i;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeIndianPhone(value: string): string {
  const stripped = value.replace(/[\s-]/g, '');
  return stripped.startsWith('+91') ? stripped.slice(3) : stripped;
}

export function validateName(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length < 2 || trimmed.length > 120) {
    return 'Full name must be between 2 and 120 characters.';
  }
  return null;
}

export function validateEmail(value: string): string | null {
  const normalized = normalizeEmail(value);
  if (!normalized || normalized.length > 150 || !EMAIL_PATTERN.test(normalized)) {
    return 'Enter a valid email address (max 150 characters).';
  }
  return null;
}

export function validatePhone(value: string): string | null {
  const normalized = normalizeIndianPhone(value);
  if (!INDIAN_PHONE_PATTERN.test(normalized)) {
    return 'Enter a valid 10-digit Indian mobile number starting with 6–9.';
  }
  return null;
}

export function validatePassword(value: string): string | null {
  if (value.length < 8 || value.length > 72) {
    return 'Password must be between 8 and 72 characters.';
  }
  return null;
}

export function validateResetEmail(value: string): string | null {
  const normalized = normalizeEmail(value);
  if (!normalized || normalized.length > 160 || !EMAIL_PATTERN.test(normalized)) {
    return 'Enter a valid email address (max 160 characters).';
  }
  return null;
}

export function validateConfirmPassword(password: string, confirmPassword: string): string | null {
  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}

export function validateCityName(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length > 60) {
    return 'City name must not exceed 60 characters.';
  }
  return null;
}

export function validateProfilePictureUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!HTTP_URL_PATTERN.test(trimmed)) {
    return 'Profile picture URL must start with http:// or https://.';
  }
  return null;
}

export function validateOtp(value: string): string | null {
  const trimmed = value.trim();
  if (!OTP_PATTERN.test(trimmed)) {
    return 'Enter the 6-digit numeric verification code.';
  }
  return null;
}
