import { ScrollView, Text } from 'react-native';
import { hostRoutes } from '../routes';

export default function SettingsScreen() {
  const current = hostRoutes.useCurrentRoute();

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Text style={{ fontSize: 22, fontWeight: '600' }}>Settings</Text>
      <Text>Declared route: {current.pathname}</Text>
      <hostRoutes.TypedLink href="/" style={{ color: '#2563eb', fontSize: 16 }}>
        Home
      </hostRoutes.TypedLink>
    </ScrollView>
  );
}
