import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Heart,
  HelpCircle,
  Info,
  LogOut,
  MessageSquare,
  Phone,
  Settings,
  Share2,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react-native';
import { authApi } from '../api/authApi';
import { AuthButton } from '../components/AuthButton';
import { ConfirmationModal } from '../components/profile/ConfirmationModal';
import { GuestProfileView } from '../components/profile/GuestProfileView';
import { ProfileMenuSection } from '../components/profile/ProfileMenuSection';
import { ProfileQuickStats } from '../components/profile/ProfileQuickStats';
import { normalizeIndianPhone, validateOtp } from '../validation';
import { PublicImage } from '@/src/components/media/PublicImage';
import { useMyMessesStore } from '@/src/features/mess/myMessesStore';
import { useMyListingsStore } from '@/src/features/rooms/myListingsStore';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { useFilterStore } from '@/src/store/filterStore';
import { gray } from '@/src/theme/colors';

const RATE_LIMIT_COOLDOWN_SECONDS = 30;

export const ProfileScreen: React.FC = () => {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const user = useAuthStore(state => state.user);
  const refreshMe = useAuthStore(state => state.refreshMe);
  const setUser = useAuthStore(state => state.setUser);
  const logout = useAuthStore(state => state.logout);

  const savedIds = useFilterStore(s => s.savedIds);
  const totalSavedCount = useFilterStore(s => s.totalSavedCount);
  const myListings = useMyListingsStore(s => s.listings);
  const myListingsOwner = useMyListingsStore(s => s.ownerSessionKey);
  const myMesses = useMyMessesStore(s => s.messes);
  const myMessesOwner = useMyMessesStore(s => s.ownerSessionKey);

  const [refreshing, setRefreshing] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
    }, [isAuthenticated, refreshMe])
  );

  const handleVerifyOtp = async () => {
    if (!user?.phone || otpLoading || otpCooldown > 0) return;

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
            err.message || 'Too many failed verification attempts. Please try again later.'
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

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      setLogoutModalVisible(false);
      router.replace('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: 'Find rooms, flats, PGs, and mess services on RoomMitra.',
      });
    } catch {
      // User dismissed share sheet.
    }
  };

  if (!isAuthenticated || !user) {
    return <GuestProfileView />;
  }

  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? '')
    .join('');

  const savedDisplayCount = String(Math.max(totalSavedCount, savedIds.length));
  const hasListingsData =
    (Boolean(user.id) && myListingsOwner === user.id) ||
    (Boolean(user.id) && myMessesOwner === user.id);
  const listingsDisplayCount = hasListingsData
    ? String(
        (myListingsOwner === user.id ? myListings.length : 0) +
          (myMessesOwner === user.id ? myMesses.length : 0)
      )
    : '—';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* A. Header */}
        <View style={styles.headerRow}>
          <Text style={styles.screenTitle}>My Profile</Text>
          <View style={styles.headerRight}>
            {refreshing ? <ActivityIndicator size="small" color={gray[700]} /> : null}
            <Pressable
              style={[styles.settingsBtn]}
              onPress={() => router.push('/settings')}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <View>
                <Settings size={18} color={gray[900]} />
              </View>
            </Pressable>
          </View>
        </View>

        {/* B. User Identity Card */}
        <View style={styles.card}>
          <View style={styles.profileTop}>
            <PublicImage
              uri={user.profilePictureUrl}
              width={64}
              height={64}
              borderRadius={32}
              variant="avatar"
              fallbackText={initials || 'U'}
              accessibilityLabel={`${user.name} avatar`}
            />
            <View style={styles.profileMeta}>
              <Text style={styles.userName} numberOfLines={1}>
                {user.name}
              </Text>
              <Text style={styles.userEmail} numberOfLines={1}>
                {user.email}
              </Text>
              <View style={styles.badgeRow}>
                {user.phone ? (
                  <View style={styles.phoneChip}>
                    <Phone size={11} color={gray[700]} />
                    <Text style={styles.phoneChipText}>{user.phone}</Text>
                  </View>
                ) : null}
                {user.phoneVerified ? (
                  <View style={styles.verifiedBadge}>
                    <CheckCircle2 size={12} color="#15803D" />
                    <Text style={styles.verifiedText}>Verified</Text>
                  </View>
                ) : (
                  <View style={styles.unverifiedBadge}>
                    <ShieldAlert size={12} color="#B45309" />
                    <Text style={styles.unverifiedText}>Unverified</Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          <AuthButton
            label="Edit Profile"
            variant="outline"
            onPress={() => router.push('/edit-profile')}
          />
        </View>

        {/* Phone Verification Inline Card (Preserved when phone is unverified) */}
        {!user.phoneVerified && user.phone ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Verify your phone number</Text>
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
                style={[styles.otpBtn, (otpLoading || otpCooldown > 0) && styles.disabledBtn]}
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

        {/* C. Quick-Access Statistics */}
        <ProfileQuickStats
          items={[
            {
              key: 'saved',
              value: savedDisplayCount,
              label: 'Saved',
              onPress: () => router.push('/wishlist'),
            },
            {
              key: 'listings',
              value: listingsDisplayCount,
              label: 'Listings',
              onPress: () => router.push('/list'),
            },
            {
              key: 'recent',
              value: '—',
              label: 'Recent',
              onPress: () => router.push('/recently-viewed'),
            },
          ]}
        />

        {/* D. Listing Management Card */}
        <View style={styles.card}>
          <Text style={styles.manageTitle}>Manage your listings</Text>
          <Text style={styles.manageBody}>
            View and update your published room and mess posts.
          </Text>
          <AuthButton label="Manage My Listings" onPress={() => router.push('/list')} />
        </View>

        {/* E. Your Account */}
        <ProfileMenuSection
          title="YOUR ACCOUNT"
          items={[
            {
              key: 'saved',
              label: 'Saved Listings',
              subtitle: 'Rooms and mess',
              icon: <Heart size={17} color={gray[800]} />,
              onPress: () => router.push('/wishlist'),
            },
            {
              key: 'recent',
              label: 'Recently Viewed',
              icon: <Clock size={17} color={gray[800]} />,
              onPress: () => router.push('/recently-viewed'),
            },
            {
              key: 'enquiries',
              label: 'My Enquiries',
              subtitle: 'Inbox chats and visit requests',
              icon: <MessageSquare size={17} color={gray[800]} />,
              onPress: () => router.push('/inbox'),
            },
            {
              key: 'visits',
              label: 'Scheduled Visits',
              icon: <Calendar size={17} color={gray[800]} />,
              onPress: () => router.push('/my-visits'),
            },
            {
              key: 'notifications',
              label: 'Notifications',
              icon: <Bell size={17} color={gray[800]} />,
              onPress: () => router.push('/notifications'),
            },
          ]}
        />

        {/* F. Preferences & Support */}
        <ProfileMenuSection
          title="PREFERENCES & SUPPORT"
          items={[
            {
              key: 'preferences',
              label: 'Preferences',
              icon: <SlidersHorizontal size={17} color={gray[800]} />,
              onPress: () => router.push('/settings'),
            },
            {
              key: 'privacy',
              label: 'Privacy & Security',
              icon: <Shield size={17} color={gray[800]} />,
              onPress: () => router.push('/privacy-security'),
            },
            {
              key: 'help',
              label: 'Help & Support',
              icon: <HelpCircle size={17} color={gray[800]} />,
              onPress: () => router.push('/help-support'),
            },
            {
              key: 'share',
              label: 'Share RoomMitra',
              icon: <Share2 size={17} color={gray[800]} />,
              onPress: () => void handleShare(),
            },
            {
              key: 'about',
              label: 'About RoomMitra',
              icon: <Info size={17} color={gray[800]} />,
              onPress: () => router.push('/about'),
            },
          ]}
        />

        {/* G. Logout */}
        <View style={styles.card}>
          <AuthButton
            label={loggingOut ? 'Logging out...' : 'Log Out'}
            variant="outline"
            disabled={loggingOut}
            onPress={() => setLogoutModalVisible(true)}
            leftAccessory={<LogOut size={17} color={gray[900]} />}
          />
        </View>

        <Text style={styles.footerTag}>RoomMitra · Made for better living</Text>
      </ScrollView>

      <ConfirmationModal
        visible={logoutModalVisible}
        title="Sign out of RoomMitra?"
        body="You will need to log in again to view your saved listings, visits, and messages."
        confirmLabel={loggingOut ? 'Logging out...' : 'Log Out'}
        loading={loggingOut}
        onConfirm={() => void handleConfirmLogout()}
        onCancel={() => setLogoutModalVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray[50] },
  scrollContent: { padding: 18, paddingBottom: 120, gap: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  screenTitle: { fontSize: 25, fontWeight: '800', color: gray[900], letterSpacing: -0.5 },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: gray.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 16,
    gap: 12,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  profileMeta: { flex: 1, gap: 3 },
  userName: { fontSize: 18, fontWeight: '800', color: gray[900] },
  userEmail: { fontSize: 13, color: gray[600] },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 },
  phoneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: gray[100],
  },
  phoneChipText: { fontSize: 11.5, fontWeight: '600', color: gray[700] },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#ECFDF5',
  },
  verifiedText: { fontSize: 11, fontWeight: '700', color: '#15803D' },
  unverifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#FEF3C7',
  },
  unverifiedText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  manageTitle: { fontSize: 17, fontWeight: '700', color: gray[900] },
  manageBody: { fontSize: 13, lineHeight: 19, color: gray[600] },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: gray[900] },
  sectionNote: { fontSize: 12.5, lineHeight: 18, color: gray[600] },
  otpRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  otpInput: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 3,
    color: gray[900],
  },
  otpBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBtnText: { color: gray.white, fontSize: 13.5, fontWeight: '700' },
  disabledBtn: { opacity: 0.5 },
  errorText: { fontSize: 12.5, fontWeight: '600', color: '#B91C1C' },
  successText: { fontSize: 12.5, fontWeight: '600', color: '#15803D' },
  footerTag: {
    textAlign: 'center',
    fontSize: 12,
    color: gray[500],
    marginTop: 4,
  },
});
