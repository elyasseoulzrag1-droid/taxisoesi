import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '../../components/Icon';
import { FadeIn, Tap } from '../../components/motion';
import { PerfumeArt } from '../../components/PerfumeArt';
import { ActionSheet } from '../../components/Sheet';
import { Shelf, type ShelfGroup } from '../../components/Shelf';
import { Chips, EmptyState, Header, PerfumeRow, PrimaryButton, RoundIcon } from '../../components/ui';
import { getDb, type Perfume, traitsOf } from '../../lib/db';
import { type ShelfSort, type Status, statusLabel, useStore } from '../../lib/store';
import { colors, fonts, gutter, radius, softShadow } from '../../lib/theme';
import { confirmAction, haptic } from '../../lib/util';

type Tab = 'owned' | Status;

const TABS: { key: Tab; label: string }[] = [
  { key: 'owned', label: 'Mon étagère' },
  { key: 'fetiche', label: 'Fétiches' },
  { key: 'aime', label: "J'aime" },
  { key: 'tester', label: 'À tester' },
  { key: 'bof', label: 'Bof' },
];

const SORTS: { key: ShelfSort; label: string }[] = [
  { key: 'recent', label: 'Récents' },
  { key: 'family', label: 'Familles' },
  { key: 'house', label: 'Maisons' },
  { key: 'season', label: 'Saisons' },
];

const SEASON_LABEL: Record<string, string> = {
  chaudes: 'Beaux jours',
  froides: 'Saison froide',
  toutes: "Toute l'année",
};

const EMPTY: Record<Tab, { icon: IconName; title: string; text: string }> = {
  owned: {
    icon: 'wardrobe',
    title: 'Votre étagère vous attend',
    text: 'Posez-y les flacons que vous possédez : ils affinent vos recommandations et révèlent votre style.',
  },
  tester: {
    icon: 'bookmark',
    title: 'Rien à tester pour le moment',
    text: 'Glissez une carte vers le haut dans Découvrir pour la garder ici.',
  },
  aime: {
    icon: 'heart',
    title: 'Pas encore de coup de cœur',
    text: 'Glissez à droite les parfums qui vous attirent.',
  },
  fetiche: {
    icon: 'star',
    title: 'Aucun fétiche',
    text: 'Vos parfums signature, ceux qui comptent le plus pour vous.',
  },
  bof: {
    icon: 'frown',
    title: 'Rien ici',
    text: 'Les parfums écartés apparaîtront ici.',
  },
};

function groupShelf(db: ReturnType<typeof getDb>, items: Perfume[], sort: ShelfSort): ShelfGroup[] {
  if (sort === 'recent') return [{ key: 'all', items }];
  const map = new Map<string, Perfume[]>();
  for (const p of items) {
    const k =
      sort === 'family' ? (p.family ?? 'Autres') : sort === 'house' ? p.brand : SEASON_LABEL[traitsOf(db, p).season];
    const list = map.get(k);
    if (list) list.push(p);
    else map.set(k, [p]);
  }
  const order = sort === 'season' ? Object.values(SEASON_LABEL) : null;
  return [...map.entries()]
    .sort((a, b) =>
      order ? order.indexOf(a[0]) - order.indexOf(b[0]) : b[1].length - a[1].length || a[0].localeCompare(b[0], 'fr'),
    )
    .map(([label, list]) => ({ key: label, label, items: list }));
}

