import { Redirect } from 'expo-router';
import { type BottomTabBarProps, Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { Tap } from '../../components/motion';
import { SommelierBubble, SommelierComposer } from '../../components/SommelierBubble';
import { useStore } from '../../lib/store';
import { colors, fonts } from '../../lib/theme';

const TABS: {
  name: string;
  icon: IconName;
  iconActive?: IconName;
  label: string;
}[] = [
  { name: 'bibliotheque', icon: 'library', label: 'Collection' },
  { name: 'recherche', icon: 'search', label: 'Explorer' },
  { name: 'index', icon: 'fan', label: 'Découvrir' },
  { name: 'selection', icon: 'sparkle', label: 'Pour moi' },
  { name: 'profil', icon: 'user', iconActive: 'userFill', label: 'Profil' },
];

function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, i) => {
        const tab = TABS.find((t) => t.name === route.name);
        if (!tab) return null;
        const focused = state.index === i;
        const onPress = () => {
          const ev = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
        };
        if (tab.name === 'index') {
          return (
            <Tap
              key={route.key}
              onPress={onPress}
              scaleTo={0.9}
              style={styles.item}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
            >
              <View style={[styles.center, focused && styles.centerActive]}>
                <Icon name="fan" size={28} color={colors.white} strokeWidth={1.4} />
              </View>
            </Tap>
          );
        }
        const color = focused ? colors.ink : colors.muted;
        return (
          <Tap
            key={route.key}
            onPress={onPress}
            scaleTo={0.9}
            style={styles.item}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
          >
            <Icon
              name={focused && tab.iconActive ? tab.iconActive : tab.icon}
              size={24}
              color={color}
              strokeWidth={focused ? 1.9 : 1.4}
            />
            <Text style={[styles.label, { color }, focused && { fontFamily: fonts.sansMedium }]}>{tab.label}</Text>
            <View style={[styles.dot, focused && { backgroundColor: colors.champagne }]} />
          </Tap>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const onboarded = useStore((s) => s.onboarded);
  if (!onboarded) return <Redirect href="/onboarding" />;
  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen name="bibliotheque" />
        <Tabs.Screen name="recherche" />
        <Tabs.Screen name="index" />
        <Tabs.Screen name="selection" />
        <Tabs.Screen name="profil" />
      </Tabs>
      <SommelierBubble />
      <SommelierComposer />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 54 },
  label: {
    fontFamily: fonts.sans,
    fontSize: 10.5,
    marginTop: 3,
    letterSpacing: 0.2,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 3,
    backgroundColor: 'transparent',
  },
  center: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inkSoft,
    marginTop: -14,
    borderWidth: 4,
    borderColor: colors.card,
  },
  centerActive: { backgroundColor: colors.ink },
});
