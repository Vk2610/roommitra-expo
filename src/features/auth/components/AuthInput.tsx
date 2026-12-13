import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { gray } from '@/src/theme/colors';

interface Props {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  icon: LucideIcon;
  prefixText?: string;
  secureTextEntry?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  returnKeyType?: TextInputProps['returnKeyType'];
  maxLength?: number;
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
}

export const AuthInput: React.FC<Props> = ({
  label,
  value,
  onChangeText,
  placeholder,
  icon: Icon,
  prefixText,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'none',
  returnKeyType = 'next',
  maxLength,
  onSubmitEditing,
}) => {
  const [passwordVisible, setPasswordVisible] = useState(false);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.field}>
        <Icon size={17} color={gray[400]} />
        {prefixText ? (
          <View style={styles.prefixWrap}>
            <Text style={styles.prefixText}>{prefixText}</Text>
            <View style={styles.prefixDivider} />
          </View>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={gray[400]}
          style={styles.input}
          secureTextEntry={secureTextEntry && !passwordVisible}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          returnKeyType={returnKeyType}
          maxLength={maxLength}
          onSubmitEditing={onSubmitEditing}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setPasswordVisible(visible => !visible)}
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
            hitSlop={8}
          >
            {passwordVisible ? (
              <EyeOff size={17} color={gray[500]} />
            ) : (
              <Eye size={17} color={gray[500]} />
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: 7,
  },
  label: {
    color: gray[900],
    fontSize: 13,
    fontWeight: '700',
  },
  field: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: gray[200],
    backgroundColor: gray[50],
  },
  prefixWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  prefixText: {
    color: gray[900],
    fontSize: 14,
    fontWeight: '600',
  },
  prefixDivider: {
    width: 1,
    height: 18,
    backgroundColor: gray[200],
  },
  input: {
    flex: 1,
    height: '100%',
    color: gray[900],
    fontSize: 14,
  },
});