export default function Bibliotheque() {
  const db = getDb();
  const [tab, setTab] = useState<Tab>('owned');
  const statuses = useStore((s) => s.statuses);
  const owned = useStore((s) => s.owned);
  const signature = useStore((s) => s.signature);
  const sort = useStore((s) => s.shelfSort);
  const [menu, setMenu] = useState<Perfume | null>(null);

  const lists = useMemo(() => {
    const out: Record<Tab, { id: number; at: number }[]> = {
      owned: [],
      tester: [],
      aime: [],
      fetiche: [],
      bof: [],
    };
    for (const [key, at] of Object.entries(owned)) {
      const id = db.byKey.get(key);
      if (id !== undefined) out.owned.push({ id, at });
    }
    for (const [key, e] of Object.entries(statuses)) {
      const id = db.byKey.get(key);
      if (id !== undefined) out[e.s].push({ id, at: e.at });
    }
    for (const k of Object.keys(out) as Tab[]) out[k].sort((a, b) => b.at - a.at);
    return out;
  }, [db, statuses, owned]);

  const fetiches = useMemo(
    () =>
      new Set(
        Object.entries(statuses)
          .filter(([, e]) => e.s === 'fetiche')
          .map(([k]) => k),
      ),
    [statuses],
  );
  const shelfItems = useMemo(() => lists.owned.map((x) => db.perfumes[x.id]), [db, lists]);
  const groups = useMemo(() => groupShelf(db, shelfItems, sort), [db, shelfItems, sort]);
  const houses = useMemo(() => new Set(shelfItems.map((p) => p.brandId)).size, [shelfItems]);

  const options = TABS.map((t) => ({
    key: t.key,
    label: lists[t.key].length ? `${t.label} · ${lists[t.key].length}` : t.label,
  }));
  const data = lists[tab];

  const remove = useCallback(
    (id: number, from: Tab) => {
      const p = db.perfumes[id];
      const where = from === 'owned' ? 'de votre étagère' : `de « ${statusLabel(from as Status)} »`;
      confirmAction('Retirer ce parfum ?', `${p.name} sera retiré ${where}.`, 'Retirer', () => {
        if (from === 'owned') useStore.getState().toggleOwned(p.key);
        else useStore.getState().setStatus(p.key, null);
      });
    },
    [db],
  );

  const openPerfume = useCallback((p: Perfume) => router.push(`/parfum/${p.id}`), []);
  const onLongPress = useCallback((p: Perfume) => {
    haptic('medium');
    setMenu(p);
  }, []);

  const subtitle =
    shelfItems.length > 0
      ? `${shelfItems.length} flacon${shelfItems.length > 1 ? 's' : ''} · ${houses} maison${houses > 1 ? 's' : ''}`
      : 'Vos flacons, vos avis, vos envies';

  return (
    <View style={styles.screen}>
      <Header
        title="Collection"
        subtitle={subtitle}
        right={<RoundIcon icon="plus" onPress={() => router.push(`/ajouter?mode=${tab}`)} label="Ajouter un parfum" />}
      />
      <View style={styles.tabs}>
        <Chips options={options} value={tab} onChange={setTab} />
      </View>

      {tab === 'owned' ? (
        shelfItems.length === 0 ? (
          <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
            <Shelf groups={[]} onOpen={openPerfume} onAdd={() => router.push('/ajouter?mode=owned')} />
            <EmptyState
              {...EMPTY.owned}
              action={
                <PrimaryButton
                  label="Ajouter mes flacons"
                  icon="plus"
                  onPress={() => router.push('/ajouter?mode=owned')}
                  style={{ marginTop: 22 }}
                />
              }
            />
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
            <View style={styles.sortRow}>
              {SORTS.map((s) => (
                <Tap
                  key={s.key}
                  onPress={() => useStore.getState().setShelfSort(s.key)}
                  scaleTo={0.94}
                  style={[styles.sort, sort === s.key && styles.sortActive]}
                >
                  <Text style={[styles.sortText, sort === s.key && styles.sortTextActive]}>{s.label}</Text>
                </Tap>
              ))}
            </View>
            <Shelf
              key={sort}
              groups={groups}
              onOpen={openPerfume}
              onLongPress={onLongPress}
              onAdd={() => router.push('/ajouter?mode=owned')}
              fetiches={fetiches}
              signatureKey={signature}
            />
            <Text style={styles.tip}>
              Appui long sur un flacon pour le ranger, le mettre en signature ou le retirer.
            </Text>

            <FadeIn delay={120} style={styles.tools}>
              <ToolCard
                icon="wardrobe"
                title="Analyse de mon dressing"
                text="Familles, saisons, moments et ce qui manque"
                onPress={() => router.push('/dressing')}
              />
              <ToolCard
                icon="layers"
                title="Associer mes flacons"
                text="Les meilleurs duos à superposer"
                onPress={() => router.push('/layering')}
              />
            </FadeIn>
          </ScrollView>
        )
      ) : (
        <FlatList
          data={data}
          keyExtractor={(x) => String(x.id)}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingBottom: 24,
            paddingTop: 4,
            flexGrow: 1,
          }}
          initialNumToRender={8}
          windowSize={7}
          renderItem={({ item, index }) => {
            const row = (
              <PerfumeRow
                p={db.perfumes[item.id]}
                right={
                  <Tap
                    hitSlop={12}
                    onPress={() => remove(item.id, tab)}
                    style={styles.remove}
                    accessibilityLabel="Retirer"
                    scaleTo={0.85}
                  >
                    <Icon name="close" size={15} color={colors.muted} strokeWidth={1.8} />
                  </Tap>
                }
              />
            );
            return index < 8 ? <FadeIn delay={index * 40}>{row}</FadeIn> : row;
          }}
          ListEmptyComponent={
            <EmptyState
              {...EMPTY[tab]}
              action={
                tab === 'fetiche' ? (
                  <PrimaryButton
                    label="Ajouter un fétiche"
                    onPress={() => router.push(`/ajouter?mode=${tab}`)}
                    style={{ marginTop: 22 }}
                  />
                ) : (
                  <PrimaryButton label="Découvrir" onPress={() => router.navigate('/')} style={{ marginTop: 22 }} />
                )
              }
            />
          }
        />
      )}

      <ActionSheet
        visible={menu !== null}
        onClose={() => setMenu(null)}
        header={
          menu ? (
            <View style={styles.sheetHead}>
              <View style={styles.sheetArt}>
                <PerfumeArt perfume={menu} size={64} photoSize={76} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetName} numberOfLines={2}>
                  {menu.name}
                </Text>
                <Text style={styles.sheetBrand}>{menu.brand}</Text>
              </View>
            </View>
          ) : null
        }
        options={
          menu
            ? [
                {
                  label: 'Voir la fiche',
                  icon: 'chevron',
                  onPress: () => router.push(`/parfum/${menu.id}`),
                },
                signature === menu.key
                  ? {
                      label: 'Ne plus en faire ma signature',
                      icon: 'sparkle',
                      onPress: () => useStore.getState().setSignature(null),
                    }
                  : {
                      label: 'En faire mon parfum signature',
                      icon: 'sparkle',
                      onPress: () => useStore.getState().setSignature(menu.key),
                    },
                fetiches.has(menu.key)
                  ? {
                      label: 'Retirer des fétiches',
                      icon: 'star',
                      onPress: () => useStore.getState().setStatus(menu.key, null),
                    }
                  : {
                      label: 'Marquer comme fétiche',
                      icon: 'starFill',
                      onPress: () => useStore.getState().setStatus(menu.key, 'fetiche'),
                    },
                {
                  label: 'Trouver un dupe',
                  icon: 'dupe',
                  onPress: () => router.push(`/dupes?id=${menu.id}`),
                },
                {
                  label: "Retirer de l'étagère",
                  icon: 'close',
                  danger: true,
                  onPress: () => useStore.getState().toggleOwned(menu.key),
                },
              ]
            : []
        }
      />
    </View>
  );
}

