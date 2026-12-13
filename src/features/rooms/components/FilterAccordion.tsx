import React from 'react';
import { LayoutAnimation, Platform, Pressable, StyleSheet, Text, UIManager, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  try {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  } catch {
    // No-op on New Architecture / Bridgeless where LayoutAnimation works natively.
  }
}

interface Props {
  title: string;
  summary: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

export const FilterAccordion: React.FC<Props> = ({
  title,
  summary,
  expanded,
  onToggle,
  children,
}) => {
  const handlePress = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onToggle();
  };

  return (
    <View style={styles.container}>
      <Pressable
        onPress={handlePress}
        style={styles.headerRow}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${title}, ${summary}`}
      >
        <Text style={styles.title}>{title}</Text>
        <View style={styles.rightGroup}>
          <Text style={styles.summary} numberOfLines={1}>
            {summary}
          </Text>
          {expanded ? (
            <Minus size={18} color="#171717" strokeWidth={2} />
          ) : (
            <Plus size={18} color="#171717" strokeWidth={2} />
          )}
        </View>
      </Pressable>

      {expanded ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    borderBottomColor: '#EAEAEA',
  },
  headerRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 14,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#171717',
    flexShrink: 1,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  summary: {
    fontSize: 13,
    fontWeight: '500',
    color: '#737373',
    maxWidth: 140,
  },
  body: {
    paddingBottom: 20,
  },
});
