import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react-native';
import {
  pickElectricityBillDocument,
  pickImageFromCamera,
  pickImagesFromGallery,
  registerSensitiveDraftClear,
} from '@/src/lib/mediaPickers';
import {
  type ElectricityBillUploadResponse,
  uploadApi,
  UploadError,
  type UploadFile,
} from '@/src/lib/uploadClient';
import { gray } from '@/src/theme/colors';
import { PhotoSourceSelector } from './PhotoSourceSelector';

const TOKEN_VALIDITY_MS = 24 * 60 * 60 * 1000;

export interface ElectricityBillResult {
  electricityBillToken: string;
  expiresAt: string;
  verificationStatus: string;
  privacyNote: string;
}

interface Props {
  onVerificationChange?: (result: ElectricityBillResult | null) => void;
}

function isTokenExpired(expiresAt: string, uploadedAtMs: number): boolean {
  const parsedExpiry = Date.parse(expiresAt);
  if (!Number.isFinite(parsedExpiry)) return true;
  if (Date.now() >= parsedExpiry) return true;
  return Date.now() - uploadedAtMs >= TOKEN_VALIDITY_MS;
}

export const ElectricityBillPicker: React.FC<Props> = ({ onVerificationChange }) => {
  const [sourceVisible, setSourceVisible] = useState(false);
  const [selectedFile, setSelectedFile] = useState<UploadFile | null>(null);
  const [billResult, setBillResult] = useState<ElectricityBillUploadResponse | null>(null);
  const [uploadedAtMs, setUploadedAtMs] = useState<number>(0);
  const [expired, setExpired] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const onChangeRef = useRef(onVerificationChange);
  onChangeRef.current = onVerificationChange;

  const clearAll = useCallback(() => {
    requestSeqRef.current += 1;
    setSelectedFile(null);
    setBillResult(null);
    setUploadedAtMs(0);
    setExpired(false);
    setUploading(false);
    setError(null);
    onChangeRef.current?.(null);
  }, []);

  useEffect(() => {
    const unregister = registerSensitiveDraftClear(clearAll);
    return () => {
      unregister();
      requestSeqRef.current += 1;
    };
  }, [clearAll]);

  useEffect(() => {
    if (!billResult || expired) return;

    const checkExpiry = () => {
      if (isTokenExpired(billResult.expiresAt, uploadedAtMs)) {
        setBillResult(null);
        setExpired(true);
        onChangeRef.current?.(null);
      }
    };

    checkExpiry();
    const interval = setInterval(checkExpiry, 30000);
    return () => clearInterval(interval);
  }, [billResult, expired, uploadedAtMs]);

  const startUpload = async (file: UploadFile) => {
    const requestSeq = ++requestSeqRef.current;

    // Clear any previous token before uploading the replacement document.
    setBillResult(null);
    setUploadedAtMs(0);
    setExpired(false);
    setError(null);
    setSelectedFile(file);
    setUploading(true);
    onChangeRef.current?.(null);

    try {
      const response = await uploadApi.uploadElectricityBill(file);
      if (requestSeqRef.current !== requestSeq) return;

      const now = Date.now();
      if (isTokenExpired(response.expiresAt, now)) {
        setExpired(true);
        setError('Document token expired immediately. Please upload a fresh bill.');
        return;
      }

      setBillResult(response);
      setUploadedAtMs(now);
      onChangeRef.current?.({
        electricityBillToken: response.electricityBillToken,
        expiresAt: response.expiresAt,
        verificationStatus: response.verificationStatus,
        privacyNote: response.privacyNote,
      });
    } catch (err) {
      if (requestSeqRef.current !== requestSeq) return;
      setError(
        err instanceof UploadError
          ? err.message
          : 'Unable to upload electricity bill. Please retry.'
      );
    } finally {
      if (requestSeqRef.current === requestSeq) {
        setUploading(false);
      }
    }
  };

  const handleCamera = async () => {
    if (uploading) return;
    const seq = requestSeqRef.current;
    try {
      const outcome = await pickImageFromCamera();
      if (outcome.status !== 'success' || seq !== requestSeqRef.current) return;
      await startUpload(outcome.files[0]);
    } catch (err) {
      setError(
        err instanceof UploadError ? err.message : 'Unable to capture photo. Please try again.'
      );
    }
  };

  const handleGallery = async () => {
    if (uploading) return;
    const seq = requestSeqRef.current;
    try {
      const outcome = await pickImagesFromGallery({ allowsMultipleSelection: false });
      if (outcome.status !== 'success' || seq !== requestSeqRef.current) return;
      await startUpload(outcome.files[0]);
    } catch (err) {
      setError(
        err instanceof UploadError ? err.message : 'Unable to select image. Please try again.'
      );
    }
  };

  const handlePdfDocument = async () => {
    if (uploading) return;
    const seq = requestSeqRef.current;
    try {
      const outcome = await pickElectricityBillDocument();
      if (outcome.status !== 'success' || seq !== requestSeqRef.current) return;
      await startUpload(outcome.files[0]);
    } catch (err) {
      setError(
        err instanceof UploadError ? err.message : 'Unable to select document. Please try again.'
      );
    }
  };

  const isPdf = selectedFile?.mimeType === 'application/pdf';

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconWrap}>
          <ShieldCheck size={18} color={gray[900]} />
        </View>
        <View style={styles.headerTextCol}>
          <Text style={styles.heading}>Ownership verification</Text>
          <Text style={styles.supporting}>Upload a recent electricity bill for this property.</Text>
        </View>
      </View>

      <Text style={styles.formatInfo}>Supported formats: JPEG, PNG, WebP or PDF · Max 5 MB</Text>

      {selectedFile ? (
        <View style={styles.fileCard}>
          <View style={styles.fileIconBox}>
            {isPdf ? (
              <FileText size={18} color={gray[900]} />
            ) : (
              <ImageIcon size={18} color={gray[900]} />
            )}
          </View>
          <View style={styles.fileMetaCol}>
            <Text style={styles.fileName} numberOfLines={1}>
              {selectedFile.name}
            </Text>
            <Text style={styles.fileSub}>
              {isPdf ? 'PDF document' : 'Image document'} ·{' '}
              {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
            </Text>
          </View>
          <View style={styles.fileActions}>
            <Pressable
              onPress={() => !uploading && setSourceVisible(true)}
              disabled={uploading}
              accessibilityRole="button"
              accessibilityLabel="Replace electricity bill"
              style={[styles.smallBtn, uploading && styles.disabled]}
            >
              <Text style={styles.smallBtnText}>Replace</Text>
            </Pressable>
            <Pressable
              onPress={clearAll}
              disabled={uploading}
              accessibilityRole="button"
              accessibilityLabel="Remove electricity bill"
              style={[styles.iconRemoveBtn, uploading && styles.disabled]}
            >
              <Trash2 size={15} color={gray[700]} />
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          onPress={() => !uploading && setSourceVisible(true)}
          disabled={uploading}
          style={[styles.uploadBtn, uploading && styles.disabled]}
          accessibilityRole="button"
          accessibilityLabel="Upload Document"
        >
          <Upload size={16} color={gray.white} />
          <Text style={styles.uploadBtnText}>Upload Document</Text>
        </Pressable>
      )}

      {uploading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={gray[900]} />
          <Text style={styles.loadingText}>Uploading document securely…</Text>
        </View>
      ) : null}

      {billResult && !expired ? (
        <View style={styles.successBox}>
          <CheckCircle2 size={16} color={gray[900]} />
          <View style={styles.successTextCol}>
            <Text style={styles.successTitle}>Document submitted securely.</Text>
            <Text style={styles.privacyText}>{billResult.privacyNote}</Text>
          </View>
        </View>
      ) : (
        <Text style={styles.privacyText}>
          Your electricity bill will not be publicly displayed.
        </Text>
      )}

      {expired ? (
        <View style={styles.errorBox}>
          <AlertCircle size={15} color={gray[900]} />
          <View style={styles.errorTextCol}>
            <Text style={styles.errorText}>
              Your document token has expired (24-hour validity). Please re-upload a recent
              electricity bill.
            </Text>
            <Pressable
              onPress={() => setSourceVisible(true)}
              style={styles.retryLinkBtn}
              accessibilityRole="button"
            >
              <RefreshCw size={13} color={gray[900]} />
              <Text style={styles.retryLinkText}>Re-upload Document</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <AlertCircle size={15} color={gray[900]} />
          <View style={styles.errorTextCol}>
            <Text style={styles.errorText}>{error}</Text>
            {selectedFile && !uploading ? (
              <Pressable
                onPress={() => void startUpload(selectedFile)}
                style={styles.retryLinkBtn}
                accessibilityRole="button"
              >
                <RefreshCw size={13} color={gray[900]} />
                <Text style={styles.retryLinkText}>Retry Upload</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <PhotoSourceSelector
        visible={sourceVisible}
        title="Upload Electricity Bill"
        subtitle="Select camera, gallery, or a PDF file (max 5 MB)"
        allowDocument
        onSelectCamera={() => void handleCamera()}
        onSelectGallery={() => void handleGallery()}
        onSelectDocument={() => void handlePdfDocument()}
        onClose={() => setSourceVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: gray.white,
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  heading: {
    fontSize: 15,
    fontWeight: '700',
    color: gray[900],
  },
  supporting: {
    fontSize: 12.5,
    lineHeight: 18,
    color: gray[600],
  },
  formatInfo: {
    fontSize: 11.5,
    color: gray[500],
  },
  uploadBtn: {
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: gray[900],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  uploadBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: gray.white,
  },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray.white,
    padding: 10,
  },
  fileIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileMetaCol: {
    flex: 1,
    gap: 2,
  },
  fileName: {
    fontSize: 13,
    fontWeight: '600',
    color: gray[900],
  },
  fileSub: {
    fontSize: 11.5,
    color: gray[500],
  },
  fileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  smallBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: gray[900],
  },
  iconRemoveBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[700],
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[300],
    backgroundColor: gray.white,
    padding: 12,
  },
  successTextCol: {
    flex: 1,
    gap: 2,
  },
  successTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: gray[900],
  },
  privacyText: {
    fontSize: 12,
    lineHeight: 17,
    color: gray[600],
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gray[900],
    backgroundColor: gray[100],
    padding: 12,
  },
  errorTextCol: {
    flex: 1,
    gap: 6,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: gray[900],
  },
  retryLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  retryLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: gray[900],
    textDecorationLine: 'underline',
  },
  disabled: {
    opacity: 0.5,
  },
});
