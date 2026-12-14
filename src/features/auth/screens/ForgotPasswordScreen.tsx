import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, Lock, Mail } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { authApi } from '../api/authApi';
import { AuthButton } from '../components/AuthButton';
import { AuthHeader } from '../components/AuthHeader';
import { AuthInput } from '../components/AuthInput';
import { AuthLayout } from '../components/AuthLayout';
import { OtpInput } from '../components/OtpInput';
import { PasswordStrengthIndicator } from '../components/PasswordStrengthIndicator';
import {
  normalizeEmail,
  validateConfirmPassword,
  validateOtp,
  validatePassword,
  validateResetEmail,
} from '../validation';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { gray } from '@/src/theme/colors';

const RESEND_COOLDOWN_SECONDS = 60;

export const ForgotPasswordScreen: React.FC = () => {
  const params = useLocalSearchParams<{ email?: string }>();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown(prev => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleRequestOtp = async (isResend = false) => {
    if (loading || (isResend && resendCooldown > 0)) return;

    const normalizedEmail = normalizeEmail(email);
    const emailError = validateResetEmail(normalizedEmail);
    if (emailError) {
      setError(emailError);
      return;
    }

    setError('');
    setLoading(true);
    try {
      await authApi.requestPasswordReset(normalizedEmail);
      setEmail(normalizedEmail);
      setStep(2);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMessage(
        `If an account exists for ${normalizedEmail}, we sent a 6-digit reset code.`,
      );
    } catch (err) {
      if (isGraphQLApiError(err)) {
        setError(
          err.errorCode === 'INTERNAL_ERROR'
            ? 'Something went wrong on our end. Please try again in a moment.'
            : err.message || 'Unable to send reset code. Please check your email and try again.',
        );
      } else {
        setError('Unable to send reset code right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (loading) return;

    const normalizedEmail = normalizeEmail(email);
    const validationError =
      validateResetEmail(normalizedEmail) ??
      validateOtp(otp) ??
      validatePassword(newPassword) ??
      validateConfirmPassword(newPassword, confirmPassword);

    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setLoading(true);
    try {
      const updated = await authApi.resetPassword(normalizedEmail, otp.trim(), newPassword);
      if (updated) {
        router.replace({
          pathname: '/login',
          params: { email: normalizedEmail, resetSuccess: '1' },
        });
      } else {
        setError('Could not reset password. Please request a new code and try again.');
      }
    } catch (err) {
      if (isGraphQLApiError(err)) {
        setError(
          err.errorCode === 'INTERNAL_ERROR'
            ? 'Something went wrong on our end. Please try again in a moment.'
            : err.message || 'Unable to reset password. Check your code and try again.',
        );
      } else {
        setError('Unable to reset password right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (step === 2) {
      setStep(1);
      setError('');
      return;
    }
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/login');
  };

  return (
    <AuthLayout
      header={
        <AuthHeader
          title={step === 1 ? 'Forgot password?' : 'Reset your password'}
          subtitle={
            step === 1
              ? 'Enter your registered email address to receive a 6-digit reset code.'
              : 'Enter the 6-digit email code and choose a new password.'
          }
          topLeft={
            <Pressable
              style={styles.backButton}
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <View>
                <ArrowLeft size={20} color={gray.white} />
              </View>
            </Pressable>
          }
        />
      }
    >
      <View style={styles.content}>
        {step === 1 ? (
          <>
            <View style={styles.fields}>
              <AuthInput
                label="Registered Email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                icon={Mail}
                keyboardType="email-address"
                returnKeyType="done"
                onSubmitEditing={() => void handleRequestOtp(false)}
              />
            </View>

            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <AuthButton
              label={loading ? 'Sending code...' : 'Send Reset Code'}
              onPress={() => void handleRequestOtp(false)}
              disabled={loading}
            />
          </>
        ) : (
          <>
            {infoMessage ? (
              <View style={styles.infoBanner}>
                <Text style={styles.infoText}>{infoMessage}</Text>
              </View>
            ) : null}

            <View style={styles.otpSection}>
              <Text style={styles.sectionLabel}>6-digit Email OTP</Text>
              <OtpInput value={otp} onChange={setOtp} disabled={loading} />
            </View>

            <View style={styles.fields}>
              <AuthInput
                label="New Password"
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="8 to 72 characters"
                icon={Lock}
                secureTextEntry
                returnKeyType="next"
              />
              <PasswordStrengthIndicator password={newPassword} />

              <AuthInput
                label="Confirm New Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Re-enter new password"
                icon={Lock}
                secureTextEntry
                returnKeyType="done"
                onSubmitEditing={() => void handleResetPassword()}
              />
            </View>

            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <AuthButton
              label={loading ? 'Updating password...' : 'Reset Password'}
              onPress={() => void handleResetPassword()}
              disabled={loading}
            />

            <Pressable
              onPress={() => void handleRequestOtp(true)}
              disabled={loading || resendCooldown > 0}
              style={[styles.resendBtn, (loading || resendCooldown > 0) && styles.resendDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Resend reset code"
            >
              <View>
                <Text style={styles.resendText}>
                  {resendCooldown > 0
                    ? `Resend code in ${resendCooldown}s`
                    : 'Resend reset code'}
                </Text>
              </View>
            </Pressable>
          </>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>Remembered your password? </Text>
          <Pressable onPress={() => router.replace('/login')}>
            <View>
              <Text style={styles.footerLink}>Log in</Text>
            </View>
          </Pressable>
        </View>
      </View>
    </AuthLayout>
  );
};

const styles = StyleSheet.create({
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  content: {
    flexGrow: 1,
    gap: 18,
  },
  fields: {
    gap: 14,
  },
  otpSection: {
    gap: 8,
  },
  sectionLabel: {
    color: gray[900],
    fontSize: 13,
    fontWeight: '700',
  },
  infoBanner: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  infoText: {
    color: gray[800],
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
  errorBanner: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[100],
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: {
    color: gray[900],
    fontSize: 12.5,
    fontWeight: '600',
  },
  resendBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  resendDisabled: {
    opacity: 0.5,
  },
  resendText: {
    color: gray[900],
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  footerText: {
    color: gray[500],
    fontSize: 13,
  },
  footerLink: {
    color: gray[900],
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
