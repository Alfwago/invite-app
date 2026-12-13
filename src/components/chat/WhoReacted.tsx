import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";

import type { MessageReaction } from "@/src/api/types";
import { Tap } from "@/src/components/Tap";
import { whoReactedNames, whoReactedOrder } from "@/src/whoReacted";
import { colors, font, radius, spacing } from "@/src/theme";

/** What the sheet shows: one message's reactions, the held emoji first. */
export type WhoReactedFor = { reactions: MessageReaction[]; emoji: string } | null;

/**
 * Who reacted (owner 2026-12-12): hold a reaction pill for this sheet.
 * Every emoji on the message, each with its people ("You" first, then A–Z,
 * as the server sends them). Tap outside to close.
 */
export function WhoReacted({ value, onClose }: { value: WhoReactedFor; onClose: () => void }) {
  const rows = value ? whoReactedOrder(value.reactions, value.emoji) : [];
  return (
    <Modal visible={!!value} transparent animationType="fade" onRequestClose={onClose}>
      <Tap feedback="none" style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <Tap feedback="none" style={styles.sheet} onPress={() => {}}>
          <Text style={styles.title} accessibilityRole="header">
            Reactions
          </Text>
          <ScrollView style={styles.scroll}>
            {rows.map((r) => (
              <View key={r.emoji} style={styles.group}>
                <Text style={styles.groupHead}>
                  {r.emoji} {r.count}
                </Text>
                {whoReactedNames(r).map((n, i) => (
                  <Text key={`${n}-${i}`} style={[styles.name, n === "You" && styles.you]}>
                    {n}
                  </Text>
                ))}
              </View>
            ))}
          </ScrollView>
        </Tap>
      </Tap>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderColor: colors.border,
    borderWidth: 1,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  title: { color: colors.text, fontWeight: "800", fontSize: font.base, marginBottom: spacing.sm },
  scroll: { maxHeight: 360 },
  group: { paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  groupHead: { color: colors.gold, fontWeight: "700", fontSize: 17, marginBottom: 4 },
  name: { color: colors.text, fontSize: 15, paddingVertical: 3 },
  you: { fontWeight: "700" },
});
