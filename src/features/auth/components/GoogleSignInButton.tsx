import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { AuthButton } from './AuthButton';
import { gray } from '@/src/theme/colors';

interface Props {
  onPress: () => void;
}

export const GoogleSignInButton: React.FC<Props> = ({ onPress }) => (
  <AuthButton
    label="Continue with Google"
    variant="outline"
    onPress={onPress}
    leftAccessory={<Text style={styles.googleLetter}>G</Text>}
  />
);

const styles = StyleSheet.create({
  googleLetter: { color: gray[900], fontSize: 21, fontWeight: '800' },
});
