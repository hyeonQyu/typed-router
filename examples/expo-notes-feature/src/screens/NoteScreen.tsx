import { PathParamsParseError, SearchParamsParseError } from '@hyeonqyu/typed-router-expo';
import type { ErrorBoundaryProps } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { findNote, NOTES } from '../data';
import { notesRoutes } from '../routes';
import { styles } from '../styles';

const { TypedLink, useCurrentRoute, useTypedParams, useTypedRouter, useTypedSearchParams } = notesRoutes;

/**
 * `/note/[id]`. Both halves of the URL are validated: the path param by the segment's
 * `paramSchema`, the query by the route's `searchParamsSchema`. A deep link that fails
 * either throws, and the route's `ErrorBoundary` below shows what was wrong.
 */
export function NoteScreen() {
  const { id } = useTypedParams('/note/[id]');
  const { mode } = useTypedSearchParams('/note/[id]');
  const router = useTypedRouter();
  const current = useCurrentRoute();

  const note = findNote(id);
  const next = NOTES[(NOTES.findIndex((candidate) => candidate.id === id) + 1) % NOTES.length];

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.screen}>
      <Text style={styles.caption}>
        Live URL <Text style={styles.code}>{current.url}</Text> · declared route <Text style={styles.code}>{current.pathname}</Text>
      </Text>

      <View style={styles.card} testID="note-card">
        <Text style={styles.heading}>{note ? note.title : `No note #${id}`}</Text>
        <Text testID="note-id">id: {id} (a number — parsed by the segment's schema)</Text>
        <Text testID="note-mode">mode: {mode}</Text>
        {note && <Text>{note.body}</Text>}
      </View>

      <TypedLink href="/note/[id]" params={{ id }} searchParams={{ mode: mode === 'view' ? 'edit' : 'view' }} replace style={styles.link}>
        Switch to {mode === 'view' ? 'edit' : 'view'} mode (replace)
      </TypedLink>

      {/* Stacks another note on top. This screen stays mounted underneath and keeps reading its own id. */}
      <Pressable style={styles.button} onPress={() => router.push('/note/[id]', { params: { id: next.id } })} testID="push-next">
        <Text style={styles.buttonText}>Open “{next.title}” on top</Text>
      </Pressable>

      <TypedLink href="/" style={styles.link}>
        All notes
      </TypedLink>
    </ScrollView>
  );
}

/** Expo Router renders this in place of the screen when it throws. */
export function NoteErrorBoundary({ error }: ErrorBoundaryProps) {
  const half = error instanceof PathParamsParseError ? 'path' : error instanceof SearchParamsParseError ? 'query string' : undefined;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.screen}>
      <Text style={styles.heading}>This link can’t be opened</Text>
      <Text style={styles.error} testID="note-error">
        {half ? `The ${half} of the link failed validation.` : 'Something went wrong.'}
      </Text>
      <Text style={styles.caption}>{error.message}</Text>
      <TypedLink href="/" style={styles.link}>
        Back to all notes
      </TypedLink>
    </ScrollView>
  );
}
