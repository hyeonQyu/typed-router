import { notesRoutes } from 'expo-notes-feature';
import { ScrollView, Text } from 'react-native';
import { hostRoutes } from '../routes';

export default function HomeScreen() {
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Text style={{ fontSize: 22, fontWeight: '600' }}>Host app</Text>
      <Text>The notes feature is mounted at /notes.</Text>

      <hostRoutes.TypedLink href="/settings" style={{ color: '#2563eb', fontSize: 16 }}>
        Settings (a host route)
      </hostRoutes.TypedLink>

      {/* The feature's own pathnames — `Mount` turns them into /notes and /notes/note/2. */}
      <notesRoutes.TypedLink href="/" style={{ color: '#2563eb', fontSize: 16 }} testID="open-notes">
        All notes
      </notesRoutes.TypedLink>
      <notesRoutes.TypedLink href="/note/[id]" params={{ id: 2 }} style={{ color: '#2563eb', fontSize: 16 }} testID="open-note-2">
        Note 2
      </notesRoutes.TypedLink>
    </ScrollView>
  );
}
