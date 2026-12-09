import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useAuth } from "@/src/auth/AuthContext";
import { SHAME_BOX, hasBeta } from "@/src/beta";
import { Tap } from "@/src/components/Tap";
import { Button, Card, ErrorState, Loading } from "@/src/components/ui";
import { useShameBox } from "@/src/hooks/queries";
import { shameRowMeta } from "@/src/shameBox";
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
  const { entries, can_send } = box.data;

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

      {can_send ? (
        <Button label="Send someone to the Bender Box" onPress={() => router.push("/shame-box/send" as never)} />
      ) : null}

      {entries.length === 0 ? (
        <Card>
          <Text style={styles.muted}>The Bender Box is empty. For now.</Text>
        </Card>
      ) : (
        entries.map((e) => (
          <Card key={e.id} accent="public">
            <Tap feedback="row" style={styles.row} onPress={() => router.push(`/shame-box/${e.id}` as never)}>
              <View style={styles.rowText}>
                <Text style={styles.name}>🚨 {e.is_me ? "You" : e.name}</Text>
                <Text style={styles.reason}>“{e.reason}”</Text>
                <Text style={styles.meta}>
                  {shameRowMeta(e)} · sent by {e.sent_by}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Tap>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.md, gap: spacing.md },
  intro: { color: colors.textMuted, fontSize: font.sm },
  muted: { color: colors.textMuted, fontSize: font.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  rowText: { flex: 1, gap: 2 },
  name: { color: colors.text, fontWeight: "700", fontSize: font.md },
  reason: { color: colors.text, fontSize: font.sm, fontStyle: "italic" },
  meta: { color: colors.textMuted, fontSize: font.xs },
});
