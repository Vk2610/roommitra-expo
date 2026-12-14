import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Home, UtensilsCrossed, X } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';

export interface PostingTypeSheetProps {
  visible: boolean;
  onSelectRoom: () => void;
  onSelectMess: () => void;
  onClose: () => void;
}

export const PostingTypeSheet: React.FC<PostingTypeSheetProps> = ({
  visible,
  onSelectRoom,
  onSelectMess,
  onClose,
}) => {
  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <SafeAreaView edges={['bottom']} style={styles.safeInner}>
            <View style={styles.handle} />

            <View style={styles.header}>
              <View>
                <Text style={styles.title}>What would you like to post?</Text>
                <Text style={styles.subtitle}>Choose a listing type to continue</Text>
              </View>
              <Pressable
                style={[styles.closeBtn]}
                onPress={onClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close posting options"
              >
                <View>
                  <X size={16} color={gray[900]} />
                </View>
              </Pressable>
            </View>

            <View style={styles.optionsCol}>
              <Pressable
                style={[styles.optionCard]}
                onPress={onSelectRoom}
                accessibilityRole="button"
                accessibilityLabel="Post a Room"
              >
                <View style={styles.optionRow}>
                  <View style={styles.iconBox}>
                    <Home size={20} color={gray.white} />
                  </View>
                  <View style={styles.optionTextCol}>
                    <Text style={styles.optionTitle}>Post a Room</Text>
                    <Text style={styles.optionDesc}>
                      List a room, flat, or PG as Owner or Tenant
                    </Text>
                  </View>
                  <ChevronRight size={18} color={gray[500]} />
                </View>
              </Pressable>

              <Pressable
                style={[styles.optionCard]}
                onPress={onSelectMess}
                accessibilityRole="button"
                accessibilityLabel="Post a Mess"
              >
                <View style={styles.optionRow}>
                  <View style={styles.iconBox}>
                    <UtensilsCrossed size={20} color={gray.white} />
                  </View>
                  <View style={styles.optionTextCol}>
                    <Text style={styles.optionTitle}>Post a Mess</Text>
                    <Text style={styles.optionDesc}>
                      Publish a mess or tiffin service as Mess Owner
                    </Text>
                  </View>
                  <ChevronRight size={18} color={gray[500]} />
                </View>
              </Pressable>
            </View>
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.48)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: gray.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  safeInner: {
    paddingBottom: 18,
    gap: 16,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: gray[300],
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: gray[900],
  },
  subtitle: {
    fontSize: 12,
    color: gray[500],
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: gray[100],
    borderWidth: 1,
    borderColor: gray[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsCol: {
    gap: 10,
  },
  optionCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
    padding: 14,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: gray[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextCol: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: gray[900],
  },
  optionDesc: {
    fontSize: 12,
    color: gray[500],
  },
});
