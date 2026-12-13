import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  type ImageResizeMode,
  type ImageStyle,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { ImageOff, User } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';
import { isMockMode } from '@/src/mocks/mockConfig';

type PublicImageVariant = 'avatar' | 'media';

interface Props {
  uri?: string | null;
  width?: number | `${number}%`;
  height?: number | `${number}%`;
  borderRadius?: number;
  resizeMode?: ImageResizeMode;
  variant?: PublicImageVariant;
  fallbackText?: string;
  accessibilityLabel?: string;
  containerStyle?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
}

const PRIVATE_DOCUMENT_PATH_PATTERN = /\/(?:api\/uploads\/electricity-bill|(?:media\/)?private-bills)(?:\/|$)/i;

function isSafeDisplayUri(rawUri?: string | null): rawUri is string {
  if (!rawUri) return false;
  const trimmed = rawUri.trim();
  if (!trimmed) return false;
  if (PRIVATE_DOCUMENT_PATH_PATTERN.test(trimmed)) return false;
  return /^(https?:\/\/|file:\/\/|content:\/\/|ph:\/\/|blob:)/i.test(trimmed);
}

export const PublicImage: React.FC<Props> = ({
  uri,
  width = 56,
  height = 56,
  borderRadius = 12,
  resizeMode = 'cover',
  variant = 'media',
  fallbackText,
  accessibilityLabel,
  containerStyle,
  imageStyle,
}) => {
  const safeUri = isSafeDisplayUri(uri) ? uri.trim() : null;
  const [loading, setLoading] = useState(Boolean(safeUri));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoading(Boolean(safeUri));
  }, [safeUri]);

  const boxStyle: ViewStyle = {
    width,
    height,
    borderRadius,
  };

  const renderFallback = () => {
    if (variant === 'avatar') {
      return (
        <View style={[styles.fallbackAvatar, boxStyle]}>
          {fallbackText ? (
            <Text style={styles.initialsText}>{fallbackText}</Text>
          ) : (
            <User size={22} color={gray.white} />
          )}
        </View>
      );
    }

    return (
      <View style={[styles.fallbackMedia, boxStyle]}>
        <ImageOff size={20} color={gray[500]} />
        {fallbackText ? <Text style={styles.fallbackLabel}>{fallbackText}</Text> : null}
      </View>
    );
  };

  if (!safeUri || failed) {
    return (
      <View
        style={[styles.container, boxStyle, containerStyle]}
        accessibilityLabel={accessibilityLabel}
      >
        {renderFallback()}
      </View>
    );
  }

  return (
    <View style={[styles.container, boxStyle, containerStyle]}>
      <Image
        source={
          isMockMode()
            ? require('../../mocks/mockImages').mockImageSource(safeUri)
            : { uri: safeUri }
        }
        resizeMode={resizeMode}
        accessibilityLabel={accessibilityLabel}
        style={[styles.image, { borderRadius }, imageStyle]}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setFailed(true);
        }}
      />
      {loading ? (
        <View style={[styles.loadingOverlay, { borderRadius }]} pointerEvents="none">
          <ActivityIndicator size="small" color={gray[700]} />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: gray[100],
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackAvatar: {
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    color: gray.white,
    fontSize: 18,
    fontWeight: '800',
  },
  fallbackMedia: {
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: 8,
  },
  fallbackLabel: {
    fontSize: 11,
    color: gray[500],
    textAlign: 'center',
  },
});
