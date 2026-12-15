import { type ComponentProps, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useQueryClient } from "@tanstack/react-query";

import { API_BASE, ApiError } from "@/src/api/client";
import * as api from "@/src/api/endpoints";
import type {
  TeamEvent,
  TeamLineup,
  TeamLineupAction,
  TeamLineupGoalie,
  TeamLineupPlayer,
} from "@/src/api/types";
import { Dropdown } from "@/src/components/Dropdown";
import { useToast } from "@/src/components/Toast";
import { Badge, Button, Card, ErrorState, Loading, Tap } from "@/src/components/ui";
import { tapHaptic } from "@/src/haptics";
import { useBusy } from "@/src/hooks/useBusy";
import {
  keys,
  useResetJerseys,
  useTeamEvents,
  useTeamLineup,
  useTeamLineupVersion,
} from "@/src/hooks/queries";
import {
  CONFLICT_TEXT,
  actionFailureText,
  conflictLineup,
  hasEdge,
  lineupMoves,
  nameOf,
  optimisticMove,
  partnersOf,
  syncNote,
  teamRows,
  type Team,
} from "@/src/teams/lineup";
import { PDF_GOLD, asImageDataUri, firstLogo, imageMime, pdfLogoCandidates } from "@/src/pdfLogo";
import { balanceMessage } from "@/src/teams/moves";
import {
  SKILL_PARTS,
  healthBarParts,
  matchup,
  skillEdges,
  teamHealth,
  teamSkillAverages,
  teamSkillPoints,
} from "@/src/teams/ratingBar";
import { useRatingBarsPref } from "@/src/teams/ratingBarsPref";
import { useAuth } from "@/src/auth/AuthContext";
import { EFFORT, TEAM_BREAKDOWN, hasBeta, isBetaTagged } from "@/src/beta";
import { EFFORT_BAR_COLOR, effortEdge, effortPct, effortText, teamEffort } from "@/src/teams/effort";
import { colors, font, radius, spacing } from "@/src/theme";
import { NameBadge } from "@/src/components/NameBadge";

// The Team Generator shows the event's ONE lineup, which lives on the server
// (0.34+) and is the same one the website shows: every edit is sent there
// with the version this screen last saw, and while the screen is focused
// and the app is in the foreground it polls the version every 5 s, so a
// change made on the website (or another phone, or a new RSVP) shows up
// here with an "Updated by …" toast. A stale edit comes back 409 with the
// current teams ("Teams changed on another device — reloaded."). Nothing is
// balanced on the phone: if the server can't be reached, the screen says so.

type Opts = {
  /** Toast after success; gets the lineup before and after. */
  message?: string | ((before: TeamLineup, after: TeamLineup) => string);
  /** Show this lineup right away (a hand move), roll back on failure. */
  optimistic?: TeamLineup;
  /** Rows to flash instead of the computed moves. */
  flashIds?: string[];
};