function ToolCard({
  icon,
  title,
  text,
  onPress,
}: {
  icon: IconName;
  title: string;
  text: string;
  onPress: () => void;
}) {
  return (
    <Tap onPress={onPress} style={styles.tool} scaleTo={0.98}>
      <View style={styles.toolIcon}>
        <Icon name={icon} size={22} color={colors.champagne} strokeWidth={1.5} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.toolTitle}>{title}</Text>
        <Text style={styles.toolText}>{text}</Text>
      </View>
      <Icon name="chevron" size={16} color={colors.faint} strokeWidth={1.8} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  tabs: { paddingTop: 4, paddingBottom: 12 },
  sortRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: gutter,
    marginBottom: 12,
  },
  sort: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  sortActive: { backgroundColor: colors.accentSoft },
  sortText: { fontFamily: fonts.sans, fontSize: 13.5, color: colors.muted },
  sortTextActive: { color: '#636363', fontFamily: fonts.sansMedium },
  tip: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 12,
    paddingHorizontal: 36,
  },
  tools: { paddingHorizontal: gutter, marginTop: 22, gap: 10 },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 16,
    ...softShadow,
  },
  toolIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolTitle: { fontFamily: fonts.display, fontSize: 17, color: colors.ink },
  toolText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  remove: {
    alignSelf: 'flex-start',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    padding: 10,
  },
  sheetArt: {
    width: 64,
    height: 76,
    borderRadius: 12,
    backgroundColor: '#F2F2F2',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sheetName: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  sheetBrand: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.muted,
    textTransform: 'uppercase',
    marginTop: 3,
  },
});
