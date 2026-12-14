import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';

const FAQS = [
  {
    q: 'How do I post a room?',
    a: 'Tap the center + List button in the bottom navigation bar and select Post a Room.',
  },
  {
    q: 'How do I post a mess listing?',
    a: 'Tap the center + List button and select Post a Mess, or open My Posts → Mess.',
  },
  {
    q: 'How do I schedule a room visit?',
    a: 'Open any room listing and tap Book Visit to choose a date and time slot.',
  },
];

export default function HelpSupportScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable style={[styles.backBtn]} onPress={() => router.back()} accessibilityRole="button">
          <View>
            <ArrowLeft size={18} color={gray[900]} />
          </View>
        </Pressable>
        <Text style={styles.title}>Help & Support</Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.heading}>How can we help?</Text>
          {FAQS.map((item, idx) => (
            <View key={item.q} style={[styles.faqItem, idx < FAQS.length - 1 && styles.faqBorder]}>
              <Text style={styles.question}>{item.q}</Text>
              <Text style={styles.answer}>{item.a}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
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
  card: {
    backgroundColor: gray.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: gray[200],
    padding: 16,
    gap: 10,
  },
  heading: { fontSize: 17, fontWeight: '700', color: gray[900] },
  faqItem: { paddingVertical: 10, gap: 4 },
  faqBorder: { borderBottomWidth: 1, borderBottomColor: gray[100] },
  question: { fontSize: 13.5, fontWeight: '700', color: gray[900] },
  answer: { fontSize: 12.5, lineHeight: 18, color: gray[600] },
});
