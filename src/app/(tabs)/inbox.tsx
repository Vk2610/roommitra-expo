import { StyleSheet, Text, View } from 'react-native';
import { gray } from '@/src/theme/colors';

export default function InboxTabRoute() {
  return (
    <View style={styles.placeholder}>
      <Text style={styles.placeholderText}>Inbox & Visit Requests — Next Phase</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: { flex: 1, backgroundColor: gray[50], alignItems: 'center', justifyContent: 'center' },
  placeholderText: { fontSize: 15, fontWeight: '600', color: gray[700] },
});

