import type { TypedRoutes as NextTypedRoutes } from '@hyeonqyu/typed-router-next';
import type { TypedRoutes as ReactTypedRoutes } from '@hyeonqyu/typed-router-react';
import { findNote, nextNote, NOTES } from './data';
import { button, caption, card, code, link } from './styles';
import type { notesTree } from './tree';

type NotesTree = typeof notesTree.routes;

/** The notes tree bound to either adapter: the screens below are written once against both. */
export type NotesRoutes = NextTypedRoutes<NotesTree> | ReactTypedRoutes<NotesTree>;

/**
 * The feature's two screens, written against whichever adapter `notesRoutes` was bound
 * to. Every href is written from the feature's root; where the screens actually live —
 * `/notes` in a host, `/` in the feature's own app — is the `Mount` above them.
 */
export const createNotesScreens = (notesRoutes: NotesRoutes) => {
  const { TypedLink } = notesRoutes;

  /** Where the screen is in the URL, against the route it was declared as. */
  const Location = ({ testId }: { testId: string }) => {
    const current = notesRoutes.useCurrentRoute();

    return (
      <p style={caption} data-testid={testId}>
        Live URL <code style={code}>{current.url}</code> · declared route <code style={code}>{current.pathname}</code>
      </p>
    );
  };

  /** `/`, filtered by a typed `?tag=`. */
  function NotesList() {
    const { tag } = notesRoutes.useTypedSearchParams('/');
    const router = notesRoutes.useTypedRouter();
    const notes = tag ? NOTES.filter((note) => note.tag === tag) : NOTES;

    return (
      <section>
        <Location testId="notes-location" />

        <p style={caption}>
          Filter:{' '}
          <TypedLink href="/" style={link}>
            all
          </TypedLink>
          <TypedLink href="/" searchParams={{ tag: 'work' }} style={link}>
            work
          </TypedLink>
          <TypedLink href="/" searchParams={{ tag: 'home' }} style={link}>
            home
          </TypedLink>
        </p>

        {notes.map((note) => (
          <div key={note.id} style={card}>
            <TypedLink href="/note/[id]" params={{ id: note.id }} style={link} data-testid={`note-link-${note.id}`}>
              {note.title}
            </TypedLink>
            <span style={caption}>#{note.tag}</span>
          </div>
        ))}

        <button
          type="button"
          style={button}
          onClick={() => router.push('/note/[id]', { params: { id: 1 }, searchParams: { mode: 'edit' } })}
        >
          Edit the first note (push)
        </button>
      </section>
    );
  }

  /**
   * `/note/[id]`. Under a host's `/notes` mount the live URL is `/notes/note/42`, and this
   * screen still asks for `/note/[id]`: the path param by the segment's `paramSchema`,
   * the query by the route's `searchParamsSchema`.
   */
  function Note() {
    const { id } = notesRoutes.useTypedParams('/note/[id]');
    const { mode } = notesRoutes.useTypedSearchParams('/note/[id]', { onError: 'default' });
    const router = notesRoutes.useTypedRouter();
    const note = findNote(id);

    return (
      <section>
        <Location testId="note-location" />

        <div style={card}>
          <strong>{note ? note.title : `No note #${id}`}</strong>
          <p style={caption} data-testid="note-id">
            id: {id} ({typeof id} — parsed by the segment&apos;s schema) · mode: {mode}
          </p>
          {note && <p>{note.body}</p>}
        </div>

        <TypedLink href="/note/[id]" params={{ id }} searchParams={{ mode: mode === 'view' ? 'edit' : 'view' }} replace style={link}>
          Switch to {mode === 'view' ? 'edit' : 'view'} mode
        </TypedLink>
        <button type="button" style={button} onClick={() => router.push('/note/[id]', { params: { id: nextNote(id).id } })}>
          Next note (push)
        </button>
        <TypedLink href="/" style={link}>
          All notes
        </TypedLink>
      </section>
    );
  }

  return { NotesList, Note };
};
