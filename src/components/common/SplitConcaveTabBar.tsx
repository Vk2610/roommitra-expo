import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { gray } from '../../theme/colors';
import { brand } from '../../theme/brandVariables';
import { useAlertBannerStore } from '../../store/alertBannerStore';
import { HomeIcon, PlusIcon, SearchIcon, SendIcon, UserIcon } from './Icons';

const BAR_HEIGHT = 70;
const BUTTON_SIZE = 56;
const HORIZONTAL_MARGIN = 14;

interface Props {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  navigateToTab: (routeName: string) => void;
  onPressList: () => void;
}

function createPillPath(width: number) {
  const radius = BAR_HEIGHT / 2;
  const center = width / 2;
  const notchHalfWidth = Math.min(64, width * 0.18);
  const notchDepth = 33;
  const curveOffset = Math.min(22, notchHalfWidth * 0.4);

  return [
    `M ${radius} 0`,
    `H ${center - notchHalfWidth}`,
    `C ${center - notchHalfWidth + curveOffset} 0 ${center - notchHalfWidth + curveOffset} ${notchDepth} ${center} ${notchDepth}`,
    `C ${center + notchHalfWidth - curveOffset} ${notchDepth} ${center + notchHalfWidth - curveOffset} 0 ${center + notchHalfWidth} 0`,
    `H ${width - radius}`,
    `A ${radius} ${radius} 0 0 1 ${width} ${radius}`,
    `V ${BAR_HEIGHT - radius}`,
    `A ${radius} ${radius} 0 0 1 ${width - radius} ${BAR_HEIGHT}`,
    `H ${radius}`,
    `A ${radius} ${radius} 0 0 1 0 ${BAR_HEIGHT - radius}`,
    `V ${radius}`,
    `A ${radius} ${radius} 0 0 1 ${radius} 0`,
    'Z',
  ].join(' ');
}

export const SplitConcaveTabBar: React.FC<Props> = ({ state, navigateToTab, onPressList }) => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const unreadInbox = useAlertBannerStore(s => s.unreadInboxCount);
  const current = state.routes[state.index]?.name;
  const barWidth = Math.max(0, width - HORIZONTAL_MARGIN * 2);
  const sideWidth = (barWidth - Math.min(104, barWidth * 0.28)) / 2;
  const path = createPillPath(barWidth);

  const renderTab = (
    routeName: 'index' | 'search' | 'inbox' | 'profile',
    label: string,
    icon: React.ReactNode,
    badge = 0
  ) => {
    const active = routeName === 'index' ? current === 'index' || current === 'mess' : current === routeName;
    const handlePress = () => {
      const target = state.routes.find(r => r.name === routeName);
      if (target) navigateToTab(target.name);
    };

    return (
      <Pressable
        style={styles.tabBtn}
        onPress={handlePress}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
      >
        <View>
          {icon}
          {badge > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
        <View style={[styles.indicator, active && styles.indicatorActive]} />
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.wrap,
        {
          left: HORIZONTAL_MARGIN,
          right: HORIZONTAL_MARGIN,
          bottom: Math.max(10, insets.bottom),
        },
      ]}
      pointerEvents="box-none"
    >
      <Svg
        width={barWidth}
        height={BAR_HEIGHT + 4}
        viewBox={`0 0 ${barWidth} ${BAR_HEIGHT + 4}`}
        style={styles.background}
        pointerEvents="none"
      >
        <Path d={path} transform="translate(0 4)" fill={gray[900]} opacity={0.025} />
        <Path d={path} transform="translate(0 2)" fill={gray[900]} opacity={0.04} />
        <Path
          d={path}
          fill={gray.white}
          stroke={gray[200]}
          strokeOpacity={0.85}
          strokeWidth={1}
        />
      </Svg>

      <View style={[styles.side, styles.leftSide, { width: sideWidth }]}>
        {renderTab(
          'index',
          'Home',
          <HomeIcon size={22} color={current === 'index' || current === 'mess' ? gray[900] : gray[500]} />
        )}
        {renderTab(
          'search',
          'Search',
          <SearchIcon size={22} color={current === 'search' ? gray[900] : gray[500]} />
        )}
      </View>

      <View style={[styles.side, styles.rightSide, { width: sideWidth }]}>
        {renderTab(
          'inbox',
          'Inbox',
          <SendIcon size={22} color={current === 'inbox' ? gray[900] : gray[500]} />,
          unreadInbox
        )}
        {renderTab(
          'profile',
          'Profile',
          <UserIcon size={22} color={current === 'profile' ? gray[900] : gray[500]} />
        )}
      </View>

      <Pressable
        style={[styles.centerBtn, { left: (barWidth - BUTTON_SIZE) / 2 }]}
        onPress={onPressList}
        accessibilityRole="button"
        accessibilityLabel="List a room"
      >
        <PlusIcon size={26} color={gray.white} />
      </Pressable>
      <Text style={[styles.centerLabel, { left: sideWidth, width: barWidth - sideWidth * 2 }]}>
        List
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    height: BAR_HEIGHT,
    overflow: 'visible',
  },
  background: { position: 'absolute', top: 0, left: 0 },
  side: {
    position: 'absolute',
    top: 0,
    height: BAR_HEIGHT,
    flexDirection: 'row',
  },
  leftSide: { left: 0 },
  rightSide: { right: 0 },
  tabBtn: {
    flex: 1,
    height: BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
  },
  tabLabel: { fontSize: 11.5, fontWeight: '500', color: gray[500], marginTop: 3 },
  tabLabelActive: { fontWeight: '700', color: gray[900] },
  indicator: { width: 16, height: 2.5, borderRadius: 2, marginTop: 2, backgroundColor: 'transparent' },
  indicatorActive: { backgroundColor: brand.primary },
  badge: {
    position: 'absolute',
    top: -5,
    right: -9,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: brand.onPrimary, fontSize: 9.5, fontWeight: '700' },
  centerBtn: {
    position: 'absolute',
    top: -29,
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: gray[900],
    borderWidth: 3,
    borderColor: gray.white,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 7,
    shadowColor: gray[900],
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  centerLabel: {
    position: 'absolute',
    top: 47,
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '700',
    color: gray[900],
  },
});
