import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NoteInfo } from '../lib/db';
import { useStore } from '../lib/store';
import { colors, fonts } from '../lib/theme';
import { Icon } from './Icon';

/** Neutre -> favorite -> a eviter -> neutre. */
export function cycleNote(name: string): void {
  const s = useStore.getState();
  if (s.favNotes.includes(name) || s.avoidNotes.includes(name)) s.toggleNote('avoidNotes', name);
  else s.toggleNote('favNotes', name);
}

export function NoteChip({ note, onPress, removable }: { note: NoteInfo; onPress?: () => void; removable?: boolean }) {
  const state = useStore((s) => (s.favNotes.includes(note.name) ? 'fav' : s.avoidNotes.includes(note.name) ? 'avoid' : null));
  return (
    <Pressable
      onPress={onPress ?? (() => cycleNote(note.name))}
      style={({ pressed }) => [styles.chip, state === 'fav' && styles.fav, state === 'avoid' && styles.avoid, pressed && { opacity: 0.75 }]}
      accessibilityLabel={`${note.name}${state === 'fav' ? ', favorite' : state === 'avoid' ? ', à éviter' : ''}`}
    >
      {state === 'fav' && !removable ? (
        <Icon name="heartFill" size={13} color={colors.white} />
      ) : state === 'avoid' && !removable ? (
        <Icon name="close" size={13} color={colors.nopeStrong} strokeWidth={2} />
      ) : (
        <View style={[styles.dot, { backgroundColor: note.color }]} />
      )}
      <Text style={[styles.text, state === 'fav' && { color: colors.white }, state === 'avoid' && styles.avoidText]}>{note.name}</Text>
      {removable && <Icon name="close" size={12} color={state === 'fav' ? colors.white : state === 'avoid' ? colors.nopeStrong : colors.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  fav: { backgroundColor: colors.ink, borderColor: colors.ink },
  avoid: { backgroundColor: '#F7E1E1', borderColor: '#EBC2C2' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  avoidText: { color: colors.nopeStrong, textDecorationLine: 'line-through' },
});
