import { useEffect } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { useStore } from '../../lib/store';
import { TabBar } from '../../components/ui/TabBar';

export default function TabsLayout() {
  const isAuthenticated = useStore((s) => s.isAuthenticated);
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace('/auth');
    }
  }, [isAuthenticated, router]);

  if (!isAuthenticated) return null;

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
