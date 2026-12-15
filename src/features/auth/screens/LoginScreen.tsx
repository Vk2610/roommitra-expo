import { getSessionRevision } from '@/src/lib/tokenStorage';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Lock, Mail } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { authApi } from '../api/authApi';
import { AuthButton } from '../components/AuthButton';
import { AuthHeader } from '../components/AuthHeader';
import { AuthInput } from '../components/AuthInput';
import { AuthLayout } from '../components/AuthLayout';
import { AuthSegmentedControl } from '../components/AuthSegmentedControl';
import { normalizeEmail, validateEmail, validatePassword } from '../validation';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { gray } from '@/src/theme/colors';

const RATE_LIMIT_COOLDOWN_SECONDS = 30;

export const LoginScreen: React.FC = () => {
  const params = useLocalSearchParams<{ email?: string; resetSuccess?: string }>();
  const applyAuthPayload = useAuthStore(state => state.applyAuthPayload);
  const sessionNotice = useAuthStore(state => state.sessionNotice);
  const setSessionNotice = useAuthStore(state => state.setSessionNotice);
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState(
    params.resetSuccess === '1'
      ? 'Password updated. Please log in with your new password.'
      : '',
  );
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (typeof params.email === 'string' && params.email.trim()) {
      setEmail(params.email);
    }
    if (params.resetSuccess === '1') {
      setPassword('');
      setError('');
      setNotice('Password updated. Please log in with your new password.');
    }
  }, [params.email, params.resetSuccess]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds(prev => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const submit = async () => {
    if (loading || cooldownSeconds > 0) return;

    const normalizedEmail = normalizeEmail(email);
    const emailError = validateEmail(normalizedEmail);
    if (emailError) {
      setError(emailError);
      return;
    }

    if (!password) {
      setError('Enter your email address and password.');
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setError('');
    setNotice('');
    setSessionNotice(null);
    setLoading(true);
    try {
      const revision = getSessionRevision();
      const payload = await authApi.login(normalizedEmail, password);
      await applyAuthPayload(payload, { expectedSessionRevision: revision });
      router.replace('/');
    } catch (err) {
      if (isGraphQLApiError(err)) {
        switch (err.errorCode) {
          case 'RATE_LIMITED':
            setCooldownSeconds(RATE_LIMIT_COOLDOWN_SECONDS);
            setError(
              err.message ||
                'Too many failed login attempts. Please wait before trying again.',
            );
            break;
          case 'FORBIDDEN':
            setError(
              err.message || 'Your account is inactive or pending deletion and cannot sign in.',
            );
            break;
          case 'INTERNAL_ERROR':
            setError('Something went wrong on our end. Please try again in a moment.');
            break;
          default:
            setError(err.message || 'Invalid email or password.');
            break;
        }
      } else {
        setError('Unable to log in right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      header={
        <AuthHeader
          title="Welcome back"
          subtitle="Log in to manage visits, inbox chats, saved rooms & listings."
        >
          <AuthSegmentedControl
            activeTab="login"
            onSelect={tab => {
              if (tab === 'register') router.replace('/register');
            }}
          />
        </AuthHeader>
      }
    >
      <View style={styles.content}>
        <View style={styles.fields}>
          <AuthInput
            label="Email Address"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            icon={Mail}
            keyboardType="email-address"
            returnKeyType="next"
          />
          <AuthInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Enter your password"
            icon={Lock}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={submit}
          />
          <View style={styles.forgotRow}>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/forgot-password',
                  params: email.trim() ? { email: normalizeEmail(email) } : {},
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Forgot password"
            >
              <View>
                <Text style={styles.forgotLink}>Forgot password?</Text>
              </View>
            </Pressable>
          </View>
        </View>

        {notice || sessionNotice ? (
          <View style={styles.noticeBanner}>
            <Text style={styles.noticeText}>{notice || sessionNotice}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
            {cooldownSeconds > 0 ? (
              <Text style={styles.cooldownText}>Try again in {cooldownSeconds}s.</Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.submitWrap}>
          <AuthButton
            label={loading ? 'Logging in...' : 'Log In'}
            onPress={submit}
            disabled={loading || cooldownSeconds > 0}
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>New to RoomMitra? </Text>
          <Pressable onPress={() => router.replace('/register')}>
            <Text style={styles.footerLink}>Create an account</Text>
          </Pressable>
        </View>
      </View>
    </AuthLayout>
  );
};

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: 18,
  },
  fields: {
    gap: 16,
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
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -4,
  },
  forgotLink: {
    color: gray[700],
    fontSize: 12.5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  noticeBanner: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  noticeText: {
    color: gray[900],
    fontSize: 12.5,
    fontWeight: '600',
  },
  submitWrap: {
    marginTop: 4,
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
