import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/src/auth/AuthContext";
import { SHAME_BOX, hasBeta } from "@/src/beta";
import { Card, ErrorState, Loading } from "@/src/components/ui";
import { useBenderRankings } from "@/src/hooks/queries";
import { rankingMeta } from "@/src/shameBox";
import { colors, font, spacing } from "@/src/theme";
import { NameBadge } from "@/src/components/NameBadge";

/** All-time Bender Rankings (owner 2026-12-14, server 0.44.3): most trips to
 *  the Bender Box first, a tie going to whoever took more chirps. */
export default function BenderRankingsScreen() {
  const { me } = useAuth();
  const on = hasBeta(me, SHAME_BOX);
  const q = useBenderRankings(on);

  if (!on) return <ErrorState message="The Bender Box isn't turned on for you." />;
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) {
    return <ErrorState message="Couldn't load the Bender Rankings." onRetry={() => q.refetch()} />;
  }
  const rows = q.data.rows;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.body}
      refreshControl={
        <RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} tintColor={colors.gold} />
      }
    >
      <Text style={styles.intro}>
        Everyone who&apos;s done time in the Bender Box, all-time. Most trips first; a tie goes to whoever took
        more chirps.
      </Text>
      <Card>
        {rows.length === 0 ? (
          <Text style={styles.muted}>Nobody&apos;s been in the Bender Box yet. For now.</Text>
        ) : (
          rows.map((r, i) => (
            <View
              key={r.player_id}
              style={[styles.row, i > 0 && styles.rowBorder, r.is_me && styles.rowMe]}
              accessible
              accessibilityLabel={`Rank ${r.rank}, ${r.is_me ? "you" : r.name}${r.badge ? ", Career Bender" : ""}, ${rankingMeta(r)}`}
            >
              <Text style={styles.rank}>{r.rank}</Text>
              <View style={styles.rowText}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>
                    {r.is_me ? "You" : r.name}
                  </Text>
                  <NameBadge userId={r.player_id} small />
                  {r.badge ? <Text style={[styles.badge, { color: r.badge.color }]}>Bender</Text> : null}
                </View>
                <Text style={styles.meta}>{rankingMeta(r)}</Text>
              </View>
              <Text style={styles.trips}>{r.trips}</Text>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.md, gap: spacing.md },
  intro: { color: colors.textMuted, fontSize: font.sm },
  muted: { color: colors.textMuted, fontSize: font.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowMe: { backgroundColor: colors.goldDim, marginHorizontal: -spacing.sm, paddingHorizontal: spacing.sm, borderRadius: 8 },
  rank: { color: colors.gold, fontWeight: "800", fontSize: font.md, minWidth: 24, textAlign: "center" },
  rowText: { flex: 1, gap: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { color: colors.text, fontWeight: "700", fontSize: font.md, flexShrink: 1 },
  badge: { fontSize: font.xs, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5 },
  meta: { color: colors.textMuted, fontSize: font.xs },
  trips: { color: colors.text, fontWeight: "800", fontSize: font.lg, fontVariant: ["tabular-nums"] },
});
