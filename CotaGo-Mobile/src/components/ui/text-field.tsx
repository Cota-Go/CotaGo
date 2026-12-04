import { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { HitTarget, Radius, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type TextFieldProps = TextInputProps & {
  label: string;
  hint?: string;
};

/** Campo no estilo iOS: rótulo acima, preenchimento claro, cantos de 14 pt e foco na cor de destaque. */
export function TextField({ label, hint, editable = true, style, onFocus, onBlur, ...rest }: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Text variant="subheadline" emphasized color="textSecondary">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        editable={editable}
        placeholderTextColor={theme.textTertiary}
        selectionColor={theme.tint}
        cursorColor={theme.tint}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        style={[
          styles.input,
          {
            color: editable ? theme.text : theme.textSecondary,
            backgroundColor: editable ? theme.background : theme.backgroundElement,
            borderColor: focused ? theme.tint : 'transparent',
            borderWidth: focused ? 2 : 1,
            paddingHorizontal: focused ? 15 : 16,
          },
          style,
        ]}
        {...rest}
      />
      {hint ? <Text variant="footnote">{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
  input: {
    ...Typography.body,
    fontSize: 18,
    minHeight: HitTarget.large,
    borderRadius: Radius.field,
    borderCurve: 'continuous',
  },
});
