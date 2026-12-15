import { getSessionRevision } from '@/src/lib/tokenStorage';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, Camera, CheckCircle2, Mail, Phone, RefreshCw, User } from 'lucide-react-native';
import { authApi } from '../api/authApi';
import { AuthButton } from '../components/AuthButton';
import { AuthInput } from '../components/AuthInput';
import { ConfirmationModal } from '../components/profile/ConfirmationModal';
import type { UpdateProfileInput } from '../types';
import { validateName } from '../validation';
import { PhotoSourceSelector } from '@/src/components/media/PhotoSourceSelector';
import { PublicImage } from '@/src/components/media/PublicImage';
import { isGraphQLApiError, assertSessionRevision } from '@/src/lib/graphqlClient';
import { pickImageFromCamera, pickImagesFromGallery, registerSensitiveDraftClear } from '@/src/lib/mediaPickers';
import { uploadApi, UploadError, type UploadFile } from '@/src/lib/uploadClient';
import { useAuthStore } from '@/src/store/authStore';
import { gray } from '@/src/theme/colors';

export const EditProfileScreen: React.FC = () => {
  const user = useAuthStore(state => state.user);
  const refreshMe = useAuthStore(state => state.refreshMe);
  const setUser = useAuthStore(state => state.setUser);

  const [name, setName] = useState(user?.name ?? '');

  const [sourceModalVisible, setSourceModalVisible] = useState(false);
  const [selectedPhotoFile, setSelectedPhotoFile] = useState<UploadFile | null>(null);
  const [localPreviewUri, setLocalPreviewUri] = useState<string | null>(null);
  const [pendingUploadedUrl, setPendingUploadedUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoSuccess, setPhotoSuccess] = useState(false);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [discardModalVisible, setDiscardModalVisible] = useState(false);

  const photoSeqRef = useRef(0);
  const dirtyRef = useRef(false);
  useEffect(() => () => { photoSeqRef.current += 1; }, []);
  useEffect(() => registerSensitiveDraftClear(() => {
    photoSeqRef.current += 1;
    setPendingUploadedUrl(null);
    setSelectedPhotoFile(null);
    setLocalPreviewUri(null);
  }), []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      refreshMe()
        .then(freshUser => {
          if (!active || dirtyRef.current) return;
          setName(freshUser.name);
        })
        .catch(() => {
          // Retain current store values if offline.
        });
      return () => {
        active = false;
      };
    }, [refreshMe])
  );

  const persistPhotoUrl = async (imageUrl: string): Promise<boolean> => {
    const seq = photoSeqRef.current;
    const ownerId = user?.id;
    setSaving(true);
    setPhotoError(null);
    try {
      const revision = getSessionRevision();
      const updated = await authApi.updateProfile({ profilePictureUrl: imageUrl });
      if (seq !== photoSeqRef.current || useAuthStore.getState().user?.id !== ownerId) return false;
      assertSessionRevision(revision);
      setUser(updated, revision);
      setPendingUploadedUrl(null);
      setLocalPreviewUri(null);
      setSelectedPhotoFile(null);
      setPhotoSuccess(true);
      return true;
    } catch (err) {
      const message = isGraphQLApiError(err)
        ? err.errorCode === 'INTERNAL_ERROR'
          ? 'Photo uploaded, but saving your profile failed. Tap Retry save.'
          : err.message || 'Photo uploaded, but saving your profile failed.'
        : 'Photo uploaded, but saving your profile failed. Tap Retry save.';
      setPhotoError(message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const uploadSelectedPhoto = async (file: UploadFile) => {
    if (uploadingPhoto || saving) return;
    const seq = ++photoSeqRef.current;

    setSelectedPhotoFile(file);
    setLocalPreviewUri(file.uri);
    setPendingUploadedUrl(null);
    setPhotoError(null);
    setPhotoSuccess(false);
    setUploadingPhoto(true);

    let uploadedUrl: string;
    try {
      const result = await uploadApi.uploadProfilePhoto(file);
      if (photoSeqRef.current !== seq) return;
      uploadedUrl = result.imageUrl;
      setPendingUploadedUrl(uploadedUrl);
    } catch (err) {
      if (photoSeqRef.current !== seq) return;
      setPhotoError(
        err instanceof UploadError
          ? err.message
          : 'Unable to upload profile photo. Please retry.'
      );
      return;
    } finally {
      if (photoSeqRef.current === seq) {
        setUploadingPhoto(false);
      }
    }

    if (photoSeqRef.current === seq) {
      await persistPhotoUrl(uploadedUrl);
    }
  };

  const handlePickFromCamera = async () => {
    if (uploadingPhoto || saving) return;
    const seq = photoSeqRef.current;
    try {
      const outcome = await pickImageFromCamera();
      if (outcome.status !== 'success' || seq !== photoSeqRef.current) return;
      await uploadSelectedPhoto(outcome.files[0]);
    } catch (err) {
      setPhotoError(
        err instanceof UploadError ? err.message : 'Unable to capture photo. Please try again.'
      );
    }
  };

  const handlePickFromGallery = async () => {
    if (uploadingPhoto || saving) return;
    const seq = photoSeqRef.current;
    try {
      const outcome = await pickImagesFromGallery({ allowsMultipleSelection: false });
      if (outcome.status !== 'success' || seq !== photoSeqRef.current) return;
      await uploadSelectedPhoto(outcome.files[0]);
    } catch (err) {
      setPhotoError(
        err instanceof UploadError ? err.message : 'Unable to select photo. Please try again.'
      );
    }
  };

  const handleSave = async () => {
    if (saving || uploadingPhoto || !user) return;

    const trimmedName = name.trim();

    const validationError = validateName(trimmedName);
    if (validationError) {
      setError(validationError);
      return;
    }

    const input: UpdateProfileInput = {};
    if (trimmedName !== user.name) {
      input.name = trimmedName;
    }
    if (pendingUploadedUrl && pendingUploadedUrl !== (user.profilePictureUrl ?? '')) {
      input.profilePictureUrl = pendingUploadedUrl;
    }

    if (Object.keys(input).length === 0) {
      router.back();
      return;
    }

    setError('');
    setSaving(true);
    try {
      const revision = getSessionRevision();
      const updated = await authApi.updateProfile(input);
      assertSessionRevision(revision);
      setUser(updated, revision);
      setPendingUploadedUrl(null);
      setLocalPreviewUri(null);
      setSelectedPhotoFile(null);
      router.back();
    } catch (err) {
      if (isGraphQLApiError(err)) {
        if (err.errorCode === 'INTERNAL_ERROR') {
          setError('Could not save profile changes right now. Please try again.');
        } else {
          setError(err.message || 'Unable to update profile.');
        }
      } else {
        setError('Unable to update profile right now. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  const initials = (user?.name ?? 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? '')
    .join('');

  const avatarUri = localPreviewUri || pendingUploadedUrl || user?.profilePictureUrl;

  const handleBackPress = () => {
    if (dirtyRef.current && user && name.trim() !== user.name) {
      setDiscardModalVisible(true);
      return;
    }
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={handleBackPress} accessibilityLabel="Go back">
          <ArrowLeft size={20} color={gray[900]} />
        </Pressable>
        <Text style={styles.title}>Edit Profile</Text>
        <View style={styles.backSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.avatarSection}>
          <Pressable
            onPress={() => !uploadingPhoto && !saving && setSourceModalVisible(true)}
            disabled={uploadingPhoto || saving}
            style={styles.avatarPressable}
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
          >
            <PublicImage
              uri={avatarUri}
              width={88}
              height={88}
              borderRadius={44}
              variant="avatar"
              fallbackText={initials || 'U'}
              accessibilityLabel="Profile photo"
            />
            <View style={styles.cameraBadge}>
              {uploadingPhoto ? (
                <ActivityIndicator size="small" color={gray.white} />
              ) : (
                <Camera size={14} color={gray.white} />
              )}
            </View>
          </Pressable>

          <Pressable
            onPress={() => !uploadingPhoto && !saving && setSourceModalVisible(true)}
            disabled={uploadingPhoto || saving}
            style={[styles.changePhotoBtn, (uploadingPhoto || saving) && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
          >
            <Text style={styles.changePhotoText}>
              {uploadingPhoto ? 'Uploading photo…' : 'Change profile photo'}
            </Text>
          </Pressable>

          {photoSuccess ? (
            <View style={styles.photoStatusRow}>
              <CheckCircle2 size={14} color={gray[900]} />
              <Text style={styles.photoSuccessText}>Profile photo updated.</Text>
            </View>
          ) : null}

          {photoError ? (
            <View style={styles.photoErrorBox}>
              <Text style={styles.photoErrorText}>{photoError}</Text>
              {pendingUploadedUrl ? (
                <Pressable
                  onPress={() => void persistPhotoUrl(pendingUploadedUrl)}
                  disabled={saving}
                  style={styles.retryBtn}
                  accessibilityRole="button"
                >
                  <RefreshCw size={13} color={gray[900]} />
                  <Text style={styles.retryText}>Retry save</Text>
                </Pressable>
              ) : selectedPhotoFile ? (
                <Pressable
                  onPress={() => void uploadSelectedPhoto(selectedPhotoFile)}
                  disabled={uploadingPhoto}
                  style={styles.retryBtn}
                  accessibilityRole="button"
                >
                  <RefreshCw size={13} color={gray[900]} />
                  <Text style={styles.retryText}>Retry upload</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Full name</Text>
          <AuthInput
            value={name}
            onChangeText={value => { dirtyRef.current = true; setName(value); }}
            placeholder="Full name"
            icon={User}
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={handleSave}
          />
        </View>

        <View style={styles.readOnlyCard}>
          <View style={styles.readOnlyRow}>
            <Mail size={15} color={gray[500]} />
            <View style={styles.readOnlyCol}>
              <Text style={styles.readOnlyLabel}>Registered Email</Text>
              <Text style={styles.readOnlyValue}>{user?.email || '—'}</Text>
            </View>
          </View>
          <View style={styles.readOnlyDivider} />
          <View style={styles.readOnlyRow}>
            <Phone size={15} color={gray[500]} />
            <View style={styles.readOnlyCol}>
              <Text style={styles.readOnlyLabel}>Mobile Number</Text>
              <Text style={styles.readOnlyValue}>
                {user?.phone ? `${user.phone} (${user.phoneVerified ? 'Verified' : 'Unverified'})` : 'Not set'}
              </Text>
            </View>
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.saveWrap}>
          <AuthButton
            label={saving ? 'Saving...' : 'Save changes'}
            onPress={handleSave}
            disabled={saving || uploadingPhoto}
          />
        </View>
      </ScrollView>

      <PhotoSourceSelector
        visible={sourceModalVisible}
        title="Change Profile Photo"
        subtitle="JPEG, PNG or WebP · Max 5 MB"
        onSelectCamera={() => void handlePickFromCamera()}
        onSelectGallery={() => void handlePickFromGallery()}
        onClose={() => setSourceModalVisible(false)}
      />

      <ConfirmationModal
        visible={discardModalVisible}
        title="Discard unsaved changes?"
        body="You have unsaved edits to your profile name. Discard them and go back?"
        confirmLabel="Discard"
        onConfirm={() => {
          setDiscardModalVisible(false);
          router.back();
        }}
        onCancel={() => setDiscardModalVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray.white },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: gray[200],
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  backSpacer: { width: 38 },
  title: { fontSize: 17, fontWeight: '800', color: gray[900] },
  content: { padding: 20, gap: 18 },
  avatarSection: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  avatarPressable: {
    position: 'relative',
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: gray[900],
    borderWidth: 2,
    borderColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePhotoBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  changePhotoText: {
    fontSize: 13,
    fontWeight: '700',
    color: gray[900],
  },
  photoStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  photoSuccessText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[800],
  },
  photoErrorBox: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[100],
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  photoErrorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[900],
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  retryText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: gray[900],
    textDecorationLine: 'underline',
  },
  disabled: { opacity: 0.55 },
  fieldGroup: { gap: 6 },
  label: { fontSize: 12.5, fontWeight: '700', color: gray[700] },
  readOnlyCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  readOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  readOnlyCol: { flex: 1, gap: 2 },
  readOnlyLabel: { fontSize: 11, fontWeight: '600', color: gray[500] },
  readOnlyValue: { fontSize: 13.5, fontWeight: '600', color: gray[800] },
  readOnlyDivider: { height: 1, backgroundColor: gray[200], marginVertical: 4 },
  error: { fontSize: 12, fontWeight: '600', color: gray[900] },
  saveWrap: { marginTop: 8 },
});
