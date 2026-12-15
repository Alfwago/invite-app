import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useAuth } from "@/src/auth/AuthContext";
import { SHAME_BOX, hasBeta, isBetaTagged } from "@/src/beta";
import { Tap } from "@/src/components/Tap";
import { BenderOfWeekBanner, CareerBadge } from "@/src/components/Bender";
import { Card } from "@/src/components/ui";
import { useShameBox } from "@/src/hooks/queries";
import { SHAME_BOX_TITLE, shameBoxCardVisible, shameRowMeta } from "@/src/shameBox";
import { colors, font, spacing } from "@/src/theme";
import { NameBadge } from "@/src/components/NameBadge";

/** Home card for the Bender Box (server 0.43.0, Beta shame_box): who's in
 *  it, the reason, time left and chirp count; tap a row to chirp. Empty, it
 *  shows only to directors, as the way in to send someone. */
export function ShameBoxCard() {
  const router = useRouter();
  const { me } = useAuth();
  const on = hasBeta(me, SHAME_BOX);
  const box = useShameBox(on);
  if (!on || !shameBoxCardVisible(box.data)) return null;
  const entries = box.data!.entries;

  return (
    <Card accent="public">
      <Tap feedback="row" style={styles.head} onPress={() => router.push("/shame-box" as never)}>
        <Text style={styles.title}>
          🚨 {SHAME_BOX_TITLE}
          {isBetaTagged(me, SHAME_BOX) ? <Text style={styles.beta}>  BETA</Text> : null}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Tap>

      <BenderOfWeekBanner botw={box.data!.bender_of_week} />

      {entries.length === 0 ? (
        <Text style={styles.empty}>{box.data!.can_send ? "Empty. Tap to send someone in." : "Empty. For now."}</Text>
      ) : (
        entries.map((e) => (
          <Tap
            key={e.id}
            feedback="row"
            style={styles.row}
            onPress={() => router.push(`/shame-box/${e.id}` as never)}
          >
            <View style={styles.rowText}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{e.is_me ? "You" : e.name}</Text>
                <NameBadge userId={e.player_id} small />
                <CareerBadge career={e.career} />
              </View>
              <Text style={styles.reason} numberOfLines={2}>
                “{e.reason}”
              </Text>
              <Text style={styles.meta}>{shameRowMeta(e)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Tap>
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { color: colors.text, fontSize: font.md, fontWeight: "700" },
  beta: { color: colors.blue, fontSize: font.xs, fontWeight: "700" },
  empty: { color: colors.textMuted, fontSize: font.sm, marginTop: spacing.xs },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
  },
  rowText: { flex: 1, gap: 2 },
  name: { color: colors.text, fontWeight: "700", fontSize: font.sm },
  reason: { color: colors.text, fontSize: font.sm, fontStyle: "italic" },
  meta: { color: colors.textMuted, fontSize: font.xs },
});
