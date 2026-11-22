import { Pressable, StyleSheet, Text } from 'react-native';

export const colors = {
  page: '#f2f5f3',
  card: '#ffffff',
  text: '#132822',
  muted: '#516761',
  line: '#d5e1dc',
  primary: '#12634d',
  pale: '#dceee6',
  error: '#a12723',
};

export const ui = StyleSheet.create({
  page: { flexGrow: 1, padding: 20, gap: 16, backgroundColor: colors.page },
  title: { fontSize: 30, fontWeight: '700', color: colors.text },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  text: { color: colors.text, fontSize: 16, lineHeight: 24 },
  muted: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  error: { color: colors.error, fontSize: 15, lineHeight: 22 },
  card: { padding: 16, gap: 8, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line },
  input: { minHeight: 48, padding: 12, fontSize: 16, color: colors.text, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

export function Button({ title, onPress, disabled, secondary }: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [button.base, secondary && button.secondary, (pressed || disabled) && button.dim]}>
      <Text style={[button.label, secondary && button.secondaryLabel]}>{title}</Text>
    </Pressable>
  );
}

const button = StyleSheet.create({
  base: { minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, borderRadius: 10, backgroundColor: colors.primary },
  label: { color: colors.card, fontSize: 16, fontWeight: '700' },
  secondary: { backgroundColor: colors.pale },
  secondaryLabel: { color: colors.text },
  dim: { opacity: 0.55 },
});
