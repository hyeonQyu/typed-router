export type Note = {
  id: number;
  title: string;
  body: string;
  tag: 'work' | 'home';
};

export const NOTES: readonly Note[] = [
  { id: 1, title: 'Quarterly plan', body: 'Draft the goals for the next quarter.', tag: 'work' },
  { id: 2, title: 'Groceries', body: 'Milk, eggs, coffee beans.', tag: 'home' },
  { id: 3, title: 'Release checklist', body: 'Bump versions, build, publish, announce.', tag: 'work' },
];

export const findNote = (id: number): Note | undefined => NOTES.find((note) => note.id === id);

/** The note after `id`, wrapping around — what "next note" opens. */
export const nextNote = (id: number): Note => NOTES[(NOTES.findIndex((note) => note.id === id) + 1) % NOTES.length];
