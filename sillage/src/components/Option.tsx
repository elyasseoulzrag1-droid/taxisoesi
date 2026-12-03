import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { colors, fonts } from '../lib/theme';
import { Icon, type IconName } from './Icon';

/** Choix unique en ligne (questionnaire, preferences). */
export function OptionRow({ icon, label, sub, active, onPress }: { icon?: IconName; label: string; sub?: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, active && styles.rowActive, pressed && { opacity: 0.85 }]} accessibilityState={{ selected: active }}>
      {icon ? <Icon name={icon} size={24} color={active ? colors.white : colors.ink} strokeWidth={1.3} /> : null}
      <View style={{ flex: 1, marginLeft: icon ? 14 : 0 }}>
        <Text style={[styles.label, active && { color: colors.white }]}>{label}</Text>
        {sub ? <Text style={[styles.sub, active && { color: '#BDBDBD' }]}>{sub}</Text> : null}
      </View>
      <View style={[styles.radio, active && { borderColor: colors.white }]}>{active && <View style={styles.radioDot} />}</View>
    </Pressable>
  );
}

/** Grille de choix avec icone (saison, moment, sexe). */
export function OptionTiles<T>({ options, value, onChange }: { options: { key: T; icon: IconName; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.tiles}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable key={o.label} onPress={() => onChange(o.key)} style={[styles.tile, active && styles.tileActive]} accessibilityState={{ selected: active }}>
            <Icon name={o.icon} size={30} color={active ? colors.white : colors.ink} strokeWidth={1.2} />
            <Text style={[styles.tileText, active && { color: colors.white }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleRow({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.toggle}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={styles.label}>{label}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.ink, false: '#D6D6D3' }} thumbColor={colors.white} ios_backgroundColor="#D6D6D3" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 18, paddingVertical: 16, marginBottom: 10 },
  rowActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  label: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  sub: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, marginTop: 3, lineHeight: 18 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.2, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.white },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, alignItems: 'center', backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, paddingVertical: 16, paddingHorizontal: 6 },
  tileActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  tileText: { fontFamily: fonts.sans, fontSize: 13, color: colors.ink, marginTop: 8, textAlign: 'center' },
  toggle: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 18, paddingVertical: 14, marginBottom: 10 },
});
