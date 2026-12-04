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
              size={tab.name === 'index' ? 30 : 23}
              color={color}
              strokeWidth={focused ? 1.6 : 1.2}
            />
            <Text style={[styles.label, { color }]}>{tab.label}</Text>
            <View style={[styles.mark, focused && { backgroundColor: colors.ink }]} />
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
    fontFamily: fonts.sansMedium,
    fontSize: 8.5,
    marginTop: 5,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  mark: {
    width: 16,
    height: 1.5,
    marginTop: 5,
    backgroundColor: 'transparent',
  },
});