export default function TeamGeneratorScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ event?: string }>();
  const [ratingBarsPref, setRatingBars] = useRatingBarsPref();
  // "Team breakdown" is a Beta feature (1.8.3): no switch, no summary without it.
  const { me, refreshMe } = useAuth();
  // Pick up a Beta switch flipped in admin without restarting the app.
  useFocusEffect(
    useCallback(() => {
      void refreshMe().catch(() => {});
    }, [refreshMe]),
  );
  const breakdownBeta = hasBeta(me, TEAM_BREAKDOWN);
  const effortBeta = hasBeta(me, EFFORT);
  const ratingBars = breakdownBeta && ratingBarsPref;
  const qc = useQueryClient();
  const events = useTeamEvents();
  const [eventId, setEventId] = useState<number | null>(
    params.event ? Number(params.event) : null,
  );
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const lineupQ = useTeamLineup(eventId);
  const lineup = lineupQ.data ?? null;
  const versionQ = useTeamLineupVersion(eventId, focused && !!lineup);
  const resetJerseysMutation = useResetJerseys(eventId ?? 0);
  const [note, setNote] = useState("");
  const [pick, setPick] = useState<null | { mode: "pair" | "split"; first: string | null }>(null);
  const toast = useToast();
  const busy = useBusy();
  // Edits in flight: a poll result is ignored meanwhile (the edit's own
  // response is newer).
  const pending = useRef(0);

  // Rows that just changed team get a brief gold highlight (~1 s).
  const [flash, setFlash] = useState<Set<string>>(() => new Set());
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashRows = useCallback((ids: string[]) => {
    if (!ids.length) return;
    if (flashTimer.current) clearTimeout(flashTimer.current);
    setFlash(new Set(ids));
    flashTimer.current = setTimeout(() => setFlash(new Set()), 1000);
  }, []);
  useEffect(() => () => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
  }, []);

  const setLineup = useCallback(
    (next: TeamLineup) => {
      if (eventId != null) qc.setQueryData(keys.teamLineup(eventId), next);
    },
    [qc, eventId],
  );

  // Someone else changed the teams (the website, another phone, a new RSVP):
  // reload and say who.
  const polledVersion = versionQ.data?.version;
  useEffect(() => {
    if (polledVersion == null || !lineup || polledVersion === lineup.version || pending.current) return;
    const before = lineup;
    lineupQ.refetch().then((r) => {
      if (!r.data || r.data.version === before.version || pending.current) return;
      flashRows(lineupMoves(before, r.data));
      toast.show(syncNote(r.data), "info");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polledVersion]);

  async function act(action: TeamLineupAction, opts: Opts = {}) {
    if (eventId == null || !lineup) return;
    const before = lineup;
    if (opts.optimistic) setLineup(opts.optimistic);
    pending.current += 1;
    try {
      const next = await api.postTeamLineupAction(eventId, before.version, action);
      setLineup(next);
      flashRows(opts.flashIds ?? lineupMoves(before, next));
      if (opts.message) {
        toast.show(typeof opts.message === "function" ? opts.message(before, next) : opts.message);
      }
    } catch (e) {
      const current = conflictLineup(e);
      if (current) {
        setLineup(current);
        toast.show(CONFLICT_TEXT, "info");
      } else {
        setLineup(before);
        if (e instanceof ApiError && e.status === 400) Alert.alert("Not changed", e.detail);
        else
          Alert.alert(
            "Teams not changed",
            e instanceof ApiError ? actionFailureText(e.status, e.detail) : actionFailureText(null),
          );
      }
    } finally {
      pending.current -= 1;
    }
  }

  const run = (key: string, action: TeamLineupAction, opts?: Opts) => busy.run(key, () => act(action, opts));
  const balanced = (before: TeamLineup, after: TeamLineup) =>
    balanceMessage(true, lineupMoves(before, after).length);

  function onMove(id: string) {
    if (!lineup) return;
    const optimistic = optimisticMove(lineup, id);
    flashRows([id]);
    void act({ action: "move", player: id }, { optimistic, flashIds: [id] });
  }

  function onToggleLock(p: TeamLineupPlayer) {
    void act(
      { action: "set_lock", player: p.id, locked: !p.locked },
      { message: p.locked ? `Unlocked ${p.name}` : `Locked ${p.name} to ${p.team}` },
    );
  }

  function onPickPlayer(id: string) {
    if (!pick || !lineup) return;
    if (!pick.first) return setPick({ ...pick, first: id });
    if (pick.first === id) return setPick(null);
    const [a, b] = [pick.first, id];
    setPick(null);
    const label = `${nameOf(lineup, a)} ${pick.mode === "pair" ? "+" : "/"} ${nameOf(lineup, b)}`;
    if (pick.mode === "pair") {
      if (hasEdge(lineup.splits, a, b)) {
        return Alert.alert("Already split", "These two are set to keep apart — remove that split first.");
      }
      if (hasEdge(lineup.pairs, a, b)) return toast.show("Already paired", "info");
      void run("pair", { action: "pair_add", a, b }, { message: (x, y) => `Paired ${label} · ${balanced(x, y)}` });
    } else {
      if (hasEdge(lineup.pairs, a, b)) {
        return Alert.alert("Already paired", "These two are set to keep together — remove that pairing first.");
      }
      if (hasEdge(lineup.splits, a, b)) return toast.show("Already split", "info");
      void run("pair", { action: "split_add", a, b }, { message: (x, y) => `Split ${label} · ${balanced(x, y)}` });
    }
  }

  function onUnlock() {
    Alert.alert(
      "Unlock teams?",
      "Auto-balance and pair/split changes will be able to move players again.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unlock",
          style: "destructive",
          onPress: () => void run("lock", { action: "unlock_teams" }, { message: "Teams unlocked" }),
        },
      ],
    );
  }

  async function onSave() {
    if (eventId == null || !lineup) return;
    await busy.run("save", async () => {
      try {
        await api.saveTeamLineup(eventId, lineup.version, note.trim());
        qc.invalidateQueries({ queryKey: keys.teamHistory(eventId) });
        setNote("");
        toast.show("Saved to history");
      } catch (e) {
        const current = conflictLineup(e);
        if (current) {
          setLineup(current);
          Alert.alert(CONFLICT_TEXT, "Nothing was saved — check the teams and save again.");
        } else {
          Alert.alert("Couldn't save", e instanceof ApiError ? actionFailureText(e.status, e.detail) : actionFailureText(null));
        }
      }
    });
  }

  function onPush() {
    if (eventId == null || !lineup) return;
    const n = lineup.gold.length + lineup.black.length;
    Alert.alert(
      "Push to players",
      `Push these teams to ${n} player${n === 1 ? "" : "s"}? They'll get a notification and see it on their home screen.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Push",
          onPress: () =>
            busy.run("push", async () => {
              try {
                const res = await api.publishTeamLineup(eventId, lineup.version, note.trim());
                setLineup(res.lineup);
                qc.invalidateQueries({ queryKey: keys.teamHistory(eventId) });
                qc.invalidateQueries({ queryKey: keys.event(eventId) }); // team_assignment
                qc.invalidateQueries({ queryKey: keys.home });
                Alert.alert("Teams pushed", `Notified ${res.notified} of ${res.recipients} players.`);
              } catch (e) {
                const current = conflictLineup(e);
                if (current) {
                  setLineup(current);
                  Alert.alert(CONFLICT_TEXT, "Nothing was pushed — check the teams and push again.");
                } else {
                  Alert.alert("Couldn't push", e instanceof ApiError ? actionFailureText(e.status, e.detail) : actionFailureText(null));
                }
              }
            }),
        },
      ],
    );
  }

  function onResetJerseys() {
    if (eventId == null) return;
    Alert.alert(
      "Reset jerseys?",
      "Players who already saw their Gold/Black assignment will stop seeing it — the card just " +
        "disappears next time they open the app or refresh. No notification is sent. This doesn't " +
        "touch your teams or pairs/splits in the generator; you can push again anytime.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            try {
              const res = await resetJerseysMutation.mutateAsync();
              Alert.alert(
                res.cleared ? "Jerseys reset" : "Nothing to reset",
                res.cleared
                  ? "Players no longer see a team assignment for this event."
                  : "Nothing was published for this event.",
              );
            } catch (e) {
              Alert.alert("Couldn't reset jerseys", e instanceof ApiError ? e.detail : "Try again.");
            }
          },
        },
      ],
    );
  }

  async function onExportPdf() {
    if (!lineup) return;
    const evt = events.data?.find((e) => e.id === eventId);
    // Embedded, not a remote <img>: expo-print doesn't wait for remote images.
    const logo = await fetchPdfLogo(pdfLogoCandidates(evt, API_BASE));
    const html = teamsPdfHtml({
      poolName: eventLabel(evt),
      poolDescription: evt?.date ? `Event Date: ${evt.date}` : "",
      nightImageUrl: logo,
      goldNames: teamRows(lineup, "Gold").map((p) => p.name),
      blackNames: teamRows(lineup, "Black").map((p) => p.name),
      goldGoalie: lineup.gold_goalie?.name,
      blackGoalie: lineup.black_goalie?.name,
    });
    try {
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
      }
    } catch {
      Alert.alert("PDF export failed", "Try again.");
    }
  }

  const lockedCount = lineup ? lineup.players.filter((p) => p.locked).length : 0;
  const loadError =
    lineupQ.error instanceof ApiError && lineupQ.error.status === 404
      ? "This server doesn't have shared teams yet — it needs the 0.34 update. Teams aren't balanced on the phone."
      : lineupQ.error instanceof ApiError && lineupQ.error.status === 403
        ? lineupQ.error.detail
        : "Couldn't load the teams from the server. Check your connection and try again.";

  return (
    <>
      <Stack.Screen options={{ title: "Team generator" }} />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {events.isLoading ? (
          <Loading label="Loading…" />
        ) : events.isError ? (
          <ErrorState
            message={events.error instanceof ApiError ? events.error.detail : "Couldn't load."}
            onRetry={() => events.refetch()}
          />
        ) : (events.data ?? []).length === 0 ? (
          <Text style={styles.hint}>No active events you can balance.</Text>
        ) : (
          <>
            <View style={styles.pickerWrap}>
              <Dropdown
                style={styles.picker}
                placeholder="Choose an event…"
                value={eventId != null ? String(eventId) : null}
                options={(events.data ?? []).map((e) => ({
                  value: String(e.id),
                  label: e.display_name,
                }))}
                onChange={(v) => {
                  setEventId(Number(v));
                  setPick(null);
                }}
              />
              <Button
                label="History"
                variant="secondary"
                onPress={() =>
                  router.push(
                    (eventId != null
                      ? `/teams/history?event=${eventId}`
                      : "/teams/history") as never,
                  )
                }
                style={styles.historyBtn}
              />
            </View>

            {eventId == null ? (
              <Text style={styles.hint}>Pick an event to see its teams.</Text>
            ) : lineupQ.isLoading ? (
              <Loading label="Loading teams…" />
            ) : !lineup ? (
              <ErrorState message={loadError} onRetry={() => lineupQ.refetch()} />
            ) : (
              <>
                <Text style={styles.count}>
                  {lineup.roster_count} on roster · {lineup.present_count} present
                </Text>
                {lineup.locked ? (
                  <Text style={styles.lockStatus}>
                    🔒 Teams locked{lineup.locked_by ? ` by ${lineup.locked_by}` : ""}
                  </Text>
                ) : null}
                <Text style={styles.syncNote}>
                  Shared with the website — changes show on both.
                </Text>

                {/* Fixed layout: Auto-balance on its own full-width row, then
                    Present only + Refresh, then Lock / Swap… / Clear locks —
                    nothing moves under the finger between taps. */}
                <View style={styles.toolGrid}>
                  <BarBtn
                    label="Auto-balance"
                    gold
                    grid
                    wide
                    busy={busy.isBusy("balance")}
                    onPress={() => void run("balance", { action: "balance" }, { message: balanced })}
                  />
                  <BarBtn
                    label={`Present only: ${lineup.present_only ? "On" : "Off"}`}
                    gold={lineup.present_only}
                    grid
                    busy={busy.isBusy("present")}
                    onPress={() =>
                      void run(
                        "present",
                        { action: "present_only", on: !lineup.present_only },
                        { message: (x, y) => `Present only ${y.present_only ? "on" : "off"} · ${balanced(x, y)}` },
                      )
                    }
                  />
                  <BarBtn
                    label="Refresh"
                    grid
                    busy={busy.isBusy("refresh")}
                    onPress={() =>
                      void run(
                        "refresh",
                        { action: "refresh" },
                        {
                          message: (x, y) =>
                            y.locked
                              ? "Refreshed: teams are locked — roster changes added"
                              : `Refreshed · ${balanced(x, y)}`,
                        },
                      )
                    }
                  />
                  {/* Shows the STATE (owner, 2026-10-11): dark "Teams Unlocked"
                      with an open padlock, gold "Teams Locked" with a closed
                      one. Tapping toggles, as before. */}
                  <BarBtn
                    label={lineup.locked ? "Teams Locked" : "Teams Unlocked"}
                    icon={lineup.locked ? "lock-closed" : "lock-open"}
                    gold={lineup.locked}
                    toggle={{
                      checked: lineup.locked,
                      hint: lineup.locked ? "Double-tap to unlock teams" : "Double-tap to lock teams",
                    }}
                    grid
                    busy={busy.isBusy("lock")}
                    onPress={
                      lineup.locked
                        ? onUnlock
                        : () => void run("lock", { action: "lock_teams" }, { message: "Teams locked" })
                    }
                  />
                  <BarBtn
                    label="Swap teams"
                    grid
                    onPress={() => void act({ action: "swap_teams" }, { message: "Teams swapped" })}
                  />
                  <BarBtn
                    label="Swap goalies"
                    grid
                    onPress={() =>
                      !lineup.gold_goalie && !lineup.black_goalie
                        ? toast.show("No goalies to swap", "info")
                        : void act({ action: "swap_goalies" }, { message: "Goalies swapped" })
                    }
                  />
                  <BarBtn
                    label="Clear locks"
                    grid
                    onPress={() =>
                      void act(
                        { action: "clear_locks" },
                        {
                          message: lockedCount
                            ? `Cleared ${lockedCount} lock${lockedCount === 1 ? "" : "s"}`
                            : "No locks to clear",
                        },
                      )
                    }
                  />
                </View>

                <Card style={styles.psCard}>
                  <Text style={styles.psTitle}>Pair &amp; Split</Text>
                  <Text style={styles.psHint}>
                    Tap Pair or Split, then tap the two players. The teams re-balance right away.
                  </Text>
                  <View style={styles.bar}>
                    <BarBtn
                      label="🔗 Pair"
                      active={pick?.mode === "pair"}
                      onPress={() => setPick(pick?.mode === "pair" ? null : { mode: "pair", first: null })}
                    />
                    <BarBtn
                      label="✂️ Split"
                      active={pick?.mode === "split"}
                      onPress={() => setPick(pick?.mode === "split" ? null : { mode: "split", first: null })}
                    />
                    {lineup.pairs.length + lineup.splits.length > 0 ? (
                      <BarBtn
                        label="Clear pairs/splits"
                        busy={busy.isBusy("pair")}
                        onPress={() =>
                          void run(
                            "pair",
                            { action: "clear_pairs_splits" },
                            { message: (x, y) => `Pairs and splits cleared · ${balanced(x, y)}` },
                          )
                        }
                      />
                    ) : null}
                  </View>
                  {pick ? (
                    <Text style={styles.psPrompt}>
                      {pick.first ? `${nameOf(lineup, pick.first)} + tap another…` : "Tap the first player…"}
                    </Text>
                  ) : null}
                  {lineup.pairs.map(([a, b]) => (
                    <Chip
                      key={`p${a}-${b}`}
                      text={`🔗 ${nameOf(lineup, a)} ↔ ${nameOf(lineup, b)}`}
                      onX={() =>
                        void run(
                          "pair",
                          { action: "pair_remove", a, b },
                          { message: (x, y) => `Pair removed · ${balanced(x, y)}` },
                        )
                      }
                    />
                  ))}
                  {lineup.splits.map(([a, b]) => (
                    <Chip
                      key={`s${a}-${b}`}
                      text={`✂️ ${nameOf(lineup, a)} ↔ ${nameOf(lineup, b)}`}
                      tone="split"
                      onX={() =>
                        void run(
                          "pair",
                          { action: "split_remove", a, b },
                          { message: (x, y) => `Split removed · ${balanced(x, y)}` },
                        )
                      }
                    />
                  ))}
                </Card>

                {breakdownBeta && lineup.players.some((p) => p.skills) ? (
                  <View style={styles.legendBlock}>
                    <View style={styles.legendToggleRow}>
                      <Text style={styles.legendToggle}>Team breakdown</Text>
                      {isBetaTagged(me, TEAM_BREAKDOWN) ? <Badge text="BETA" tone="info" /> : null}
                      <Switch
                        value={ratingBars}
                        onValueChange={setRatingBars}
                        trackColor={{ true: colors.gold, false: colors.border }}
                        thumbColor="#fff"
                        style={styles.legendSwitch}
                        accessibilityLabel="Team breakdown"
                      />
                    </View>
                    {ratingBars ? (
                      <View style={styles.legend}>
                        {SKILL_PARTS.map((s) => (
                          <View
                            key={s.key}
                            style={styles.legendItem}
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                          >
                            <View style={[styles.legendSwatch, { backgroundColor: s.swatch }]} />
                            <Text style={styles.legendText}>{s.label}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : null}
                <View style={styles.teams}>
                  {(["Gold", "Black"] as Team[]).map((team) => (
                    <TeamCol
                      key={team}
                      name={team}
                      players={teamRows(lineup, team)}
                      otherCount={teamRows(lineup, team === "Gold" ? "Black" : "Gold").length}
                      otherPlayers={teamRows(lineup, team === "Gold" ? "Black" : "Gold")}
                      otherTotal={team === "Gold" ? lineup.black_total : lineup.gold_total}
                      goalie={team === "Gold" ? lineup.gold_goalie : lineup.black_goalie}
                      total={team === "Gold" ? lineup.gold_total : lineup.black_total}
                      pick={pick}
                      flash={flash}
                      pairPartners={(k) => partnersOf(lineup.pairs, k)}
                      splitPartners={(k) => partnersOf(lineup.splits, k)}
                      onMove={onMove}
                      onLock={onToggleLock}
                      onPick={onPickPlayer}
                      showBars={ratingBars}
                      showEffort={effortBeta}
                      effortTagged={isBetaTagged(me, EFFORT)}
                    />
                  ))}
                </View>

                <Card>
                  <TextInput
                    style={styles.noteInput}
                    placeholder="Note (optional)"
                    placeholderTextColor={colors.textMuted}
                    value={note}
                    onChangeText={setNote}
                  />
                  <View style={styles.saveActions}>
                    <Button
                      label="Push to players"
                      onPress={onPush}
                      loading={busy.isBusy("push")}
                      style={styles.wideBtn}
                    />
                    {lineup.published_at ? (
                      <Button
                        label="Reset jerseys"
                        variant="secondary"
                        onPress={onResetJerseys}
                        loading={resetJerseysMutation.isPending}
                        style={styles.wideBtn}
                      />
                    ) : null}
                    <Button
                      label="Save to history"
                      variant="secondary"
                      onPress={onSave}
                      loading={busy.isBusy("save")}
                      style={styles.wideBtn}
                    />
                    <Button
                      label="Export PDF"
                      variant="secondary"
                      onPress={onExportPdf}
                      style={styles.wideBtn}
                    />
                  </View>
                </Card>
              </>
            )}
          </>
        )}
      </ScrollView>
    </>
  );
}

// Pressed = dimmed + shrunk with a light haptic (Tap). `busy` = a network
// action is running: spinner, inert, so a second tap can't fire it again.
// Looks: dark (white text) by default; `gold` = solid gold, black text (the
// website's .btn.gold — Lock Teams / Present only when on); `active` = gold
// outline on dark, gold text (Pair / Split while picking). `icon` sits
// before the label in the text colour; `toggle` makes it an a11y switch
// (label = state, hint = what a tap does).
function BarBtn({
  label,
  icon,
  toggle,
  onPress,
  active,
  gold,
  grid,
  wide,
  busy,
}: {
  label: string;
  icon?: ComponentProps<typeof Ionicons>["name"];
  toggle?: { checked: boolean; hint: string };
  onPress: () => void;
  active?: boolean;
  gold?: boolean;
  grid?: boolean;
  /** Grid only: a whole row to itself. */
  wide?: boolean;
  busy?: boolean;
}) {
  const textColor = gold ? colors.goldText : active ? colors.gold : colors.text;
  return (
    <Tap
      onPress={onPress}
      haptic
      disabled={busy}
      accessibilityRole={toggle ? "switch" : "button"}
      accessibilityLabel={label}
      accessibilityHint={toggle?.hint}
      accessibilityState={{ busy: !!busy, disabled: !!busy, checked: toggle ? toggle.checked : undefined }}
      style={[
        styles.barBtn,
        grid && styles.barBtnGrid,
        grid && wide && styles.barBtnWide,
        gold && styles.barBtnGold,
        active && styles.barBtnActive,
        busy && styles.barBtnBusy,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <View style={styles.barBtnRow}>
          {icon ? <Ionicons name={icon} size={15} color={textColor} /> : null}
          <Text style={[styles.barBtnText, { color: textColor }]}>{label}</Text>
        </View>
      )}
    </Tap>
  );
}

/** Under the Team Rating (owner 2026-11-20). The bar's label is the
 *  matchup: "Even" when the Team Ratings are within 2 points, otherwise
 *  "Stronger / Weaker by N" with an amber outline. Below it, the Team Rating
 *  points each skill adds, ▲/▼ against the other team, and — only when it
 *  fires — whether this team is heavy or light on one skill. */
function TeamSkills({
  players,
  showBar,
  total,
  otherPlayers,
  otherTotal,
}: {
  players: TeamLineupPlayer[];
  showBar: boolean;
  total: number;
  otherPlayers: TeamLineupPlayer[];
  otherTotal: number;
}) {
  const team = teamSkillAverages(players);
  // The Team breakdown switch hides the whole team summary.
  if (!team || !showBar) return null;
  const game = matchup(total, otherTotal);
  const health = teamHealth(team.skills);
  const points = teamSkillPoints(players);
  const edges = skillEdges(points, teamSkillPoints(otherPlayers));
  return (
    <View
      style={styles.teamSkills}
      accessible
      accessibilityLabel={`${game.label}. Rating points: ${SKILL_PARTS.map(
        (s) =>
          `${s.label} ${points[s.key].toFixed(1)}${edges[s.key] === "up" ? ", ahead" : edges[s.key] === "down" ? ", behind" : ""}`,
      ).join("; ")}.${health.label !== "Balanced" ? ` ${health.label}.` : ""}`}
    >
      <View style={[styles.teamBar, game.tone !== "even" && styles.teamBarUneven]}>
        <View style={styles.barBack} pointerEvents="none">
          {healthBarParts(team.skills).map((part, i) => (
            <View
              key={part.key}
              style={[{ width: `${part.pct}%`, backgroundColor: part.color }, i < 3 && styles.barGap]}
            />
          ))}
        </View>
        <Text style={[styles.teamBarText, styles.overBar]} numberOfLines={1}>
          {game.label}
        </Text>
      </View>
      <View style={styles.teamSkillRow}>
        {SKILL_PARTS.map((s) => (
          <View key={s.key} style={styles.teamSkillItem}>
            <View style={[styles.legendSwatch, { backgroundColor: s.swatch }]} />
            <Text style={styles.teamSkillValue}>
              {points[s.key].toFixed(1)}
              {edges[s.key] ? (
                <Text style={edges[s.key] === "up" ? styles.edgeUp : styles.edgeDown}>
                  {edges[s.key] === "up" ? "▲" : "▼"}
                </Text>
              ) : null}
            </Text>
          </View>
        ))}
      </View>
      {health.label !== "Balanced" ? <Text style={styles.mixNote}>{health.label}</Text> : null}
    </View>
  );
}

/** Effort bar behind a name (Beta "effort"): effort out of 5, no bar when
 *  not rated. */
function EffortBar({ effort }: { effort?: number | null }) {
  const pct = effortPct(effort);
  if (pct == null) return null;
  return (
    <View style={styles.barBack} pointerEvents="none">
      <View style={{ width: `${pct}%`, backgroundColor: EFFORT_BAR_COLOR }} />
    </View>
  );
}

/** A team's Effort total and average, ▲/▼ against the other team (Beta). */
function EffortLine({
  players,
  otherPlayers,
  tagged,
}: {
  players: TeamLineupPlayer[];
  otherPlayers: TeamLineupPlayer[];
  tagged: boolean;
}) {
  const mine = teamEffort(players);
  const edge = effortEdge(mine, teamEffort(otherPlayers));
  return (
    <Text style={styles.colTotal}>
      {effortText(mine)}
      {edge === "up" ? <Text style={styles.effortUp} accessibilityLabel=", more than the other team"> ▲</Text> : null}
      {edge === "down" ? <Text style={styles.effortDown} accessibilityLabel=", less than the other team"> ▼</Text> : null}
      {tagged ? <Text style={styles.effortBeta}>  BETA</Text> : null}
    </Text>
  );
}

function TeamCol({
  name,
  players,
  goalie,
  total,
  pick,
  flash,
  pairPartners,
  splitPartners,
  onMove,
  onLock,
  onPick,
  showBars = true,
  showEffort = false,
  effortTagged = false,
  otherCount,
  otherPlayers,
  otherTotal,
}: {
  name: Team;
  /** Skaters on the other team, for the "+1" flag (owner 2026-11-20). */
  otherCount: number;
  /** The other team, for the matchup label and ▲/▼ (owner 2026-11-20). */
  otherPlayers: TeamLineupPlayer[];
  otherTotal: number;
  /** The "Team breakdown" switch (this phone). */
  showBars?: boolean;
  /** Effort bars + team Effort line (Beta "effort", 1.8.3). */
  showEffort?: boolean;
  /** Effort still in Beta for this user: show the BETA tag. */
  effortTagged?: boolean;
  /** Roster order, skating goalies first (lineup.teamRows). */
  players: TeamLineupPlayer[];
  goalie: TeamLineupGoalie | null;
  total: number;
  pick: null | { mode: "pair" | "split"; first: string | null };
  flash: Set<string>;
  pairPartners: (k: string) => string[];
  splitPartners: (k: string) => string[];
  onMove: (id: string) => void;
  onLock: (p: TeamLineupPlayer) => void;
  onPick: (id: string) => void;
}) {
  return (
    <View style={[styles.col, name === "Gold" ? styles.colGold : styles.colBlack]}>
      <Text style={[styles.colHead, name === "Gold" && { color: colors.gold }]}>{name} Team</Text>
      {/* Skater count, and +N on the bigger team (owner 2026-11-20): the
          average treats both teams as the same size, so say when they aren't.
          Shown with Team breakdown off too. */}
      <Text style={styles.colTotal}>Team Rating: {total.toFixed(2)}</Text>
      <Text style={styles.colTotal}>
        {players.length} skater{players.length === 1 ? "" : "s"}
        {players.length > otherCount ? (
          <Text style={styles.extraSkaters} accessibilityLabel={`${players.length - otherCount} more than the other team`}>
            {" "}+{players.length - otherCount}
          </Text>
        ) : null}
      </Text>
      {showEffort ? <EffortLine players={players} otherPlayers={otherPlayers} tagged={effortTagged} /> : null}
      <TeamSkills
        players={players}
        showBar={showBars}
        total={total}
        otherPlayers={otherPlayers}
        otherTotal={otherTotal}
      />

      {goalie ? (
        <View style={styles.pRow}>
          <View style={styles.pTapArea}>
            {showEffort ? <EffortBar effort={goalie.effort} /> : null}
            <View style={styles.nameLine}>
              <Text style={[styles.pName, styles.overBar, styles.nameShrink]} numberOfLines={1}>
                {goalie.name}
              </Text>
              <NameBadge userId={goalie.user_id} small />
              <Text style={[styles.pName, styles.overBar]}>
                {" "}
                <Text style={styles.gBadge}>G</Text>
                {goalie.pending ? <Text style={styles.pendingTag}> ?</Text> : null}
              </Text>
            </View>
          </View>
          <Text style={styles.pRate}>{Number(goalie.rating || 0).toFixed(2)}</Text>
        </View>
      ) : null}

      {players.map((p) => {
        const k = p.id;
        const selected = pick?.first === k;
        const paired = pairPartners(k).length > 0;
        const split = splitPartners(k).length > 0;
        return (
          <View
            key={k}
            style={[styles.pRow, flash.has(k) && styles.pRowFlash, selected && styles.pRowSel]}
          >
            <Tap
              feedback="row"
              style={styles.pTapArea}
              onPress={() => (pick ? onPick(k) : onMove(k))}
              accessibilityHint={showEffort && p.effort != null ? `Effort ${p.effort.toFixed(2)} of 5` : undefined}
            >
              {showEffort ? <EffortBar effort={p.effort} /> : null}
              <View style={styles.nameLine}>
              <Text style={[styles.pName, styles.overBar, styles.nameShrink]} numberOfLines={1}>
                {p.name}
              </Text>
              <NameBadge userId={p.user_id} small />
              <Text style={[styles.pName, styles.overBar]} numberOfLines={1}>
                {p.is_goalie ? <Text style={styles.gBadge}> G</Text> : null}
                {paired ? " 🔗" : ""}
                {split ? " ✂️" : ""}
                {/* Promoted off the waitlist, not confirmed yet (server 0.36.0+). */}
                {p.pending ? <Text style={styles.pendingTag} accessibilityLabel="not confirmed yet"> ?</Text> : null}
                {p.is_new ? <Text style={styles.newTag}> new</Text> : null}
              </Text>
              </View>
            </Tap>
            <Text style={styles.pRate}>{p.rating.toFixed(2)}</Text>
            <Tap
              feedback="icon"
              onPress={() => {
                tapHaptic();
                onLock(p);
              }}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`${p.locked ? "Unlock" : "Lock"} ${p.name}`}
            >
              <Ionicons
                name={p.locked ? "lock-closed" : "lock-open-outline"}
                size={15}
                color={p.locked ? colors.gold : colors.textMuted}
              />
            </Tap>
            <Tap
              feedback="icon"
              onPress={() => onMove(k)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Move ${p.name} to ${name === "Gold" ? "Black" : "Gold"}`}
            >
              <Ionicons name="swap-horizontal" size={16} color={colors.textMuted} />
            </Tap>
          </View>
        );
      })}
    </View>
  );
}

