import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import {
  Bell,
  CheckCircle2,
  ChevronRight,
  LogOut,
  MapPin,
  Pencil,
  Phone,
  ShieldAlert,
  Trash2,
} from 'lucide-react-native';
import { authApi } from '../api/authApi';
import { AuthButton } from '../components/AuthButton';
import type { SignupRole } from '../types';
import { normalizeIndianPhone, validateOtp } from '../validation';
import { PublicImage } from '@/src/components/media/PublicImage';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { gray } from '@/src/theme/colors';

const ROLE_LABELS: Record<SignupRole, string> = {
  TENANT: 'Tenant',
  OWNER: 'Owner',
  MESS_PROVIDER: 'Mess Provider',
};

const RATE_LIMIT_COOLDOWN_SECONDS = 30;

export const ProfileScreen: React.FC = () => {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const user = useAuthStore(state => state.user);
  const refreshMe = useAuthStore(state => state.refreshMe);
  const setUser = useAuthStore(state => state.setUser);
  const logout = useAuthStore(state => state.logout);
  const deleteAccount = useAuthStore(state => state.deleteAccount);

  const [refreshing, setRefreshing] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  const [loggingOut, setLoggingOut] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown(prev => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  useFocusEffect(
    useCallback(() => {
      if (!isAuthenticated) return;
      let active = true;
      setRefreshing(true);
      refreshMe()
        .catch(() => {
          // Keep current cached profile on transient offline error; UNAUTHENTICATED is handled globally.
        })
        .finally(() => {
          if (active) setRefreshing(false);
        });
      return () => {
        active = false;
      };
    }, [isAuthenticated, refreshMe]),
  );

  const handleVerifyOtp = async () => {
    if (!user || otpLoading || otpCooldown > 0) return;

    const validationError = validateOtp(otp);
    if (validationError) {
      setOtpMessage('');
      setOtpError(validationError);
      return;
    }

    setOtpError('');
    setOtpMessage('');
    setOtpLoading(true);
    try {
      const normalizedPhone = normalizeIndianPhone(user.phone);
      const verified = await authApi.verifyPhoneOtp(normalizedPhone, otp.trim());
      if (verified) {
        setUser({ ...user, phoneVerified: true });
        setOtp('');
        setOtpMessage('Phone number verified.');
        void refreshMe().catch(() => {});
      } else {
        setOtpError('Verification failed. Check the code and try again.');
      }
    } catch (err) {
      if (isGraphQLApiError(err)) {
        if (err.errorCode === 'RATE_LIMITED') {
          setOtpCooldown(RATE_LIMIT_COOLDOWN_SECONDS);
          setOtpError(
            err.message || 'Too many failed verification attempts. Please try again later.',
          );
        } else if (err.errorCode === 'INTERNAL_ERROR') {
          setOtpError('Could not verify OTP right now. Please try again.');
        } else {
          setOtpError(err.message || 'Invalid verification code.');
        }
      } else {
        setOtpError('Unable to verify OTP right now. Please try again.');
      }
    } finally {
      setOtpLoading(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      router.replace('/welcome');
    } finally {
      setLoggingOut(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleting) return;
    setDeleteError('');
    setDeleting(true);
    try {
      const ok = await deleteAccount(deleteReason.trim() || undefined);
      if (ok) {
        setDeleteModalVisible(false);
        router.replace('/welcome');
      } else {
        setDeleteError('Could not complete account deletion. Please try again.');
      }
    } catch (err) {
      if (isGraphQLApiError(err)) {
        if (err.errorCode === 'INTERNAL_ERROR') {
          setDeleteError('Something went wrong on our end. Please try again.');
        } else {
          setDeleteError(err.message || 'Unable to delete account right now.');
        }
      } else {
        setDeleteError('Unable to delete account right now. Please try again.');
      }
    } finally {
      setDeleting(false);
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.guestWrap}>
          <Text style={styles.screenTitle}>Profile</Text>
          <View style={styles.card}>
            <Text style={styles.guestTitle}>You are browsing as a guest</Text>
            <Text style={styles.guestBody}>
              Log in or create an account to save your preferred city, edit your profile, and
              verify your phone number.
            </Text>
            <View style={styles.guestActions}>
              <AuthButton label="Log in" onPress={() => router.push('/login')} />
              <AuthButton
                label="Create an account"
                variant="secondary"
                onPress={() => router.push('/register')}
              />
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerRow}>
          <Text style={styles.screenTitle}>Profile</Text>
          <View style={styles.headerRight}>
            {refreshing ? <ActivityIndicator size="small" color={gray[700]} /> : null}
            <Pressable style={styles.editPill} onPress={() => router.push('/edit-profile')}>
              <Pencil size={14} color={gray[900]} />
              <Text style={styles.editPillText}>Edit</Text>
            </Pressable>
          </View>
        </View>

        <Pressable style={styles.card} onPress={() => router.push('/my-visits')} accessibilityRole="button">
          <Text style={styles.sectionTitle}>Scheduled Visits</Text>
        </Pressable>
        <Pressable
          style={[styles.card]}
          onPress={() => router.push('/notification-preferences')}
          accessibilityRole="button"
          accessibilityLabel="Notification Preferences"
        >
          <View style={styles.navRow}>
            <View style={styles.navRowLeft}>
              <Bell size={16} color={gray[900]} />
              <Text style={styles.sectionTitle}>Notification Preferences</Text>
            </View>
            <ChevronRight size={16} color={gray[500]} />
          </View>
        </Pressable>
        <View style={styles.card}>
          <View style={styles.profileTop}>
            <PublicImage
              uri={user.profilePictureUrl}
              width={58}
              height={58}
              borderRadius={29}
              variant="avatar"
              fallbackText={initials || 'U'}
              accessibilityLabel={`${user.name} avatar`}
            />
            <View style={styles.profileMeta}>
              <Text style={styles.userName}>{user.name}</Text>
              <Text style={styles.userEmail}>{user.email}</Text>
              <View style={styles.roleBadge}>
                <Text style={styles.roleBadgeText}>{ROLE_LABELS[user.role] ?? user.role}</Text>
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <View style={styles.detailLabelRow}>
              <MapPin size={15} color={gray[600]} />
              <Text style={styles.detailLabel}>Preferred City</Text>
            </View>
            <Text style={styles.detailValue}>{user.preferredCity || 'Not set'}</Text>
          </View>

          <View style={styles.detailRow}>
            <View style={styles.detailLabelRow}>
              <Phone size={15} color={gray[600]} />
              <Text style={styles.detailLabel}>Phone</Text>
            </View>
            <View style={styles.phoneRight}>
              <Text style={styles.detailValue}>{user.phone}</Text>
              {user.phoneVerified ? (
                <View style={styles.verifiedBadge}>
                  <CheckCircle2 size={13} color="#15803D" />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>
              ) : (
                <View style={styles.unverifiedBadge}>
                  <ShieldAlert size={13} color="#B45309" />
                  <Text style={styles.unverifiedText}>Unverified</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {!user.phoneVerified ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Verify phone number</Text>
            <Text style={styles.sectionNote}>
              Enter the 6-digit SMS verification code sent to {user.phone}.
            </Text>
            <View style={styles.otpRow}>
              <TextInput
                value={otp}
                onChangeText={setOtp}
                placeholder="6-digit OTP"
                placeholderTextColor={gray[500]}
                keyboardType="number-pad"
                maxLength={6}
                style={styles.otpInput}
              />
              <Pressable
                style={[
                  styles.otpBtn,
                  (otpLoading || otpCooldown > 0) && styles.disabledBtn,
                ]}
                disabled={otpLoading || otpCooldown > 0}
                onPress={handleVerifyOtp}
              >
                <Text style={styles.otpBtnText}>
                  {otpLoading ? 'Verifying...' : otpCooldown > 0 ? `${otpCooldown}s` : 'Verify'}
                </Text>
              </Pressable>
            </View>
            {otpError ? <Text style={styles.errorText}>{otpError}</Text> : null}
            {otpMessage ? <Text style={styles.successText}>{otpMessage}</Text> : null}
          </View>
        ) : null}

        <View style={styles.actionsCard}>
          <AuthButton
            label="Edit profile"
            variant="secondary"
            onPress={() => router.push('/edit-profile')}
          />
          <AuthButton
            label={loggingOut ? 'Logging out...' : 'Log out'}
            variant="outline"
            disabled={loggingOut}
            onPress={handleLogout}
            leftAccessory={<LogOut size={17} color={gray[900]} />}
          />
          <Pressable
            style={styles.deleteBtn}
            onPress={() => {
              setDeleteReason('');
              setDeleteError('');
              setDeleteModalVisible(true);
            }}
          >
            <Trash2 size={16} color="#B91C1C" />
            <Text style={styles.deleteBtnText}>Delete account</Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setDeleteModalVisible(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete your account?</Text>
            <Text style={styles.modalBody}>
              Your account will be scheduled for deletion and future logins will be blocked. You
              can optionally share a reason below.
            </Text>
            <TextInput
              value={deleteReason}
              onChangeText={setDeleteReason}
              placeholder="Reason for leaving (optional)"
              placeholderTextColor={gray[500]}
              style={styles.reasonInput}
              multiline
              maxLength={240}
            />
            {deleteError ? <Text style={styles.errorText}>{deleteError}</Text> : null}
            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalCancelBtn, deleting && styles.disabledBtn]}
                disabled={deleting}
                onPress={() => setDeleteModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalConfirmBtn, deleting && styles.disabledBtn]}
                disabled={deleting}
                onPress={handleDeleteAccount}
              >
                <Text style={styles.modalConfirmText}>
                  {deleting ? 'Deleting...' : 'Delete'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray[50] },
  guestWrap: { flex: 1, padding: 20, gap: 16 },
  scrollContent: { padding: 20, paddingBottom: 120, gap: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  screenTitle: { fontSize: 24, fontWeight: '800', color: gray[900], letterSpacing: -0.5 },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
  },
  editPillText: { fontSize: 12.5, fontWeight: '700', color: gray[900] },
  card: {
    backgroundColor: gray.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 16,
    gap: 12,
  },
  guestTitle: { fontSize: 17, fontWeight: '700', color: gray[900] },
  guestBody: { fontSize: 13.5, lineHeight: 20, color: gray[600] },
  guestActions: { gap: 10, marginTop: 4 },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  profileMeta: { flex: 1, gap: 3 },
  userName: { fontSize: 18, fontWeight: '800', color: gray[900] },
  userEmail: { fontSize: 13, color: gray[600] },
  roleBadge: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
  },
  roleBadgeText: { fontSize: 11, fontWeight: '700', color: gray[800] },
  divider: { height: 1, backgroundColor: gray[200] },
  detailRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  detailLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailLabel: { fontSize: 13, color: gray[600], fontWeight: '500' },
  detailValue: { fontSize: 13.5, color: gray[900], fontWeight: '600' },
  phoneRight: { alignItems: 'flex-end', gap: 4 },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#DCFCE7',
  },
  verifiedText: { fontSize: 11, fontWeight: '700', color: '#15803D' },
  unverifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#FEF3C7',
  },
  unverifiedText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: gray[900] },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  navRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionNote: { fontSize: 12.5, lineHeight: 18, color: gray[600] },
  otpRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  otpInput: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    fontSize: 15,
    color: gray[900],
    letterSpacing: 3,
  },
  otpBtn: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBtnText: { color: gray.white, fontSize: 13.5, fontWeight: '700' },
  disabledBtn: { opacity: 0.55 },
  errorText: { fontSize: 12, color: '#B91C1C' },
  successText: { fontSize: 12, color: '#15803D', fontWeight: '600' },
  actionsCard: { gap: 10 },
  deleteBtn: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  deleteBtnText: { color: '#B91C1C', fontSize: 14, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: gray.white,
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: gray[900] },
  modalBody: { fontSize: 13.5, lineHeight: 20, color: gray[600] },
  reasonInput: {
    minHeight: 76,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    padding: 12,
    fontSize: 13.5,
    color: gray[900],
    textAlignVertical: 'top',
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontSize: 14, fontWeight: '700', color: gray[900] },
  modalConfirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#B91C1C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: { fontSize: 14, fontWeight: '700', color: gray.white },
});
