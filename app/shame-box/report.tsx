import { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";

import { ApiError } from "@/src/api/client";
import type { BenderReport } from "@/src/api/types";
import { useAuth } from "@/src/auth/AuthContext";
import { SHAME_BOX, hasBeta } from "@/src/beta";
import { ChoiceChips } from "@/src/components/Bender";
import { Dropdown } from "@/src/components/Dropdown";
import { KeyboardAwareScrollView } from "@/src/components/KeyboardAwareScrollView";
import { Tap } from "@/src/components/Tap";
import { Badge, Button, Card, ErrorState, Loading } from "@/src/components/ui";
import { useBenderReportForm, useSubmitBenderReport } from "@/src/hooks/queries";
import { reportProblem, shortDate } from "@/src/shameBox";
import { colors, font, radius, spacing } from "@/src/theme";

function errText(err: unknown): string {
  return err instanceof ApiError ? err.detail : String((err as Error)?.message ?? err);
}

/** File a Bender Report (server 0.43.0, owner 2026-12-09): any player, about
 *  anyone (themselves included), for the skate it happened at. That skate's
 *  Night Director or Assistant Director (or the President / Admins) can
 *  change it, approve it into the box or reject it. Only directors see who
 *  reported. */
export default function BenderReportScreen() {
  const router = useRouter();
  const { me } = useAuth();
  const on = hasBeta(me, SHAME_BOX);
  const q = useBenderReportForm(on);
  const submit = useSubmitBenderReport();

  const [playerId, setPlayerId] = useState<number | null>(null);
  const [nightId, setNightId] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [days, setDays] = useState<number | null>(null);

  if (!on) return <ErrorState message="The Bender Box isn't turned on for you." />;
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState message="Couldn't load the report form." onRetry={() => q.refetch()} />;
  const f = q.data;
  const day = date ?? f.dates[0]?.value ?? null;
  const problem = reportProblem({ playerId, nightId, date: day, reason, days, reasonMax: f.reason_max });
  const touched = playerId != null || nightId != null || !!reason || days != null;

  function send() {
    if (problem || playerId == null || nightId == null || day == null || days == null) return;
    submit.mutate(
      { player_id: playerId, night_id: nightId, infraction_date: day, reason: reason.trim(), days },
      {
        onSuccess: (r) => {
          setPlayerId(null);
          setNightId(null);
          setDate(null);
          setReason("");
          setDays(null);
          if (router.canGoBack()) router.back();
          Alert.alert("Bender Report sent", `It's with the ${r.skate || "skate's"} directors. They'll approve or reject it.`);
        },
        onError: (err) => Alert.alert("Couldn't send", errText(err)),
      },
    );
  }

  return (
    <KeyboardAwareScrollView style={styles.screen} contentContainerStyle={styles.body}>
      <Text style={styles.intro}>
        Report a Bender, yourself included. The skate's directors can change it, approve it into the Bender Box or
        reject it. Only directors see who reported.
      </Text>

      <Card>
        <Text style={styles.label}>The Bender</Text>
        <Dropdown
          options={f.players.map((p) => ({ value: String(p.id), label: p.is_me ? `${p.name} (me)` : p.name }))}
          value={playerId != null ? String(playerId) : null}
          onChange={(v) => setPlayerId(Number(v))}
          placeholder="Pick a player…"
        />

        <Text style={[styles.label, styles.gap]}>Which skate</Text>
        <Dropdown
          options={(f.skates ?? []).map((s) => ({ value: String(s.id), label: s.name }))}
          value={nightId != null ? String(nightId) : null}
          onChange={(v) => setNightId(Number(v))}
          placeholder="Pick the skate…"
        />

        <Text style={[styles.label, styles.gap]}>Date of the Bender</Text>
        <Dropdown options={f.dates} value={day} onChange={setDate} />

        <Text style={[styles.label, styles.gap]}>What was the Bender?</Text>
        <TextInput
          style={styles.input}
          value={reason}
          onChangeText={setReason}
          placeholder="Fanned on an empty net"
          placeholderTextColor={colors.textMuted}
          maxLength={f.reason_max}
        />
        <Text style={styles.count}>
          {reason.trim().length}/{f.reason_max}
        </Text>

        <Text style={styles.label}>How long in the box</Text>
        <ChoiceChips options={f.durations.map((d) => ({ value: d.days, label: d.label }))} value={days} onChange={setDays} />
      </Card>

      <Button
        label={submit.isPending ? "Sending…" : "Send to the skate's directors"}
        onPress={send}
        disabled={!!problem || submit.isPending}
      />
      {problem && touched ? <Text style={styles.muted}>{problem}</Text> : null}

      {f.my_reports.length > 0 ? (
        <Card>
          <Text style={styles.label}>Your reports</Text>
          {f.my_reports.map((r) => (
            <MyReport key={r.id} r={r} onOpen={r.entry_id ? () => router.push(`/shame-box/${r.entry_id}` as never) : undefined} />
          ))}
        </Card>
      ) : null}
    </KeyboardAwareScrollView>
  );
}

function MyReport({ r, onOpen }: { r: BenderReport; onOpen?: () => void }) {
  const tone = r.status === "approved" ? "good" : r.status === "rejected" ? "bad" : "caution";
  return (
    <Tap feedback="row" style={styles.report} onPress={onOpen} disabled={!onOpen}>
      <View style={styles.reportText}>
        <Text style={styles.reportName}>{r.player}</Text>
        <Text style={styles.reportReason}>“{r.reason}”</Text>
        <Text style={styles.muted}>
          {shortDate(r.infraction_date)}
          {r.skate ? ` · ${r.skate}` : r.director ? ` · to ${r.director}` : ""}
        </Text>
      </View>
      <Badge text={r.status_label} tone={tone} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.md, gap: spacing.md },
  intro: { color: colors.textMuted, fontSize: font.sm },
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
  count: { color: colors.textMuted, fontSize: font.xs, alignSelf: "flex-end", marginTop: 4, marginBottom: spacing.sm },
  muted: { color: colors.textMuted, fontSize: font.xs },
  report: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  reportText: { flex: 1, gap: 2 },
  reportName: { color: colors.text, fontWeight: "700", fontSize: font.sm },
  reportReason: { color: colors.text, fontSize: font.sm, fontStyle: "italic" },
});
