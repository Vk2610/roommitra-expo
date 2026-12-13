import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Lock, Mail, Phone, User } from 'lucide-react-native';
import { router } from 'expo-router';
import { authApi } from '../api/authApi';
import { AuthButton } from '../components/AuthButton';
import { AuthHeader } from '../components/AuthHeader';
import { AuthInput } from '../components/AuthInput';
import { AuthLayout } from '../components/AuthLayout';
import { AuthSegmentedControl } from '../components/AuthSegmentedControl';
import { PasswordStrengthIndicator } from '../components/PasswordStrengthIndicator';
import { ProfilePhotoPicker } from '../components/ProfilePhotoPicker';
import {
  normalizeEmail,
  normalizeIndianPhone,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from '../validation';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { useCityStore } from '@/src/store/cityStore';
import { gray } from '@/src/theme/colors';

const RATE_LIMIT_COOLDOWN_SECONDS = 30;

export const RegisterScreen: React.FC = () => {
  const applyAuthPayload = useAuthStore(state => state.applyAuthPayload);
  const setCityModalVisible = useCityStore(state => state.setCityModalVisible);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [duplicateEmail, setDuplicateEmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds(prev => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const submit = async () => {
    if (loading || cooldownSeconds > 0) return;

    const trimmedName = fullName.trim();
    const normalizedEmail = normalizeEmail(email);
    const normalizedPhone = normalizeIndianPhone(phone);

    const validationError =
      validateName(trimmedName) ??
      validateEmail(normalizedEmail) ??
      validatePhone(normalizedPhone) ??
      validatePassword(password);

    if (validationError) {
      setDuplicateEmail(false);
      setError(validationError);
      return;
    }

    setError('');
    setDuplicateEmail(false);
    setLoading(true);
    try {
      const payload = await authApi.register({
        name: trimmedName,
        email: normalizedEmail,
        phone: normalizedPhone,
        password,
        role: 'TENANT',
      });

      const needsVerification = !payload.user.phoneVerified;
      await applyAuthPayload(payload, { requirePhoneVerification: needsVerification });

      if (needsVerification) {
        router.replace('/verify-otp');
        return;
      }

      router.replace('/');
      if (!payload.user.preferredCity) {
        setCityModalVisible(true);
      }
    } catch (err) {
      if (isGraphQLApiError(err)) {
        switch (err.errorCode) {
          case 'DUPLICATE_REQUEST':
            setDuplicateEmail(true);
            setError(err.message || 'This email address is already registered.');
            break;
          case 'RATE_LIMITED':
            setCooldownSeconds(RATE_LIMIT_COOLDOWN_SECONDS);
            setError(err.message || 'Too many attempts. Please wait before trying again.');
            break;
          case 'FORBIDDEN':
            setError(err.message || 'Unable to register with this account status.');
            break;
          case 'INTERNAL_ERROR':
            setError('Something went wrong on our end. Please try again in a moment.');
            break;
          default:
            setError(err.message || 'Please check your details and try again.');
            break;
        }
      } else {
        setError('Unable to create your account right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      header={
        <AuthHeader
          title="Create your account"
          subtitle="Join RoomMitra to find verified stays, list rooms or post mess."
        >
          <AuthSegmentedControl
            activeTab="register"
            onSelect={tab => {
              if (tab === 'login') router.replace('/login');
            }}
          />
        </AuthHeader>
      }
    >
      <View style={styles.content}>
        <ProfilePhotoPicker
          note={photoNote}
          onPressUpload={() =>
            setPhotoNote(
              'You can upload your profile photo from Edit Profile right after creating your account.',
            )
          }
        />

        <View style={styles.fields}>
          <AuthInput
            label="Full Name *"
            value={fullName}
            onChangeText={setFullName}
            placeholder="e.g. Rohan Kulkarni"
            icon={User}
            autoCapitalize="words"
            returnKeyType="next"
          />

          <AuthInput
            label="Email Address *"
            value={email}
            onChangeText={text => {
              setEmail(text);
              if (duplicateEmail) setDuplicateEmail(false);
            }}
            placeholder="rohan@example.com"
            icon={Mail}
            keyboardType="email-address"
            returnKeyType="next"
          />

          <AuthInput
            label="Mobile Number *"
            value={phone}
            onChangeText={setPhone}
            placeholder="98220 11223"
            icon={Phone}
            prefixText="+91"
            keyboardType="phone-pad"
            returnKeyType="next"
          />

          <View style={styles.passwordGroup}>
            <AuthInput
              label="Password *"
              value={password}
              onChangeText={setPassword}
              placeholder="Min. 8 characters"
              icon={Lock}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={submit}
            />
            <PasswordStrengthIndicator password={password} />
          </View>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoText}>
            <Text style={styles.infoBold}>One account, flexible roles: </Text>
            You&apos;ll choose <Text style={styles.infoBold}>Owner / Tenant</Text> or{' '}
            <Text style={styles.infoBold}>Mess Owner / Customer</Text> only for each specific room
            or mess you post.
          </Text>
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
            {duplicateEmail ? (
              <Pressable onPress={() => router.replace('/login')} style={styles.loginSwitchBtn}>
                <Text style={styles.loginSwitchText}>Log in with this email instead</Text>
              </Pressable>
            ) : null}
            {cooldownSeconds > 0 ? (
              <Text style={styles.cooldownText}>Try again in {cooldownSeconds}s.</Text>
            ) : null}
          </View>
        ) : null}

        <AuthButton
          label={loading ? 'Creating account...' : 'Create account'}
          onPress={submit}
          disabled={loading || cooldownSeconds > 0}
        />
      </View>
    </AuthLayout>
  );
};

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: 16,
  },
  fields: {
    gap: 14,
  },
  passwordGroup: {
    gap: 6,
  },
  infoCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  infoText: {
    fontSize: 12,
    lineHeight: 18,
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
    gap: 6,
  },
  errorText: {
    color: gray[900],
    fontSize: 12.5,
    fontWeight: '600',
  },
  loginSwitchBtn: {
    alignSelf: 'flex-start',
  },
  loginSwitchText: {
    color: gray[900],
    fontSize: 12.5,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  cooldownText: {
    color: gray[600],
    fontSize: 11.5,
  },
});
