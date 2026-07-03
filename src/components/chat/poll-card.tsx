import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { Poll } from '@/lib/types';

interface PollCardProps {
  poll: Poll;
  isOwner: boolean;
  onVote: (optionIds: string[]) => void;
  onRetractVote: () => void;
  onClose: () => void;
}

export function PollCard({ poll, isOwner, onVote, onRetractVote, onClose }: PollCardProps) {
  const C = useColors();
  const total = poll.total_votes;

  function handlePress(optionId: string, votedByMe: boolean) {
    if (poll.is_closed) return;

    if (votedByMe) {
      onRetractVote();
      return;
    }

    if (poll.allow_multiple) {
      const current = poll.options.filter((o) => o.voted_by_me).map((o) => o.id);
      onVote([...current, optionId]);
    } else {
      onVote([optionId]);
    }
  }

  return (
    <View style={[s.card, { backgroundColor: C.background, borderColor: C.border }]}>
      <ThemedText style={{ fontWeight: '700', color: C.text }}>📊 {poll.question}</ThemedText>

      <View style={{ gap: 8, marginTop: 8 }}>
        {poll.options.map((option) => {
          const pct = total > 0 ? Math.round((option.votes_count / total) * 100) : 0;
          return (
            <TouchableOpacity
              key={option.id}
              onPress={() => handlePress(option.id, option.voted_by_me)}
              disabled={poll.is_closed}
              style={[s.option, { borderColor: option.voted_by_me ? C.accent : C.border }]}>
              <View
                style={[
                  s.optionFill,
                  { width: `${pct}%`, backgroundColor: option.voted_by_me ? C.accent + '30' : C.border + '60' },
                ]}
              />
              <View style={s.optionContent}>
                <ThemedText style={{ fontSize: 14, color: C.text }}>{option.label}</ThemedText>
                <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>
                  {option.votes_count} · {pct}%
                </ThemedText>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={s.footer}>
        <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
          {total} vote{total > 1 ? 's' : ''}{poll.is_closed ? ' · Sondage fermé' : ''}
        </ThemedText>
        {isOwner && !poll.is_closed && (
          <TouchableOpacity onPress={onClose}>
            <ThemedText style={{ fontSize: 11, color: C.accent, fontWeight: '600' }}>Clôturer</ThemedText>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, padding: Spacing.two, minWidth: 220 },
  option: { borderRadius: 10, borderWidth: 1, overflow: 'hidden', padding: 10 },
  optionFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  optionContent: { flexDirection: 'row', justifyContent: 'space-between' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
});
