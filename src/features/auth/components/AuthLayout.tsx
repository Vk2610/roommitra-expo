import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { gray } from '@/src/theme/colors';

interface Props {
  children: React.ReactNode;
  header?: React.ReactNode;
}

export const AuthLayout: React.FC<Props> = ({ children, header }) => {
  if (header) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollWithHeader}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {header}
            <View style={styles.headerBody}>{children}</View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.brand}>RoomMitra</Text>
          <View style={styles.body}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: gray.white },
  keyboard: { flex: 1 },
  scrollWithHeader: { flexGrow: 1 },
  headerBody: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 28 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 28 },
  brand: { color: gray[900], fontSize: 25, fontWeight: '800', letterSpacing: -0.8 },
  body: { flexGrow: 1 },
});
