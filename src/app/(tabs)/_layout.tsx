import { useState } from 'react';
import { Tabs, router } from 'expo-router';
import { SplitConcaveTabBar } from '@/src/components/common/SplitConcaveTabBar';
import { PostingTypeSheet } from '@/src/components/modals/PostingTypeSheet';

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
  const [postingSheetVisible, setPostingSheetVisible] = useState(false);

  return (
    <>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={props => (
          <SplitConcaveTabBar
            {...props}
            navigateToTab={navigateToTab}
            onPressList={() => setPostingSheetVisible(true)}
          />
        )}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="mess" />
        <Tabs.Screen name="search" />
        <Tabs.Screen name="list" />
        <Tabs.Screen name="inbox" />
        <Tabs.Screen name="profile" />
      </Tabs>

      <PostingTypeSheet
        visible={postingSheetVisible}
        onClose={() => setPostingSheetVisible(false)}
        onSelectRoom={() => {
          setPostingSheetVisible(false);
          router.push('/list-room');
        }}
        onSelectMess={() => {
          setPostingSheetVisible(false);
          router.push('/post-mess');
        }}
      />
    </>
  );
}
