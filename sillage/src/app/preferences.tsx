import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Icon } from '../components/Icon';
import { NoteChip } from '../components/NoteChip';
import { OptionTiles, ToggleRow } from '../components/Option';
import { Radar } from '../components/Radar';
import { Header, PerfumeRow } from '../components/ui';
import { findNote, getDb, type Season, type Usage } from '../lib/db';
import { SCENTS } from '../lib/scents';
import { type Prefs, useStore } from '../lib/store';
import { colors, fonts } from '../lib/theme';

export default function Preferences() {
  const db = getDb();
  const { width } = useWindowDimensions();
  const s = useStore();

  const fetiches = Object.entries(s.statuses)
    .filter(([, e]) => e.s === 'fetiche')
    .map(([k]) => db.byKey.get(k))
    .filter((x): x is number => x !== undefined);

  const noteList = (list: 'favNotes' | 'avoidNotes') =>
    s[list]
      .map((n) => findNote(db, n))
      .filter((id) => id >= 0)
      .map((id) => (
        <NoteChip key={id} note={db.notes[id]} removable onPress={() => s.toggleNote(list, db.notes[id].name)} />
      ));

  const cycleScent = (id: string) => {
    if (s.scentLikes.includes(id))
      s.setPrefs({
        scentLikes: s.scentLikes.filter((x) => x !== id),
        scentDislikes: [...s.scentDislikes, id],
      });
    else if (s.scentDislikes.includes(id)) s.setPrefs({ scentDislikes: s.scentDislikes.filter((x) => x !== id) });
    else s.setPrefs({ scentLikes: [...s.scentLikes, id] });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Préférences" back />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 50 }}>
        <Section title="Profil olfactif" sub="Faites glisser les points pour l'ajuster.">
          <View
            style={{
              alignItems: 'center',
              backgroundColor: colors.card,
              borderRadius: 22,
              paddingVertical: 4,
            }}
          >
            <Radar
              values={s.radar}
              size={Math.min(width - 40, 360)}
              variant="light"
              onChange={(radar) => s.setPrefs({ radar })}
            />
          </View>
        </Section>

        <Section title="Notes favorites" action={() => router.push('/notes?list=favNotes')}>
          <View style={styles.wrap}>
            {s.favNotes.length ? noteList('favNotes') : <Empty text="Aucune note favorite." />}
          </View>
        </Section>

        <Section title="Notes à éviter" action={() => router.push('/notes?list=avoidNotes')}>
          <View style={styles.wrap}>
            {s.avoidNotes.length ? noteList('avoidNotes') : <Empty text="Aucune note à éviter." />}
          </View>
        </Section>

        <Section title="Changer d'esprit">
          <ToggleRow
            label="Sortir de ma zone de confort"
            sub="Découvrir propose des parfums différents de ce que vous aimez d'habitude."
            value={s.explore}
            onChange={(explore) => s.setPrefs({ explore })}
          />
        </Section>

        <Section title="Vous portez plutôt des parfums">
          <OptionTiles<Prefs['sex']>
            options={[
              { key: 'F', icon: 'female', label: 'Féminins' },
              { key: 'M', icon: 'male', label: 'Masculins' },
              { key: null, icon: 'unisex', label: 'Peu importe' },
            ]}
            value={s.sex}
            onChange={(sex) => s.setPrefs({ sex })}
          />
        </Section>

        <Section title="Saison">
          <OptionTiles<Prefs['season']>
            options={[
              { key: 'any', icon: 'none', label: 'Peu importe' },
              {
                key: 'froides' as Season,
                icon: 'snow',
                label: 'Saisons froides',
              },
              {
                key: 'chaudes' as Season,
                icon: 'sun',
                label: 'Saisons chaudes',
              },
            ]}
            value={s.season}
            onChange={(season) => s.setPrefs({ season })}
          />
        </Section>

        <Section title="Moment">
          <OptionTiles<Prefs['usage']>
            options={[
              { key: 'any', icon: 'allUsage', label: 'Peu importe' },
              {
                key: 'bureau' as Usage,
                icon: 'briefcase',
                label: 'Journée, bureau',
              },
              {
                key: 'sortir' as Usage,
                icon: 'glass',
                label: 'Soirées, sorties',
              },
            ]}
            value={s.usage}
            onChange={(usage) => s.setPrefs({ usage })}
          />
        </Section>

        <Section title="Critères spéciaux">
          <ToggleRow
            label="Ne sentir comme personne"
            sub="Moins de best-sellers, plus de pépites."
            value={s.unique}
            onChange={(unique) => s.setPrefs({ unique })}
          />
          <ToggleRow
            label="Tenir toute la journée"
            sub="Privilégier les parfums à bonne tenue."
            value={s.allDay}
            onChange={(allDay) => s.setPrefs({ allDay })}
          />
        </Section>

        <Section title="Odeurs appréciées" sub="Touchez une fois pour aimer, deux fois pour ne pas aimer.">
          <View style={styles.wrap}>
            {SCENTS.map((sc) => {
              const st = s.scentLikes.includes(sc.id) ? 'like' : s.scentDislikes.includes(sc.id) ? 'nope' : null;
              return (
                <Pressable
                  key={sc.id}
                  onPress={() => cycleScent(sc.id)}
                  style={[styles.scent, st === 'like' && styles.scentLike, st === 'nope' && styles.scentNope]}
                >
                  {st === 'like' && <Icon name="heartFill" size={13} color={colors.white} />}
                  {st === 'nope' && <Icon name="close" size={13} color={colors.nopeStrong} strokeWidth={2} />}
                  <Text
                    style={[
                      styles.scentText,
                      st === 'like' && { color: colors.white },
                      st === 'nope' && { color: colors.nopeStrong },
                    ]}
                  >
                    {sc.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="Maisons suivies">
          <View style={styles.wrap}>
            {s.followed.length ? (
              s.followed.map((name) => {
                const b = db.brands.find((x) => x.name === name);
                return (
                  <Pressable key={name} style={styles.scent} onPress={() => b && router.push(`/marque/${b.id}`)}>
                    <Text style={styles.scentText}>{name}</Text>
                    <Pressable
                      hitSlop={8}
                      onPress={() => s.toggleFollow(name)}
                      accessibilityLabel={`Ne plus suivre ${name}`}
                    >
                      <Icon name="close" size={12} color={colors.muted} />
                    </Pressable>
                  </Pressable>
                );
              })
            ) : (
              <Empty text="Suivez une maison depuis sa page pour la retrouver ici." />
            )}
          </View>
        </Section>

        <Section title="Parfums fétiches" action={() => router.push('/ajouter?mode=fetiche')}>
          {fetiches.length ? (
            fetiches.map((id) => <PerfumeRow key={id} p={db.perfumes[id]} compact />)
          ) : (
            <Empty text="Aucun parfum fétiche." />
          )}
        </Section>
      </ScrollView>
    </View>
  );
}

function Section({
  title,
  sub,
  action,
  children,
}: {
  title: string;
  sub?: string;
  action?: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={{ marginTop: 28 }}>
      <View style={styles.sectionHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{title}</Text>
          {sub ? <Text style={styles.sectionSub}>{sub}</Text> : null}
        </View>
        {action && (
          <Pressable onPress={action} hitSlop={10} style={styles.add} accessibilityLabel={`Ajouter : ${title}`}>
            <Icon name="plus" size={15} color={colors.champagne} strokeWidth={1.8} />
            <Text style={styles.addText}>Ajouter</Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

const styles = StyleSheet.create({
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  sectionTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.ink },
  sectionSub: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.muted,
    marginTop: 4,
  },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addText: {
    fontFamily: fonts.sansMedium,
    fontSize: 13.5,
    color: colors.champagne,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  scent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  scentLike: { backgroundColor: colors.ink, borderColor: colors.ink },
  scentNope: { backgroundColor: colors.nope, borderColor: colors.nope },
  scentText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
});
