import { Link } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { NOTES } from '../data';
import { notesRoutes } from '../routes';
import { styles } from '../styles';

const { TypedLink, useCurrentRoute, useTypedRouter, useTypedSearchParams } = notesRoutes;

/** The feature's index: `/` in its own tree, wherever the host app mounted it. */
export function NotesListScreen() {
  // A hand-edited `?tag=` should narrow nothing rather than break the screen.
  const { tag } = useTypedSearchParams('/', { onError: 'default' });
  const router = useTypedRouter();
  const current = useCurrentRoute();

  const visible = tag ? NOTES.filter((note) => note.tag === tag) : NOTES;

  // What a stale deep link from a widget or a notification might carry: a valid route
  // with a query value the schema no longer accepts. `buildHref` from the router keeps
  // the mount prefix, so this lands on the right screen in either app.
  const staleDeepLink = `${router.buildHref('/note/[id]', { params: { id: 1 } })}?mode=delete`;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.screen}>
      <Text style={styles.heading}>Notes</Text>
      <Text style={styles.caption}>
        Live URL <Text style={styles.code}>{current.url}</Text> · declared route <Text style={styles.code}>{current.pathname}</Text>
      </Text>

      <View style={styles.row}>
        <TypedLink href="/" style={styles.link}>
          All
        </TypedLink>
        <TypedLink href="/" searchParams={{ tag: 'work' }} style={styles.link}>
          Work
        </TypedLink>
        <TypedLink href="/" searchParams={{ tag: 'home' }} style={styles.link}>
          Home
        </TypedLink>
      </View>

      {visible.map((note) => (
        <TypedLink key={note.id} href="/note/[id]" params={{ id: note.id }} style={styles.link} testID={`note-link-${note.id}`}>
          {note.title}
        </TypedLink>
      ))}

      <Pressable
        style={styles.button}
        onPress={() => router.push('/note/[id]', { params: { id: 3 }, searchParams: { mode: 'edit' } })}
        testID="push-edit"
      >
        <Text style={styles.buttonText}>Edit the release checklist (push)</Text>
      </Pressable>

      <Link href={staleDeepLink} style={styles.link} testID="stale-deep-link">
        Open a stale deep link ({staleDeepLink})
      </Link>
    </ScrollView>
  );
}
