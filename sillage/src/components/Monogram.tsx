import React from 'react';
import { Text, View } from 'react-native';
import { colors, fonts } from '../lib/theme';
import { initials } from '../lib/text';

/** Monogramme de maison (pas de logo officiel). */
export function Monogram({ name, size = 72, dark }: { name: string; size?: number; dark?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1,
        borderColor: dark ? colors.ink : colors.line,
        backgroundColor: dark ? colors.ink : colors.card,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          fontFamily: fonts.display,
          fontSize: size * 0.32,
          color: dark ? colors.white : colors.champagne,
          letterSpacing: 1,
        }}
      >
        {initials(name)}
      </Text>
    </View>
  );
}
