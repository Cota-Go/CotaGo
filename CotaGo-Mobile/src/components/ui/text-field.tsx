import { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { HitTarget, Radius, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type TextFieldProps = TextInputProps & { label: string; hint?: string };

/** Campo com rótulo visível acima (nunca só placeholder), 56 px de altura e foco em --ink. */
export function TextField({ label, hint, editable = true, style, onFocus, onBlur, ...rest }: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrapper}>
      <Text variant="labelStrong">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        editable={editable}
        placeholderTextColor={theme.inkMuted}
        selectionColor={theme.terracottaStrong}
        cursorColor={theme.ink}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        style={[
          styles.input,
          { color: theme.ink, backgroundColor: editable ? theme.surface : theme.surfaceWarm, borderColor: focused ? theme.ink : theme.sand },
          style,
        ]}
        {...rest}
      />
      {hint ? <Text variant="caption">{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
  input: { ...Typography.body, minHeight: HitTarget.large, paddingHorizontal: 16, borderRadius: Radius.field, borderWidth: 1.5 },
});
