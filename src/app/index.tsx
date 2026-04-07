import { Redirect } from 'expo-router';
import { useStore } from '../lib/store';

export default function RootIndex() {
  const isAuthenticated = useStore((s) => s.isAuthenticated);

  if (isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href="/auth" />;
}
