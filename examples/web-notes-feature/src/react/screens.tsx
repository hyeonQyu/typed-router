import { createNotesScreens } from '../screens';
import { notesRoutes } from './routes';

const { NotesList, Note } = createNotesScreens(notesRoutes);

export { Note as NoteScreen, NotesList as NotesListScreen };
