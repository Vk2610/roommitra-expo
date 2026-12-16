import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Eye, EyeOff, KeyRound, Trash2 } from 'lucide-react-native';
import { ProfileMenuSection } from '@/src/features/auth/components/profile/ProfileMenuSection';
import { isGraphQLApiError } from '@/src/lib/graphqlClient';
import { useAuthStore } from '@/src/store/authStore';
import { gray } from '@/src/theme/colors';

export default function PrivacySecurityScreen() {
  const user = useAuthStore(s => s.user);
  const deleteAccount = useAuthStore(s => s.deleteAccount);

  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const openDeleteModal = () => {
    setDeletePassword('');
    setShowDeletePassword(false);
    setDeleteReason('');
    setDeleteError('');
    setDeleteModalVisible(true);
  };

  const handleDeleteAccount = async () => {
    if (deleting) return;
    if (!deletePassword) {
      setDeleteError('Please enter your current password to confirm.');
      return;
    }

    setDeleteError('');
    setDeleting(true);
    try {
      const deleted = await deleteAccount(deletePassword, deleteReason.trim() || undefined);
      if (deleted) {
        setDeletePassword('');
        setDeleteModalVisible(false);
        if (!useAuthStore.getState().isAuthenticated) router.replace('/login');
      } else {
        setDeleteError('Could not process account deletion right now.');
      }
    } catch (err) {
      if (isGraphQLApiError(err)) {
        setDeleteError(
          err.errorCode === 'INTERNAL_ERROR'
            ? 'Something went wrong on our end. Please try again.'
            : err.message || 'Unable to delete account right now.'
        );
      } else {
        setDeleteError('Unable to delete account right now. Please try again.');
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} accessibilityRole="button">
          <View>
            <ArrowLeft size={18} color={gray[900]} />
          </View>
        </Pressable>
        <Text style={styles.title}>Privacy & Security</Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <ProfileMenuSection
          title="ACCOUNT SECURITY"
          items={[
            {
              key: 'password-reset',
              label: 'Reset Password',
              subtitle: 'Change password via 6-digit email OTP',
              icon: <KeyRound size={17} color={gray[800]} />,
              onPress: () =>
                router.push({
                  pathname: '/forgot-password',
                  params: user?.email ? { email: user.email } : {},
                }),
            },
          ]}
        />

        <ProfileMenuSection
          title="ACCOUNT DATA"
          items={[
            {
              key: 'delete-account',
              label: 'Delete Account',
              subtitle: 'Permanently delete your account and listings',
              icon: <Trash2 size={17} color="#B91C1C" />,
              danger: true,
              onPress: openDeleteModal,
            },
          ]}
        />
      </ScrollView>

      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setDeleteModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Permanently delete account?</Text>
            <Text style={styles.modalBody}>
              This will permanently remove your profile, hide your active room and mess listings,
              cancel pending visits, and sign you out of all devices. Enter your current password to
              confirm.
            </Text>

            <View style={styles.passwordWrap}>
              <TextInput
                value={deletePassword}
                onChangeText={text => {
                  setDeletePassword(text);
                  if (deleteError) setDeleteError('');
                }}
                placeholder="Current password"
                placeholderTextColor={gray[500]}
                style={styles.passwordInput}
                secureTextEntry={!showDeletePassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!deleting}
              />
              <Pressable
                style={styles.eyeBtn}
                onPress={() => setShowDeletePassword(prev => !prev)}
                accessibilityRole="button"
                accessibilityLabel={showDeletePassword ? 'Hide password' : 'Show password'}
              >
                {showDeletePassword ? (
                  <EyeOff size={17} color={gray[600]} />
                ) : (
                  <Eye size={17} color={gray[600]} />
                )}
              </Pressable>
            </View>

            <TextInput
              value={deleteReason}
              onChangeText={setDeleteReason}
              placeholder="Reason for leaving (optional)"
              placeholderTextColor={gray[500]}
              style={styles.reasonInput}
              multiline
              maxLength={240}
              editable={!deleting}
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
                style={[
                  styles.modalConfirmBtn,
                  (deleting || !deletePassword) && styles.disabledBtn,
                ]}
                disabled={deleting || !deletePassword}
                onPress={handleDeleteAccount}
              >
                <Text style={styles.modalConfirmText}>
                  {deleting ? 'Deleting...' : 'Delete Forever'}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray[50] },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: gray.white,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '700', color: gray[900] },
  spacer: { width: 38 },
  body: { padding: 18, gap: 16 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: gray.white,
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: gray[900] },
  modalBody: { fontSize: 13.5, lineHeight: 20, color: gray[600] },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingLeft: 12,
    paddingRight: 8,
    height: 46,
  },
  passwordInput: {
    flex: 1,
    fontSize: 13.5,
    color: gray[900],
    paddingVertical: 8,
  },
  eyeBtn: {
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reasonInput: {
    minHeight: 72,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    padding: 12,
    fontSize: 13.5,
    color: gray[900],
    textAlignVertical: 'top',
  },
  errorText: { fontSize: 12.5, fontWeight: '600', color: '#B91C1C' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontSize: 13.5, fontWeight: '700', color: gray[800] },
  modalConfirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#B91C1C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: { fontSize: 13.5, fontWeight: '700', color: gray.white },
  disabledBtn: { opacity: 0.55 },
});
