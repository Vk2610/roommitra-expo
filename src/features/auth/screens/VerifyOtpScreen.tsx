import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, ShieldCheck } from 'lucide-react-native';
import { router } from 'expo-router';
import { authApi } from '../api/authApi';
import { AuthButton } from '../components/AuthButton';
import { AuthHeader } from '../components/AuthHeader';
import { AuthLayout } from '../components/AuthLayout';
import { OtpInput } from '../components/OtpInput';
import { normalizeIndianPhone, validateOtp } from '../validation';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { useCityStore } from '@/src/store/cityStore';
import { gray } from '@/src/theme/colors';

const RESEND_COOLDOWN_SECONDS = 30;
const RATE_LIMIT_COOLDOWN_SECONDS = 30;

function formatDisplayPhone(rawPhone?: string | null): string {
  if (!rawPhone) return 'your registered mobile number';
  const digits = normalizeIndianPhone(rawPhone);
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return rawPhone;
}

export const VerifyOtpScreen: React.FC = () => {
  const user = useAuthStore(state => state.user);
  const setUser = useAuthStore(state => state.setUser);
  const refreshMe = useAuthStore(state => state.refreshMe);
  const setPendingPhoneVerification = useAuthStore(state => state.setPendingPhoneVerification);
  const setCityModalVisible = useCityStore(state => state.setCityModalVisible);

  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [resendNotice, setResendNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verifyCooldown, setVerifyCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown(prev => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (verifyCooldown <= 0) return;
    const timer = setInterval(() => {
      setVerifyCooldown(prev => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [verifyCooldown]);

  const finishAndGoHome = () => {
    setPendingPhoneVerification(false);
    router.replace('/');
    if (!user?.preferredCity) {
      setCityModalVisible(true);
    }
  };

  const handleBack = () => {
    if (user) {
      finishAndGoHome();
      return;
    }
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/register');
  };

  const handleResendOtp = () => {
    if (resendCooldown > 0) return;
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    setResendNotice(
      'Resend OTP API is pending backend support. Please use the code sent to your mobile number.',
    );
  };

  const handleVerify = async () => {
    if (loading || verifyCooldown > 0) return;

    if (!user?.phone) {
      setError('No registered mobile number found. Please sign up or log in first.');
      return;
    }

    const validationError = validateOtp(otp);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setLoading(true);
    try {
      const normalizedPhone = normalizeIndianPhone(user.phone);
      const verified = await authApi.verifyPhoneOtp(normalizedPhone, otp.trim());
      if (verified) {
        setUser({ ...user, phoneVerified: true });
        void refreshMe().catch(() => {});
        finishAndGoHome();
        return;
      }
      setError('Invalid verification code. Please check and try again.');
    } catch (err) {
      if (isGraphQLApiError(err)) {
        switch (err.errorCode) {
          case 'RATE_LIMITED':
            setVerifyCooldown(RATE_LIMIT_COOLDOWN_SECONDS);
            setError(
              err.message || 'Too many failed verification attempts. Please wait and try again.',
            );
            break;
          case 'INTERNAL_ERROR':
            setError('Something went wrong on our end. Please try again in a moment.');
            break;
          default:
            setError(err.message || 'Invalid verification code.');
            break;
        }
      } else {
        setError('Unable to verify OTP right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const isVerifyDisabled = otp.length !== 6 || loading || verifyCooldown > 0;

  return (
    <AuthLayout
      header={
        <AuthHeader
          centered
          title="Verify your phone"
          subtitle={`Enter the 6-digit code sent to ${formatDisplayPhone(user?.phone)}`}
          topLeft={
            <Pressable
              onPress={handleBack}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <ArrowLeft size={18} color={gray[900]} />
            </Pressable>
          }
          topRight={
            <View style={styles.stepPill}>
              <Text style={styles.stepPillText}>Step 2 of 2</Text>
            </View>
          }
          centerBadge={
            <View style={styles.shieldCircle}>
              <ShieldCheck size={26} color={gray.white} />
            </View>
          }
        />
      }
    >
      <View style={styles.content}>
        <View style={styles.topSection}>
          <OtpInput
            value={otp}
            onChange={nextOtp => {
              setOtp(nextOtp);
              if (error) setError('');
            }}
            disabled={loading}
          />

          <View style={styles.resendRow}>
            <Pressable
              onPress={handleResendOtp}
              disabled={resendCooldown > 0}
              accessibilityRole="button"
            >
              <Text style={[styles.resendText, resendCooldown > 0 && styles.resendDisabled]}>
                {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
              </Text>
            </Pressable>
          </View>

          {resendNotice ? <Text style={styles.noticeText}>{resendNotice}</Text> : null}

          <View style={styles.infoCard}>
            <Text style={styles.infoText}>
              <Text style={styles.infoBold}>Why verify? </Text>
              Verified phone numbers unlock instant site-visit confirmations and direct owner trust
              badges.
            </Text>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
              {verifyCooldown > 0 ? (
                <Text style={styles.cooldownText}>Try again in {verifyCooldown}s.</Text>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.bottomActions}>
          <AuthButton
            label={loading ? 'Verifying...' : 'Verify & Continue'}
            onPress={handleVerify}
            disabled={isVerifyDisabled}
          />

          <Pressable onPress={finishAndGoHome} style={styles.skipBtn} accessibilityRole="button">
            <Text style={styles.skipText}>Skip for now</Text>
          </Pressable>
        </View>
      </View>
    </AuthLayout>
  );
};

const styles = StyleSheet.create({
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  stepPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[700],
  },
  shieldCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: 28,
  },
  topSection: {
    gap: 16,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  resendText: {
    fontSize: 13,
    fontWeight: '700',
    color: gray[900],
    textDecorationLine: 'underline',
  },
  resendDisabled: {
    color: gray[500],
    textDecorationLine: 'none',
  },
  noticeText: {
    fontSize: 12,
    lineHeight: 17,
    color: gray[600],
  },
  infoCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  infoText: {
    fontSize: 12.5,
    lineHeight: 18.5,
    color: gray[600],
  },
  infoBold: {
    color: gray[900],
    fontWeight: '700',
  },
  errorBanner: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[100],
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  errorText: {
    color: gray[900],
    fontSize: 12.5,
    fontWeight: '600',
  },
  cooldownText: {
    color: gray[600],
    fontSize: 11.5,
  },
  bottomActions: {
    gap: 14,
    paddingBottom: 6,
  },
  skipBtn: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
    color: gray[600],
  },
});
