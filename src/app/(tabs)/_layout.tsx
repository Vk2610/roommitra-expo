import { Tabs, router } from 'expo-router';
import { SplitConcaveTabBar } from '@/src/components/common/SplitConcaveTabBar';

const navigateToTab = (routeName: string) => {
  switch (routeName) {
    case 'index':
      router.navigate('/');
      break;
    case 'search':
      router.navigate('/search');
      break;
    case 'inbox':
      router.navigate('/inbox');
      break;
    case 'profile':
      router.navigate('/profile');
      break;
  }
};

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={props => (
        <SplitConcaveTabBar
          {...props}
          navigateToTab={navigateToTab}
          onPressList={() => router.push('/list-room')}
        />
      )}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="search" />
      <Tabs.Screen name="list" />
      <Tabs.Screen name="inbox" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

