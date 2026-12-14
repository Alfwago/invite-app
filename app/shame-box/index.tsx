import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useAuth } from "@/src/auth/AuthContext";
import { SHAME_BOX, hasBeta } from "@/src/beta";
import { Tap } from "@/src/components/Tap";
import { BenderOfWeekBanner, CareerBadge } from "@/src/components/Bender";
import { Button, Card, ErrorState, Loading } from "@/src/components/ui";
import { useShameBox } from "@/src/hooks/queries";
import { shameRowMeta, shortDate } from "@/src/shameBox";
import { colors, font, spacing } from "@/src/theme";

/** The Bender Box (server 0.43.0, Beta shame_box): everyone in it, and for
 *  directors the way to send someone in. */
export default function ShameBoxScreen() {
  const router = useRouter();
  const { me } = useAuth();
  const on = hasBeta(me, SHAME_BOX);
  const box = useShameBox(on);

  if (!on) return <ErrorState message="The Bender Box isn't turned on for you." />;
  if (box.isLoading) return <Loading />;
  if (box.error || !box.data) {
    return <ErrorState message="Couldn't load the Bender Box." onRetry={() => box.refetch()} />;
  }
  const { entries, can_send, bender_of_week } = box.data;
  const upNext = box.data.up_next ?? [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.body}
      refreshControl={
        <RefreshControl refreshing={box.isRefetching} onRefresh={() => box.refetch()} tintColor={colors.gold} />
      }
    >
      <Text style={styles.intro}>
        Sent here by a director. Everyone in OBH can chirp them until their time is up.
      </Text>

      <Button label="File a Bender Report" onPress={() => router.push("/shame-box/report" as never)} />
      <Button
        label="🏆 Bender Rankings"
        variant="secondary"
        onPress={() => router.push("/shame-box/rankings" as never)}
      />
      {can_send ? (
        <Button
          label="Send someone in directly"
          variant="secondary"
          onPress={() => router.push("/shame-box/send" as never)}
        />
      ) : null}

      <BenderOfWeekBanner botw={bender_of_week} />

      {entries.length === 0 ? (
        <Card>
          <Text style={styles.muted}>The Bender Box is empty. For now.</Text>
        </Card>
      ) : (
        entries.map((e) => (
          <Card key={e.id} accent="public">
            <Tap feedback="row" style={styles.row} onPress={() => router.push(`/shame-box/${e.id}` as never)}>
              <View style={styles.rowText}>
                <View style={styles.nameRow}>
                  <Text style={styles.name}>🚨 {e.is_me ? "You" : e.name}</Text>
                  <CareerBadge career={e.career} />
                </View>
                <Text style={styles.reason}>“{e.reason}”</Text>
                <Text style={styles.meta}>
                  {e.infraction_date ? `${shortDate(e.infraction_date)} · ` : ""}
                  {shameRowMeta(e)} · sent by {e.sent_by}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Tap>
          </Card>
        ))
      )}

      {upNext.length > 0 ? (
        <>
          <Text style={styles.section}>Up next</Text>
          {upNext.map((e) => (
            <Card key={e.id}>
              <Tap feedback="row" style={styles.row} onPress={() => router.push(`/shame-box/${e.id}` as never)}>
                <View style={styles.rowText}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name}>⏳ {e.is_me ? "You" : e.name}</Text>
                    <CareerBadge career={e.career} />
                  </View>
                  <Text style={styles.reason}>“{e.reason}”</Text>
                  <Text style={styles.meta}>{e.time_left}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Tap>
            </Card>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.md, gap: spacing.md },
  intro: { color: colors.textMuted, fontSize: font.sm },
  section: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: spacing.sm,
  },
  muted: { color: colors.textMuted, fontSize: font.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  rowText: { flex: 1, gap: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  name: { color: colors.text, fontWeight: "700", fontSize: font.md },
  reason: { color: colors.text, fontSize: font.sm, fontStyle: "italic" },
  meta: { color: colors.textMuted, fontSize: font.xs },
});
