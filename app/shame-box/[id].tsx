import { Alert, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { useAuth } from "@/src/auth/AuthContext";
import { SHAME_BOX, isBetaTagged } from "@/src/beta";
import { ChirpThread } from "@/src/components/ChirpThread";
import { BadgeLadder, CareerBadge } from "@/src/components/Bender";
import { Button, Card, ErrorState, Loading } from "@/src/components/ui";
import { useShameBoxActions, useShameBoxEntry, useShameChirpOptions } from "@/src/hooks/queries";
import { careerLine, shameHeadline, shortDate } from "@/src/shameBox";
import { colors, font, spacing } from "@/src/theme";

/** One stay in the Bender Box: the reason and the chirp thread for all of
 *  OBH. The boxed player can clap back; the author or a director can
 *  delete a chirp; a director can let them out early. */
export default function ShameBoxEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entryId = Number(id);
  const { me } = useAuth();
  const entry = useShameBoxEntry(entryId);
  const chirps = useShameChirpOptions();
  const { post, remove, release } = useShameBoxActions(entryId);

  if (entry.isLoading) return <Loading />;
  if (entry.error || !entry.data) {
    return <ErrorState message="Couldn't load this Bender Box stay." onRetry={() => entry.refetch()} />;
  }
  const e = entry.data;

  function confirmRelease() {
    const queued = !!e.is_queued;
    Alert.alert(
      queued ? "Cancel this stay?" : "Let them out?",
      queued ? `${e.name}'s queued stay won't happen.` : `${e.name} comes out of the Bender Box now. The chirps stay.`,
      [
      { text: "Cancel", style: "cancel" },
      {
        text: queued ? "Cancel stay" : "Let out",
        onPress: () =>
          release.mutate(undefined, {
            onError: (err) => Alert.alert("Couldn't let them out", String((err as Error).message)),
          }),
      },
      ],
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={entry.isRefetching} onRefresh={() => entry.refetch()} tintColor={colors.gold} />
        }
      >
        <Card accent="public">
          <Text style={styles.headline}>
            🚨 {shameHeadline(e)}
            {isBetaTagged(me, SHAME_BOX) ? <Text style={styles.beta}>  BETA</Text> : null}
          </Text>
          <Text style={styles.reason}>“{e.reason}”</Text>
          <Text style={styles.meta}>
            {e.infraction_date ? `Bender on ${shortDate(e.infraction_date)} · ` : ""}Sent by {e.sent_by} · {e.time_left}
          </Text>
          {e.career?.count ? (
            <View style={styles.careerRow}>
              <CareerBadge career={e.career} />
              <Text style={styles.meta}>{careerLine(e.career)}</Text>
            </View>
          ) : null}
          {e.career ? <BadgeLadder career={e.career} /> : null}
          {e.can_release ? (
            <Button
              label={e.is_queued ? "Cancel this stay" : "Let them out early"}
              variant="secondary"
              onPress={confirmRelease}
              style={styles.release}
            />
          ) : null}
        </Card>

        <Card>
          <Text style={styles.section}>
            Chirps{e.taunts?.length ? ` (${e.taunts.length})` : ""}
          </Text>
          {!e.taunts?.length ? (
            <Text style={styles.meta}>
              {e.is_active ? (e.is_me ? "No chirps yet. Brace yourself." : "No chirps yet — get in there.") : "No chirps."}
            </Text>
          ) : null}
          {e.is_queued ? (
            <Text style={styles.meta}>Chirps open when the stay starts.</Text>
          ) : !e.is_active ? (
            <Text style={styles.meta}>{e.time_left} — the chirping's over.</Text>
          ) : null}
          <View style={styles.thread}>
            <ChirpThread
              taunts={e.taunts ?? []}
              canTaunt={!!e.can_taunt}
              presets={chirps.data?.options ?? chirps.data?.presets}
              busy={post.isPending || remove.isPending}
              placeholder={e.is_me ? "Clap back…" : "Chirp them…"}
              onSend={(text, preset, opts) => post.mutate({ text, preset }, opts)}
              onRemove={(tauntId) => remove.mutate(tauntId)}
            />
          </View>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  careerRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap", marginTop: spacing.xs },
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.md, gap: spacing.md },
  headline: { color: colors.text, fontSize: font.lg, fontWeight: "700" },
  beta: { color: colors.blue, fontSize: font.xs, fontWeight: "700" },
  reason: { color: colors.text, fontSize: font.md, fontStyle: "italic", marginTop: spacing.xs },
  meta: { color: colors.textMuted, fontSize: font.xs, marginTop: spacing.xs },
  release: { marginTop: spacing.sm },
  section: { color: colors.text, fontSize: font.md, fontWeight: "700" },
  thread: { marginTop: spacing.sm, gap: spacing.xs },
});
