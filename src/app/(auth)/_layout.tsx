import { Stack } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'welcome',
};

export default function AuthLayoutRoute() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
