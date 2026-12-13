import React, { type ComponentRef, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { gray } from '@/src/theme/colors';

const OTP_LENGTH = 6;

interface Props {
  value: string;
  onChange: (otp: string) => void;
  disabled?: boolean;
}

export const OtpInput: React.FC<Props> = ({ value, onChange, disabled = false }) => {
  const inputRefs = useRef<Array<ComponentRef<typeof TextInput> | null>>([]);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const cells = Array.from({ length: OTP_LENGTH }, (_, idx) => value[idx] ?? '');

  const commitCells = (nextCells: string[]) => {
    onChange(nextCells.join('').slice(0, OTP_LENGTH));
  };

  const handleChangeText = (index: number, rawText: string) => {
    const digits = rawText.replace(/\D/g, '');
    const nextCells = [...cells];

    if (digits.length === 0) {
      nextCells[index] = '';
      commitCells(nextCells);
      return;
    }

    if (digits.length > 1) {
      const startIndex = digits.length >= OTP_LENGTH ? 0 : index;
      const sliced = digits.slice(0, OTP_LENGTH - startIndex).split('');
      sliced.forEach((digit, offset) => {
        nextCells[startIndex + offset] = digit;
      });
      commitCells(nextCells);

      const nextFocusIndex = startIndex + sliced.length;
      if (nextFocusIndex >= OTP_LENGTH) {
        inputRefs.current[OTP_LENGTH - 1]?.blur();
      } else {
        inputRefs.current[nextFocusIndex]?.focus();
      }
      return;
    }

    nextCells[index] = digits;
    commitCells(nextCells);

    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    } else {
      inputRefs.current[index]?.blur();
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key !== 'Backspace') return;

    if (!cells[index] && index > 0) {
      const nextCells = [...cells];
      nextCells[index - 1] = '';
      commitCells(nextCells);
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <View style={styles.row}>
      {cells.map((digit, index) => {
        const isFocused = focusedIndex === index;
        const isFilled = digit.length > 0;
        return (
          <TextInput
            key={index}
            ref={el => {
              inputRefs.current[index] = el;
            }}
            value={digit}
            onChangeText={text => handleChangeText(index, text)}
            onKeyPress={({ nativeEvent }) => handleKeyPress(index, nativeEvent.key)}
            onFocus={() => setFocusedIndex(index)}
            onBlur={() => setFocusedIndex(current => (current === index ? null : current))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            editable={!disabled}
            selectTextOnFocus
            accessibilityLabel={`OTP digit ${index + 1}`}
            style={[
              styles.box,
              isFilled && styles.boxFilled,
              isFocused && styles.boxFocused,
              disabled && styles.boxDisabled,
            ]}
          />
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  box: {
    flex: 1,
    height: 54,
    maxWidth: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: gray[200],
    backgroundColor: gray[50],
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: gray[900],
  },
  boxFilled: {
    borderColor: gray[400],
    backgroundColor: gray.white,
  },
  boxFocused: {
    borderColor: gray[900],
    backgroundColor: gray.white,
  },
  boxDisabled: {
    opacity: 0.6,
  },
});
