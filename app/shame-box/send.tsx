import { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useAuth } from "@/src/auth/AuthContext";
import { SHAME_BOX, hasBeta } from "@/src/beta";
import { Tap } from "@/src/components/Tap";
import { Button, Card, ErrorState, Loading } from "@/src/components/ui";
import { useSendToShameBox, useShameBox, useShameBoxPlayers } from "@/src/hooks/queries";
import { sendProblem } from "@/src/shameBox";
import { colors, font, radius, spacing } from "@/src/theme";

/** Directors: pick a player, say why, pick 1 day / 3 days / 1 week. */
export default function SendToShameBoxScreen() {
  const router = useRouter();
  const { me } = useAuth();
  const on = hasBeta(me, SHAME_BOX);
  const box = useShameBox(on);
  const canSend = !!box.data?.can_send;
  const players = useShameBoxPlayers(canSend);
  const send = useSendToShameBox();

  const [query, setQuery] = useState("");
  const [playerId, setPlayerId] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [days, setDays] = useState<number | null>(null);

  const list = useMemo(
    () => [...(players.data?.players ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [players.data],
  );
  const picked = list.find((p) => p.id === playerId) ?? null;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    // A short list keeps the reason and time on screen; search narrows it.
    return (q ? list.filter((p) => p.name.toLowerCase().includes(q)) : list).slice(0, 8);
  }, [list, query]);

  if (box.isLoading || (canSend && players.isLoading)) return <Loading />;
  if (!canSend) return <ErrorState message="Only directors can send someone to the Bender Box." />;
  if (players.error) return <ErrorState message="Couldn't load players." onRetry={() => players.refetch()} />;

  const durations = box.data!.durations;
  const reasonMax = box.data!.reason_max;
  const problem = sendProblem({ playerId, reason, days, reasonMax });

  function submit() {
    if (problem || playerId == null || days == null) return;
    send.mutate(
      { player_id: playerId, reason: reason.trim(), days },
      {
        onSuccess: (entry) => router.replace(`/shame-box/${entry.id}` as never),
        onError: (err) => Alert.alert("Couldn't send", String((err as Error).message)),
      },
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Card>
        <Text style={styles.label}>Player</Text>
        {picked ? (
          <>
            <View style={styles.picked}>
              <Text style={styles.pickedName}>{picked.name}</Text>
              <Tap feedback="row" hitSlop={8} onPress={() => setPlayerId(null)}>
                <Text style={styles.change}>Change</Text>
              </Tap>
            </View>
            {picked.busy ? <Text style={styles.busy}>{picked.busy}</Text> : null}
          </>
        ) : (
          <>
            <TextInput
              style={styles.input}
              value={query}
              onChangeText={setQuery}
              placeholder="Search players…"
              placeholderTextColor={colors.textMuted}
              autoCorrect={false}
            />
            {shown.map((p) => (
              <Tap key={p.id} feedback="row" style={styles.playerRow} onPress={() => setPlayerId(p.id)}>
                <Text style={styles.playerName}>
                  {p.name}
                  {p.busy ? <Text style={styles.muted}>  · in the box</Text> : null}
                </Text>
                <Ionicons name="add-circle-outline" size={18} color={colors.gold} />
              </Tap>
            ))}
            {shown.length === 0 ? <Text style={styles.muted}>No players match.</Text> : null}
            {!query.trim() && list.length > shown.length ? (
              <Text style={styles.more}>Search to find the other {list.length - shown.length} players.</Text>
            ) : null}
          </>
        )}
      </Card>

      <Card>
        <Text style={styles.label}>Why they belong there</Text>
        <TextInput
          style={styles.input}
          value={reason}
          onChangeText={setReason}
          placeholder="Missed an open net from two feet"
          placeholderTextColor={colors.textMuted}
          maxLength={reasonMax}
        />
        <Text style={styles.count}>
          {reason.trim().length}/{reasonMax}
        </Text>
      </Card>

      <Card>
        <Text style={styles.label}>How long</Text>
        <View style={styles.chips}>
          {durations.map((d) => (
            <Tap
              key={d.days}
              style={[styles.chip, days === d.days && styles.chipOn]}
              onPress={() => setDays(d.days)}
            >
              <Text style={[styles.chipText, days === d.days && styles.chipTextOn]}>{d.label}</Text>
            </Tap>
          ))}
        </View>
      </Card>

      <Text style={styles.muted}>
        They get a push. Everyone else sees it on Home. Someone already in the box goes to Up next and starts when
        their stay ends.
      </Text>
      <Button
        label={send.isPending ? "Sending…" : "Send to the Bender Box"}
        onPress={submit}
        disabled={!!problem || send.isPending}
      />
      {problem && (playerId != null || reason || days != null) ? <Text style={styles.muted}>{problem}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.md, gap: spacing.md },
  label: { color: colors.text, fontWeight: "700", fontSize: font.sm, marginBottom: spacing.xs },
  input: {
    backgroundColor: colors.bg,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: font.sm,
  },
  count: { color: colors.textMuted, fontSize: font.xs, alignSelf: "flex-end", marginTop: 4 },
  picked: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pickedName: { color: colors.text, fontSize: font.base, fontWeight: "700" },
  change: { color: colors.gold, fontSize: font.sm },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  playerName: { color: colors.text, fontSize: font.sm },
  muted: { color: colors.textMuted, fontSize: font.xs },
  busy: { color: colors.gold, fontSize: font.xs, fontWeight: "700", marginTop: spacing.xs },
  more: { color: colors.textMuted, fontSize: font.xs, marginTop: spacing.sm },
  chips: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  chipOn: { borderColor: colors.gold, backgroundColor: colors.goldDim },
  chipText: { color: colors.textMuted, fontSize: font.sm },
  chipTextOn: { color: colors.gold, fontWeight: "700" },
});
