import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Header, PerfumeRow, PrimaryButton } from '../components/ui';
import { getDb } from '../lib/db';
import { useReco } from '../lib/hooks';
import { answer, EXAMPLES, isEmptyQuery, parseRequest, type SommelierQuery, type SommelierResult } from '../lib/sommelier';
import { colors, fonts } from '../lib/theme';

export default function SommelierScreen() {
  const db = getDb();
  const { scores } = useReco();
  const [text, setText] = useState('');
  const [asked, setAsked] = useState<string | null>(null);

  const res = useMemo<{ q: SommelierQuery; list: SommelierResult[] } | null>(() => {
    if (!asked) return null;
    const q = parseRequest(db, asked);
    return { q, list: isEmptyQuery(q) ? [] : answer(db, q, scores, 30) };
  }, [db, asked, scores]);

  const ask = (t: string) => {
    const v = t.trim();
    if (!v) return;
    setText(v);
    setAsked(v);
  };

  return (
    <View style={styles.screen}>
      <Header title="Sommelier" back />
      <FlatList
        data={res?.list ?? []}
        keyExtractor={(r) => String(r.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 40 }}
        initialNumToRender={6}
        ListHeaderComponent={
          <View>
            <View style={styles.hero}>
              <View style={styles.bubble}>
                <Icon name="chat" size={20} color={colors.champagne} />
                <Text style={styles.bubbleText}>Décrivez le parfum que vous cherchez, avec vos mots. Je m’occupe du reste.</Text>
              </View>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Ex. un parfum féminin, sensuel, gourmand, avec un sillage puissant"
                placeholderTextColor="#8A8A8A"
                multiline
                style={styles.input}
                onSubmitEditing={() => ask(text)}
                blurOnSubmit
                returnKeyType="search"
              />
              <PrimaryButton label="Trouver mon parfum" light onPress={() => ask(text)} disabled={!text.trim()} style={{ marginTop: 12 }} />
            </View>

            {!res ? (
              <View style={styles.block}>
                <Text style={styles.label}>EXEMPLES</Text>
                {EXAMPLES.map((e) => (
                  <Pressable key={e} style={({ pressed }) => [styles.example, pressed && { opacity: 0.7 }]} onPress={() => ask(e)}>
                    <Text style={styles.exampleText}>« {e} »</Text>
                    <Icon name="chevron" size={16} color={colors.faint} />
                  </Pressable>
                ))}
                <Text style={styles.note}>
                  Le sommelier fonctionne sur votre téléphone, sans connexion. Il reconnaît les familles (boisé, floral, gourmand…), plus de 290
                  notes, la saison, le moment, le sillage, la tenue, le budget, et les demandes « comme tel parfum ». Vos goûts affinent le
                  classement.
                </Text>
              </View>
            ) : (
              <View style={styles.block}>
                {res.q.chips.length > 0 ? (
                  <>
                    <Text style={styles.label}>J’AI COMPRIS</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {res.q.chips.map((c) => (
                        <View key={c} style={styles.chip}>
                          <Text style={styles.chipText}>{c}</Text>
                        </View>
                      ))}
                    </ScrollView>
                    <Text style={[styles.label, { marginTop: 22 }]}>
                      {res.list.length ? 'MES PROPOSITIONS' : 'AUCUN PARFUM NE CORRESPOND'}
                    </Text>
                    {res.list.length === 0 ? (
                      <Text style={styles.note}>Essayez d’assouplir un critère (budget, genre, note à éviter).</Text>
                    ) : null}
                  </>
                ) : (
                  <Text style={styles.note}>
                    Je n’ai reconnu aucun critère. Parlez-moi d’une famille (boisé, floral, frais…), d’une note (vanille, rose, cuir…), d’une
                    saison, d’un moment ou d’un parfum que vous aimez (« comme Libre »).
                  </Text>
                )}
              </View>
            )}
          </View>
        }
        renderItem={({ item, index }) => {
          const p = db.perfumes[item.id];
          return (
            <View style={styles.result}>
              <Text style={styles.rank}>{index + 1}</Text>
              <PerfumeRow p={p} compact />
              {item.why.length > 0 ? (
                <View style={styles.why}>
                  {item.why.map((w) => (
                    <Text key={w} style={styles.whyTag}>
                      {w}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  hero: { backgroundColor: colors.dark, padding: 18 },
  bubble: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 14 },
  bubbleText: { flex: 1, fontFamily: fonts.display, fontSize: 17, lineHeight: 20, color: colors.white },
  input: {
    backgroundColor: '#2B2B2B',
    color: colors.white,
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 86,
    padding: 14,
    textAlignVertical: 'top',
    outlineStyle: 'none',
  } as object,
  block: { paddingHorizontal: 16, paddingTop: 20 },
  label: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 2.2, color: colors.muted, marginBottom: 10 },
  example: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, padding: 14, marginBottom: 8, gap: 8 },
  exampleText: { flex: 1, fontFamily: fonts.sans, fontSize: 14.5, lineHeight: 20, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, color: colors.muted, marginTop: 12 },
  chip: { backgroundColor: colors.ink, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.white },
  result: { paddingHorizontal: 16 },
  rank: { position: 'absolute', zIndex: 2, left: 22, top: 6, fontFamily: fonts.sansMedium, fontSize: 12, color: colors.muted },
  why: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 10 },
  whyTag: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft, backgroundColor: colors.surface, paddingHorizontal: 8, paddingVertical: 4 },
});
