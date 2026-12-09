import { useState } from "react";
import { Alert, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";

import { ApiError } from "@/src/api/client";
import type { BenderPending, BenderReport } from "@/src/api/types";
import { CareerBadge, ChoiceChips } from "@/src/components/Bender";
import { Dropdown } from "@/src/components/Dropdown";
import { KeyboardAwareScrollView } from "@/src/components/KeyboardAwareScrollView";
import { Button, Card, ErrorState, Loading } from "@/src/components/ui";
import { useBenderPending, useDecideBenderReport } from "@/src/hooks/queries";
import { shortDate } from "@/src/shameBox";
import { colors, font, radius, spacing } from "@/src/theme";

function errText(err: unknown): string {
  return err instanceof ApiError ? err.detail : String((err as Error)?.message ?? err);
}

/** Bender Reports waiting on this director (server 0.43.0): change anything,
 *  then approve (sends them to the box) or reject. */
export default function BenderApprovalsScreen() {
  const q = useBenderPending();
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState message="Couldn't load Bender Reports." onRetry={() => q.refetch()} />;
  const data = q.data;
  return (
    <KeyboardAwareScrollView
      style={styles.screen}
      contentContainerStyle={styles.body}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} tintColor={colors.gold} />}
    >
      {data.reports.length === 0 ? (
        <Card>
          <Text style={styles.muted}>No Bender Reports waiting on you.</Text>
        </Card>
      ) : (
        <>
          <Text style={styles.muted}>
            Change anything before approving. Approving sends them to the Bender Box. Only directors see who reported.
          </Text>
          {data.reports.map((r) => (
            <ReportCard key={r.id} r={r} data={data} />
          ))}
        </>
      )}
    </KeyboardAwareScrollView>
  );
}

function ReportCard({ r, data }: { r: BenderReport; data: BenderPending }) {
  const { approve, reject } = useDecideBenderReport();
  const [playerId, setPlayerId] = useState(r.player_id);
  const [date, setDate] = useState(r.infraction_date);
  const [reason, setReason] = useState(r.reason);
  const [days, setDays] = useState(r.days);
  const busy = approve.isPending || reject.isPending;
  // The report's own date may be older than the list's 30 days: keep it.
  const dates = data.dates.some((d) => d.value === r.infraction_date)
    ? data.dates
    : [{ value: r.infraction_date, label: shortDate(r.infraction_date) }, ...data.dates];
  const name = data.players.find((p) => p.id === playerId)?.name ?? r.player;

  function doApprove() {
    approve.mutate(
      { id: r.id, edits: { player_id: playerId, infraction_date: date, reason: reason.trim(), days } },
      {
        onSuccess: () =>
          Alert.alert(
            "Approved",
            r.queued_note && playerId === r.player_id
              ? `${name} is up next: the stay starts when their current one ends.`
              : `${name} is in the Bender Box.`,
          ),
        onError: (err) => Alert.alert("Couldn't approve", errText(err)),
      },
    );
  }

  function doReject() {
    Alert.alert("Reject this report?", `The report on ${r.player} goes away. The reporter is told.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Reject",
        style: "destructive",
        onPress: () => reject.mutate({ id: r.id }, { onError: (err) => Alert.alert("Couldn't reject", errText(err)) }),
      },
    ]);
  }

  return (
    <Card accent="director">
      <View style={styles.head}>
        <Text style={styles.name}>🚨 {r.player}</Text>
        <CareerBadge career={r.career} />
      </View>
      <Text style={styles.muted}>
        Reported by {r.reporter}
        {r.skate ? ` · ${r.skate}` : r.director ? ` · to ${r.director}` : ""}
        {r.career?.count ? ` · in the box ${r.career.count} time${r.career.count === 1 ? "" : "s"} before` : ""}
      </Text>

      {r.queued_note ? <Text style={styles.note}>{r.queued_note}</Text> : null}

      <Text style={[styles.label, styles.gap]}>The Bender</Text>
      <Dropdown
        options={data.players.map((p) => ({ value: String(p.id), label: p.name }))}
        value={String(playerId)}
        onChange={(v) => setPlayerId(Number(v))}
      />
      <Text style={[styles.label, styles.gap]}>Date</Text>
      <Dropdown options={dates} value={date} onChange={setDate} />
      <Text style={[styles.label, styles.gap]}>What happened</Text>
      <TextInput
        style={styles.input}
        value={reason}
        onChangeText={setReason}
        maxLength={data.reason_max}
        placeholderTextColor={colors.textMuted}
      />
      <Text style={[styles.label, styles.gap]}>How long</Text>
      <ChoiceChips options={data.durations.map((d) => ({ value: d.days, label: d.label }))} value={days} onChange={setDays} />

      <View style={styles.actions}>
        <Button label={approve.isPending ? "Approving…" : "Approve"} onPress={doApprove} disabled={busy || !reason.trim()} style={styles.action} />
        <Button label="Reject" variant="secondary" onPress={doReject} disabled={busy} style={styles.action} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.md, gap: spacing.md },
  muted: { color: colors.textMuted, fontSize: font.xs },
  note: { color: colors.gold, fontSize: font.xs, fontWeight: "700", marginTop: spacing.sm },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  name: { color: colors.text, fontWeight: "800", fontSize: font.md },
  label: { color: colors.text, fontWeight: "700", fontSize: font.sm, marginBottom: spacing.xs },
  gap: { marginTop: spacing.md },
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
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  action: { flex: 1 },
});
