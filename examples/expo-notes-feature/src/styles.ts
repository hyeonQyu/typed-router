import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  screen: { padding: 20, gap: 12 },
  heading: { fontSize: 22, fontWeight: '600' },
  caption: { fontSize: 13, color: '#555' },
  code: { fontFamily: 'monospace', fontSize: 13 },
  row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  link: { color: '#2563eb', fontSize: 16 },
  button: { alignSelf: 'flex-start', backgroundColor: '#2563eb', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 6 },
  buttonText: { color: '#fff', fontSize: 15 },
  card: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, gap: 4 },
  error: { color: '#b91c1c', fontSize: 15 },
});
