import { router, useLocalSearchParams } from 'expo-router';
import React, { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/Icon';
import { SearchField } from '../components/SearchField';
import { Header } from '../components/ui';
import { getDb, searchNotes } from '../lib/db';
import { useStore } from '../lib/store';
import { colors, fonts } from '../lib/theme';
import { plural } from '../lib/text';

export default function NotesPicker() {
  const { list: raw } = useLocalSearchParams<{ list?: string }>();
  const list = raw === 'avoidNotes' ? 'avoidNotes' : 'favNotes';
  const db = getDb();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const notes = useMemo(() => searchNotes(db, dq), [db, dq]);
  const selected = useStore((s) => s[list]);
  const other = useStore((s) => s[list === 'favNotes' ? 'avoidNotes' : 'favNotes']);
  const toggleNote = useStore((s) => s.toggleNote);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title={list === 'favNotes' ? 'Notes favorites' : 'Notes à éviter'}
        large={false}
        onClose={() => router.back()}
      />
      <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
        <SearchField value={q} onChange={setQ} placeholder="Vanille, rose, oud…" autoFocus />
      </View>
      <FlatList
        data={notes}
        keyExtractor={(n) => String(n.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={20}
        renderItem={({ item }) => {
          const on = selected.includes(item.name);
          const inOther = other.includes(item.name);
          return (
            <Pressable
              onPress={() => toggleNote(list, item.name)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}
            >
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.count}>
                  {plural(item.count, 'parfum', 'parfums')}
                  {inOther ? (list === 'favNotes' ? ' · actuellement à éviter' : ' · actuellement favorite') : ''}
                </Text>
              </View>
              <View
                style={[
                  styles.check,
                  on && {
                    backgroundColor: list === 'favNotes' ? colors.champagne : colors.nopeStrong,
                    borderColor: 'transparent',
                  },
                ]}
              >
                {on && <Icon name="check" size={14} color={colors.white} strokeWidth={2} />}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  dot: { width: 30, height: 30, borderRadius: 15, marginRight: 14 },
  name: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  count: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.faint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
