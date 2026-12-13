import { Stack } from 'expo-router';
import { notesRoutes } from 'expo-notes-feature';

/**
 * The host decides where the notes feature lives: under `/notes`. The feature's code
 * never names that prefix.
 *
 * `Mount` sits at the root rather than in `notes/_layout.tsx` so that host screens
 * linking *into* the feature — the home screen below — get the prefix too. It only
 * moves the notes tree: `hostRoutes` links rendered in the same place are untouched.
 */
export default function RootLayout() {
  return (
    <notesRoutes.Mount prefix="/notes">
      <Stack />
    </notesRoutes.Mount>
  );
}
