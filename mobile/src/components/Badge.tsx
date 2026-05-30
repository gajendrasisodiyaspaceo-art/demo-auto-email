import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../theme';

type Tone = 'pending' | 'sent' | 'failed' | 'info' | 'dry_run';

type Props = {
  tone: Tone;
  label: string;
};

const toneStyles: Record<Tone, { bg: string; fg: string }> = {
  pending: { bg: colors.warningBg, fg: colors.warning },
  sent: { bg: colors.successBg, fg: colors.success },
  failed: { bg: colors.errorBg, fg: colors.error },
  info: { bg: colors.infoBg, fg: colors.info },
  dry_run: { bg: colors.infoBg, fg: colors.info },
};

export function Badge({ tone, label }: Props) {
  const t = toneStyles[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text style={[styles.text, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
