import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { FadeIn, Tap } from '../components/motion';
import { Icon } from '../components/Icon';
import { Header, PerfumeRow, PrimaryButton } from '../components/ui';
import { getDb } from '../lib/db';
import { useReco } from '../lib/hooks';
import {
  answer,
  EXAMPLES,
  isEmptyQuery,
  parseRequest,
  type SommelierQuery,
  type SommelierResult,
} from '../lib/sommelier';
import { colors, fonts, gutter, radius, softShadow } from '../lib/theme';

export default function SommelierScreen() {
  const db = getDb();
  const { scores } = useReco();
  const [text, setText] = useState('');
  const [asked, setAsked] = useState<string | null>(null);

  const res = useMemo<{
    q: SommelierQuery;
    list: SommelierResult[];
  } | null>(() => {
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
                <View style={styles.avatar}>
                  <Icon name="chat" size={18} color={colors.white} strokeWidth={1.6} />
                </View>
                <Text style={styles.bubbleText}>
                  Décrivez le parfum que vous cherchez, avec vos mots. Je m’occupe du reste.
                </Text>
              </View>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Ex. un parfum féminin, sensuel, gourmand, avec un sillage puissant"
                placeholderTextColor={colors.faint}
                multiline
                style={styles.input}
                onSubmitEditing={() => ask(text)}
                blurOnSubmit
                returnKeyType="search"
              />
              <PrimaryButton
                label="Trouver mon parfum"
                onPress={() => ask(text)}
                disabled={!text.trim()}
                style={{ marginTop: 12 }}
              />
            </View>

            {!res ? (
              <View style={styles.block}>
                <Text style={styles.label}>Exemples</Text>
                {EXAMPLES.map((e, i) => (
                  <FadeIn key={e} delay={i * 40}>
                    <Tap style={styles.example} onPress={() => ask(e)} scaleTo={0.98}>
                      <Text style={styles.exampleText}>« {e} »</Text>
                      <Icon name="chevron" size={15} color={colors.faint} strokeWidth={1.8} />
                    </Tap>
                  </FadeIn>
                ))}
                <Text style={styles.note}>
                  Le sommelier fonctionne sur votre téléphone, sans connexion. Il reconnaît les familles (boisé, floral,
                  gourmand…), plus de 290 notes, la saison, le moment, le sillage, la tenue, le budget, et les demandes
                  « comme tel parfum ». Vos goûts affinent le classement.
                </Text>
              </View>
            ) : (
              <View style={styles.block}>
                {res.q.chips.length > 0 ? (
                  <>
                    <Text style={styles.label}>J’ai compris</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {res.q.chips.map((c) => (
                        <View key={c} style={styles.chip}>
                          <Text style={styles.chipText}>{c}</Text>
                        </View>
                      ))}
                    </ScrollView>
                    <Text style={[styles.label, { marginTop: 22 }]}>
                      {res.list.length ? 'Mes propositions' : 'Aucun parfum ne correspond'}
                    </Text>
                    {res.list.length === 0 ? (
                      <Text style={styles.note}>Essayez d’assouplir un critère (budget, genre, note à éviter).</Text>
                    ) : null}
                  </>
                ) : (
                  <Text style={styles.note}>
                    Je n’ai reconnu aucun critère. Parlez-moi d’une famille (boisé, floral, frais…), d’une note
                    (vanille, rose, cuir…), d’une saison, d’un moment ou d’un parfum que vous aimez (« comme Libre »).
                  </Text>
                )}
              </View>
            )}
          </View>
        }
        renderItem={({ item, index }) => {
          const p = db.perfumes[item.id];
          const row = (
            <View style={styles.result}>
              <PerfumeRow p={p} note={item.why.length ? item.why.join(' · ') : undefined} />
            </View>
          );
          return index < 6 ? <FadeIn delay={index * 45}>{row}</FadeIn> : row;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.card,
    marginHorizontal: gutter,
    marginTop: 4,
    padding: 16,
  },
  bubble: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.champagne,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleText: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 16.5,
    lineHeight: 22,
    color: colors.ink,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 92,
    padding: 14,
    textAlignVertical: 'top',
    outlineStyle: 'none',
  } as object,
  block: { paddingHorizontal: gutter, paddingTop: 22 },
  label: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.inkSoft,
    marginBottom: 10,
  },
  example: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    padding: 14,
    marginBottom: 8,
    gap: 8,
    ...softShadow,
  },
  exampleText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 20,
    color: colors.ink,
  },
  note: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
    marginTop: 12,
  },
  chip: {
    backgroundColor: colors.ink,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.white },
  result: { paddingHorizontal: gutter },
});