function Chip({
  text,
  tone,
  onX,
}: {
  text: string;
  tone?: "split";
  onX: () => void;
}) {
  return (
    <View style={[styles.constraint, tone === "split" && styles.constraintSplit]}>
      <Text style={styles.constraintText}>{text}</Text>
      <Tap feedback="icon" onPress={onX} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${text}`}>
        <Ionicons name="close" size={15} color={colors.textMuted} />
      </Tap>
    </View>
  );
}

function eventLabel(evt?: TeamEvent) {
  if (!evt) return "OBH Teams";
  let when = "";
  try {
    const d = new Date(`${evt.date}T00:00:00`).toLocaleDateString();
    const t = evt.start_time
      ? new Date(`1970-01-01T${evt.start_time}`).toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        })
      : "";
    when = [d, t].filter(Boolean).join(" ");
  } catch {
    when = evt.date;
  }
  return `${evt.display_name}${when ? ` — ${when}` : ""}`;
}

/** The first candidate that downloads as an image within 5 s, as a base64
 *  data URI (src/pdfLogo.firstLogo) — "" only when even the OBH default
 *  fails (offline). */
async function fetchPdfLogo(urls: string[]): Promise<string> {
  return firstLogo(urls, loadImageDataUri, { warn: __DEV__ ? (m) => console.warn(m) : undefined });
}

async function loadImageDataUri(url: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch(url, { signal });
  if (!res.ok) return "";
  const blob = await res.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return asImageDataUri(dataUrl, imageMime(blob.type, url)) ?? "";
}

/** Matches the website's jsPDF export: centered night art, event title +
 *  date, then a bordered two-column Gold | Black table (goalie first, "(G)"). */
function teamsPdfHtml(d: {
  poolName: string;
  poolDescription: string;
  nightImageUrl: string;
  goldNames: string[];
  blackNames: string[];
  goldGoalie?: string;
  blackGoalie?: string;
}) {
  const esc = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const goldList = [...(d.goldGoalie ? [`(G) ${d.goldGoalie}`] : []), ...d.goldNames];
  const blackList = [...(d.blackGoalie ? [`(G) ${d.blackGoalie}`] : []), ...d.blackNames];
  const rows = Math.max(goldList.length, blackList.length, 1);
  let body = "";
  for (let i = 0; i < rows; i++) {
    body += `<tr><td>${esc(goldList[i] || "")}</td><td>${esc(blackList[i] || "")}</td></tr>`;
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { margin: 32pt; }
    body { font-family: Helvetica, Arial, sans-serif; color: #000; }
    .hdr { text-align: center; }
    .hdr img { max-height: 216pt; max-width: 100%; }
    h1 { font-size: 18pt; margin: 12pt 0 0; }
    .desc { font-size: 12pt; margin: 6pt 0 12pt; }
    table { width: 100%; border-collapse: collapse; margin-top: 12pt; table-layout: fixed; }
    col { width: 50%; }
    tr { page-break-inside: avoid; }
    th, td {
      border: 1pt solid #000; text-align: center; vertical-align: middle; padding: 5pt; font-size: 13pt;
      white-space: normal; word-wrap: break-word; overflow-wrap: anywhere;
    }
    th { font-size: 14pt; }
    th.gold { color: ${PDF_GOLD}; }
  </style></head><body>
    ${d.nightImageUrl ? `<div class="hdr"><img src="${esc(d.nightImageUrl)}"></div>` : ""}
    <h1>${esc(d.poolName)}</h1>
    ${d.poolDescription ? `<div class="desc">${esc(d.poolDescription)}</div>` : ""}
    <table>
      <colgroup><col><col></colgroup>
      <thead><tr><th class="gold">Gold</th><th>Black</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
  </body></html>`;
}


const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md },
  pickerWrap: { alignSelf: "center", width: "100%", maxWidth: 420, gap: spacing.sm },
  picker: { alignSelf: "stretch" },
  historyBtn: { alignSelf: "center", minWidth: 140 },
  hint: { color: colors.textMuted, fontSize: font.sm, padding: spacing.md, textAlign: "center" },
  count: { color: colors.textMuted, fontSize: font.xs, textAlign: "center" },
  lockStatus: { color: colors.gold, fontSize: font.xs, fontWeight: "700", textAlign: "center" },
  syncNote: { color: colors.textMuted, fontSize: font.xs, textAlign: "center" },
  bar: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  saveActions: { gap: spacing.sm, marginTop: spacing.xs },
  wideBtn: { alignSelf: "stretch", minHeight: 52, paddingVertical: spacing.md + 2 },
  toolGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  barBtn: {
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  barBtnGrid: { flexGrow: 1, flexBasis: "47%", minHeight: 44 },
  barBtnWide: { flexBasis: "100%" },
  barBtnGold: { backgroundColor: colors.gold, borderColor: colors.gold },
  barBtnActive: { backgroundColor: colors.goldDim, borderColor: colors.gold },
  barBtnText: { color: colors.text, fontSize: font.sm, fontWeight: "700" },
  barBtnBusy: { opacity: 0.7 },
  barBtnRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  psCard: { gap: spacing.sm },
  psTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  psHint: { color: colors.textMuted, fontSize: font.xs },
  psPrompt: { color: colors.gold, fontSize: font.xs, fontWeight: "700" },
  teams: { flexDirection: "row", gap: spacing.sm },
  col: { flex: 1, borderRadius: radius.md, borderWidth: 1, padding: spacing.sm, gap: 2 },
  colGold: { borderColor: colors.gold },
  colBlack: { borderColor: colors.border },
  colHead: { color: colors.text, fontSize: font.sm, fontWeight: "800" },
  colTotal: { color: colors.textMuted, fontSize: font.xs, marginBottom: 2 },
  pRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: 5,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  pRowSel: { backgroundColor: colors.goldDim },
  // Just moved (Auto-balance / tap-to-move) — brighter than the pick highlight.
  pRowFlash: { backgroundColor: "rgba(212, 175, 55, 0.28)" },
  pTapArea: { flex: 1, justifyContent: "center", minHeight: 22 },
  nameLine: { flexDirection: "row", alignItems: "center" },
  nameShrink: { flexShrink: 1 },
  // The rating bar sits behind the name (owner 2026-11-19): length = rating
  // out of 5, split by each skill's weighted share (src/teams/ratingBar).
  barBack: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 1,
    bottom: 1,
    flexDirection: "row",
    borderRadius: 4,
    overflow: "hidden",
  },
  // A thin dark line between the four parts.
  barGap: { borderRightWidth: 2, borderRightColor: "rgba(0,0,0,0.85)" },
  effortUp: { color: colors.green, fontWeight: "700" },
  effortDown: { color: colors.amber, fontWeight: "700" },
  effortBeta: { color: colors.blue, fontSize: 9, fontWeight: "700" },
  overBar: { textShadowColor: "rgba(0,0,0,0.9)", textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } },
  // "Team breakdown" switch on its own line, the colour key just under it.
  legendBlock: { marginBottom: spacing.sm, gap: 2 },
  legendToggleRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendSwatch: { width: 12, height: 10, borderRadius: 2 },
  legendText: { color: colors.textMuted, fontSize: font.xs },
  extraSkaters: { color: colors.gold, fontWeight: "700" },
  teamSkills: { marginTop: spacing.xs, marginBottom: spacing.xs, gap: 4 },
  teamBar: { minHeight: 20, justifyContent: "center", paddingHorizontal: 4, borderRadius: 4 },
  // Not an even game: an amber outline round the bar.
  teamBarUneven: { borderWidth: 1.5, borderColor: colors.amber },
  edgeUp: { color: colors.green, fontSize: 9 },
  edgeDown: { color: colors.amber, fontSize: 9 },
  mixNote: { color: colors.textMuted, fontSize: 11, fontStyle: "italic" },
  teamBarText: { color: colors.text, fontSize: 11, fontWeight: "600" },
  teamSkillRow: { flexDirection: "row", justifyContent: "space-between" },
  teamSkillItem: { flexDirection: "row", alignItems: "center", gap: 3 },
  teamSkillValue: { color: colors.textMuted, fontSize: 11, fontVariant: ["tabular-nums"] },
  legendToggle: { color: colors.text, fontSize: font.xs, fontWeight: "600" },
  legendSwitch: { transform: [{ scale: 0.65 }] },
  pName: { color: colors.text, fontSize: font.xs },
  gBadge: {
    color: colors.gold,
    fontSize: 9,
    fontWeight: "800",
  },
  pRate: { color: colors.textMuted, fontSize: 10, fontVariant: ["tabular-nums"] },
  // RSVP'd after the teams were made — the server put them on the smaller team.
  newTag: { color: colors.green, fontSize: 9, fontWeight: "800" },
  pendingTag: { color: colors.gold, fontSize: 12, fontWeight: "800" },
  constraint: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.green,
    borderRadius: radius.sm,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  constraintSplit: { borderColor: colors.red },
  constraintText: { color: colors.text, fontSize: font.xs, flex: 1 },
  noteInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    color: colors.text,
    padding: spacing.sm,
    fontSize: 15,
  },
});
