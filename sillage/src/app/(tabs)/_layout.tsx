import { Redirect } from 'expo-router';
import { type BottomTabBarProps, Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { useStore } from '../../lib/store';
import { colors } from '../../lib/theme';

const TABS: { name: string; icon: IconName; iconActive?: IconName; label: string }[] = [
  { name: 'bibliotheque', icon: 'library', label: 'Bibliothèque' },
  { name: 'recherche', icon: 'search', label: 'Rechercher' },
  { name: 'index', icon: 'fan', label: 'Découvrir' },
  { name: 'selection', icon: 'sparkle', label: 'Sélection' },
  { name: 'profil', icon: 'user', iconActive: 'userFill', label: 'Profil' },
];

function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes.map((route, i) => {
        const tab = TABS.find((t) => t.name === route.name);
        if (!tab) return null;
        const focused = state.index === i;
        const onPress = () => {
          const ev = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
        };
        if (tab.name === 'index') {
          return (
            <Pressable key={route.key} onPress={onPress} style={styles.item} accessibilityRole="button" accessibilityLabel={tab.label}>
              <View style={[styles.center, focused && styles.centerActive]}>
                <Icon name="fan" size={30} color={focused ? colors.white : colors.ink} strokeWidth={1.3} />
              </View>
            </Pressable>
          );
        }
        return (
          <Pressable key={route.key} onPress={onPress} style={styles.item} accessibilityRole="button" accessibilityLabel={tab.label}>
            <Icon name={focused && tab.iconActive ? tab.iconActive : tab.icon} size={28} strokeWidth={focused ? 2 : 1.3} />
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const onboarded = useStore((s) => s.onboarded);
  if (!onboarded) return <Redirect href="/onboarding" />;
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.surface } }}>
      <Tabs.Screen name="bibliotheque" />
      <Tabs.Screen name="recherche" />
      <Tabs.Screen name="index" />
      <Tabs.Screen name="selection" />
      <Tabs.Screen name="profil" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 54 },
  center: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  centerActive: { backgroundColor: colors.ink },
});
