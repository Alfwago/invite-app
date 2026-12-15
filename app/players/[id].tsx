import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import Slider from "@react-native-community/slider";

import { ApiError } from "@/src/api/client";
import type { CustomBadge, GlobalScore, PlayerDetail, PlayerNightRow } from "@/src/api/types";
import { BORDERS, DEFAULT_BADGE_COLOR, badgeKind, badgeProblem, fitBorder, type BadgeBorder } from "@/src/badges";
import { BadgeView, NameBadge } from "@/src/components/NameBadge";
import { BenderTiles } from "@/src/components/Bender";
import { RatingRadar } from "@/src/components/RatingRadar";
import { Tap } from "@/src/components/Tap";
import { Badge, Button, Card, ErrorState, Loading } from "@/src/components/ui";
import {
  useBadges,
  usePlayer,
  useSaveMemberTitle,
  useSavePlayerBadge,
  useSavePrimaryNight,
  useSaveRatings,
} from "@/src/hooks/queries";
import { PrimaryNightMetrics } from "@/src/components/PrimaryNightMetrics";
import { formatScore, obhGrade } from "@/src/ratings";
import { useAuth } from "@/src/auth/AuthContext";
import { EFFORT, LOCKER_ROOM_BETA, hasBeta, isBetaTagged } from "@/src/beta";
import { colors, font, radius, spacing } from "@/src/theme";
import { LOCKER_ROOM, lockerRoomOption } from "@/src/lockerRoom";

type RatingKey = "hockey_sense" | "skating" | "defense" | "offense" | "goalie" | "effort";
// Effort (1.8.3, Beta "effort"): its own value, not part of the PPV — shown
// after the others only when the Beta is on for this director.
const EFFORT_ROW: { key: RatingKey; label: string; max: number } = { key: "effort", label: "Effort", max: 5 };
const BASE_KEYS: { key: RatingKey; label: string; max: number }[] = [
  { key: "hockey_sense", label: "Hockey sense", max: 5 },
  { key: "skating", label: "Skating", max: 5 },
  { key: "defense", label: "Defense", max: 5 },
  { key: "offense", label: "Offense", max: 5 },
  { key: "goalie", label: "Goalie", max: 3 },
];

export default function PlayerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const playerId = Number(id);
  const query = usePlayer(playerId);
  const save = useSaveRatings(playerId);
  const { me } = useAuth();
  const showEffort = hasBeta(me, EFFORT);
  const effortTagged = isBetaTagged(me, EFFORT);
  const KEYS = showEffort ? [...BASE_KEYS, EFFORT_ROW] : BASE_KEYS;
  const savePrimaryNight = useSavePrimaryNight(playerId);

  const player = query.data;
  const [nightId, setNightId] = useState<number | null>(null);
  const selectedNight: PlayerNightRow | undefined = useMemo(
    () => player?.nights.find((n) => n.id === nightId),
    [player, nightId],
  );

  const baseRatings = selectedNight ? selectedNight.ratings : player?.global_ratings;
  const [draft, setDraft] = useState<Record<RatingKey, number>>({
    hockey_sense: 0,
    skating: 0,
    defense: 0,
    offense: 0,
    goalie: 0,
    effort: 0,
  });
  const [texts, setTexts] = useState<Record<RatingKey, string>>({
    hockey_sense: "0",
    skating: "0",
    defense: "0",
    offense: "0",
    goalie: "0",
    effort: "0",
  });
  const [editing, setEditing] = useState(false);
  // Locker Room (server 0.44.0): "" = Not rated. Changed in Edit, saved with
  // Save ratings, like the website (owner 2026-12-10).
  const [locker, setLocker] = useState("");

  useEffect(() => {
    if (baseRatings) {
      const next = {
        hockey_sense: baseRatings.hockey_sense,
        skating: baseRatings.skating,
        defense: baseRatings.defense,
        offense: baseRatings.offense,
        goalie: baseRatings.goalie,
        effort: baseRatings.effort ?? 0,
      };
      setDraft(next);
      setLocker(baseRatings.locker_room ?? "");
      setTexts({
        hockey_sense: next.hockey_sense.toFixed(2),
        skating: next.skating.toFixed(2),
        defense: next.defense.toFixed(2),
        offense: next.offense.toFixed(2),
        goalie: next.goalie.toFixed(2),
        effort: next.effort.toFixed(2),
      });
      setEditing(false);
    }
  }, [baseRatings, nightId]);

  if (query.isLoading) return <Loading label="Loading player…" />;
  if (query.isError || !player) {
    return (
      <ErrorState
        message={query.error instanceof ApiError ? query.error.detail : "Couldn't load this player."}
        onRetry={() => query.refetch()}
      />
    );
  }

  const m = player.metrics;
  const canEdit = !!selectedNight?.can_edit;
  const dirty =
    KEYS.some(({ key }) => draft[key] !== (baseRatings?.[key] ?? 0)) || locker !== (baseRatings?.locker_room ?? "");
  // Beta "locker_room" (owner 2026-12-10); an older server sends no
  // locker_room: hide the row either way.
  const showLocker = hasBeta(me, LOCKER_ROOM_BETA) && baseRatings?.locker_room !== undefined;
  const lockerTagged = isBetaTagged(me, LOCKER_ROOM_BETA);
  const ppv = round2(0.4 * draft.hockey_sense + 0.25 * draft.skating + 0.2 * draft.defense + 0.15 * draft.offense);

  function setRating(key: RatingKey, value: number, max: number) {
    const v = clamp(round2(value), 0, max);
    setDraft((d) => ({ ...d, [key]: v }));
    setTexts((t) => ({ ...t, [key]: v.toFixed(2) }));
  }

  function onTypeRating(key: RatingKey, raw: string, max: number) {
    setTexts((t) => ({ ...t, [key]: raw }));
    const n = parseFloat(raw);
    if (Number.isFinite(n)) {
      setDraft((d) => ({ ...d, [key]: clamp(n, 0, max) }));
    }
  }

  function onBlurRating(key: RatingKey) {
    setTexts((t) => ({ ...t, [key]: draft[key].toFixed(2) }));
  }

  async function onSave() {
    if (!selectedNight) return;
    try {
      const { effort, ...skills } = draft;
      await save.mutateAsync({
        night_id: selectedNight.id,
        ...skills,
        ...(showEffort ? { effort } : {}),
        ...(showLocker ? { locker_room: locker } : {}),
      });
      setEditing(false);
      Alert.alert("Ratings saved", `${selectedNight.name} ratings updated.`);
    } catch (e) {
      Alert.alert("Couldn't save", e instanceof ApiError ? e.detail : "Try again.");
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: player.name }} />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.headerRow}>
            <Text style={styles.name}>{player.name}</Text>
            <NameBadge userId={player.id} />
            {player.player_type === "non_playing" ? (
              <Badge text="NON-PLAYER" tone="neutral" />
            ) : player.is_goalie ? (
              <Badge text="GOALIE" tone="goalie" />
            ) : null}
            {player.is_new ? <Badge text="NEW" tone="good" /> : null}
          </View>
          <Text style={styles.sub}>
            {player.profile_id || "—"}
            {player.years_in_obh != null ? ` · ${player.years_in_obh} yr${player.years_in_obh === 1 ? "" : "s"} in OBH` : ""}
            {player.skill_assessment ? ` · ${player.skill_assessment}` : ""}
          </Text>
        </Card>

        <PrimaryNightMetrics
          metrics={m}
          choices={player.nights.map((n) => ({ id: n.id, name: n.name }))}
          onPick={(id) => savePrimaryNight.mutateAsync(id)}
          Tile={Tile}
          tileRow={styles.tiles}
        />
        <View style={styles.tiles}>
          <Tile value={m.invited_count} label="Invites" />
          <Tile value={m.yes_count} label="Yes RSVPs" />
          <Tile
            value={m.attendance_pct != null ? `${m.attendance_pct}%` : "—"}
            label="Attendance"
          />
          <Tile value={m.beer_guy_count} label="Beer Guy" />
          <Tile value={m.whiskey_guy_count} label="Whiskey Guy" />
          <Tile value={m.present_count} label="Skated" />
        </View>
        {player.bender ? <BenderTiles career={player.bender} Tile={Tile} tileRow={styles.tiles} /> : null}

        {me?.can_assign_badges ? (
          // Custom badge (server 0.44.3, owner 2026-12-15): Site Director only.
          <BadgeEditorCard key={`${player.id}-${player.badge?.text ?? ""}`} playerId={player.id} name={player.name} badge={player.badge ?? null} />
        ) : null}

        {player.member_title != null ? (
          // Non-playing member (server 0.39.3): a title instead of ratings.
          <MemberTitleCard playerId={player.id} title={player.member_title} raw={player.member_title_raw ?? ""} />
        ) : (
        <Card>
          <Text style={styles.cardLabel}>Ratings</Text>
          <View style={styles.nightChips}>
            <NightChip label="Global Score" active={nightId === null} onPress={() => setNightId(null)} />
            {player.nights.map((n) => (
              <NightChip
                key={n.id}
                label={n.name}
                active={nightId === n.id}
                badge={n.rating_source === "night"}
                onPress={() => setNightId(n.id)}
              />
            ))}
          </View>

          {nightId === null ? (
            <GlobalScoreBlock player={player} />
          ) : (
          <>
          {baseRatings ? (
            <RatingRadar values={draft} />
          ) : null}
          <Text style={styles.ppvLine}>
            {selectedNight?.name} PPV{" "}
            <Text style={[styles.ppvValue, !(ppv > 0) && styles.notRated]}>{formatScore(ppv)}</Text>
            {ppv > 0 ? `  ·  ${obhGrade(ppv)}` : ""}
          </Text>

          {KEYS.map(({ key, label, max }) =>
            editing ? (
              <View key={key} style={[styles.editRow, key === "effort" && styles.effortRow]}>
                <View style={styles.editHead}>
                  <View style={styles.noteHead}>
                    <Text style={styles.headLabel}>{label}</Text>
                    {key === "effort" ? (
                      <Text style={styles.effortNote} numberOfLines={1}>
                        {effortTagged ? "Beta · not in PPV" : "not in PPV"}
                      </Text>
                    ) : null}
                  </View>
                  <TextInput
                    style={styles.valueInput}
                    value={texts[key]}
                    onChangeText={(t) => onTypeRating(key, t, max)}
                    onBlur={() => onBlurRating(key)}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    maxLength={4}
                  />
                </View>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={max}
                  step={0.05}
                  value={draft[key]}
                  onValueChange={(v) => setRating(key, v, max)}
                  minimumTrackTintColor={colors.gold}
                  maximumTrackTintColor={colors.border}
                  thumbTintColor={colors.gold}
                />
              </View>
            ) : (
              <View key={key} style={[styles.ratingRow, key === "effort" && styles.effortRow]}>
                <Text style={styles.ratingLabel}>{label}</Text>
                <View style={styles.barWrap}>
                  <View style={[styles.bar, { width: `${(draft[key] / max) * 100}%` }]} />
                  <Text style={styles.barValue}>{draft[key].toFixed(2)}</Text>
                </View>
              </View>
            ),
          )}

          {/* Locker Room (owner 2026-12-10; Amy + Art review): its own quick
              pick, saved on tap, not part of Edit ratings. */}
          {showLocker && selectedNight ? (
            <View style={styles.lockerRow}>
              <View style={styles.noteHead}>
                <Text style={styles.headLabel}>Locker Room</Text>
                <Text style={styles.effortNote} numberOfLines={1}>
                  {lockerTagged ? "Beta · not in PPV" : "not in PPV"}
                </Text>
              </View>
              {editing ? (
                <>
                  <View style={styles.lockerGrid}>
                    {LOCKER_ROOM.map((o) => {
                      const on = locker === o.key;
                      return (
                        <Tap
                          key={o.key || "unrated"}
                          onPress={() => setLocker(o.key)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: on }}
                          accessibilityLabel={o.label}
                          accessibilityHint={o.desc}
                          style={[
                            styles.lockerCell,
                            !o.key && styles.lockerCellUnrated,
                            on && lockerOn(o.key),
                          ]}
                        >
                          <View style={[styles.lockerDot, lockerDot(o.key)]} />
                          <Text style={[styles.lockerCellText, on && lockerTextOn(o.key)]}>{o.label}</Text>
                        </Tap>
                      );
                    })}
                  </View>
                  <Text style={styles.lockerDesc}>{lockerRoomOption(locker).desc}</Text>
                </>
              ) : (
                <View style={styles.ratingRow}>
                  <Text style={styles.lockerDescFlex}>{lockerRoomOption(locker).desc}</Text>
                  <Badge text={lockerRoomOption(locker).label.toUpperCase()} tone={lockerRoomOption(locker).tone} />
                </View>
              )}
            </View>
          ) : null}

          {nightId !== null && canEdit ? (
            editing ? (
              <View style={styles.actionRow}>
                <Button
                  label="Save ratings"
                  onPress={onSave}
                  loading={save.isPending}
                  disabled={!dirty}
                />
                <Button
                  label="Cancel"
                  variant="secondary"
                  onPress={() => {
                    setEditing(false);
                    if (baseRatings) {
                      setDraft({
                        hockey_sense: baseRatings.hockey_sense,
                        skating: baseRatings.skating,
                        defense: baseRatings.defense,
                        offense: baseRatings.offense,
                        goalie: baseRatings.goalie,
                        effort: baseRatings.effort ?? 0,
                      });
                      setLocker(baseRatings.locker_room ?? "");
                    }
                  }}
                />
              </View>
            ) : (
              <Button
                label={ppv > 0 ? "Edit ratings" : "Rate this player"}
                variant="secondary"
                onPress={() => setEditing(true)}
              />
            )
          ) : null}
          </>
          )}
        </Card>
        )}
      </ScrollView>
    </>
  );
}

/** Global Score (and Global Goalie Score for goalies): the number, its OBH
 *  grade, and which nights it came from — or Not rated. */
function GlobalScoreBlock({ player }: { player: PlayerDetail }) {
  const rows: { label: string; score: GlobalScore; grade: boolean; fallback: string }[] = [
    { label: "Global Score", score: player.global_score, grade: true, fallback: "3.00" },
  ];
  if (player.global_goalie_score) {
    rows.push({ label: "Global Goalie Score", score: player.global_goalie_score, grade: false, fallback: "2.00" });
  }
  return (
    <View style={styles.globalBlock}>
      {rows.map(({ label, score, grade, fallback }) => (
        <View key={label} style={styles.globalRow}>
          <Text style={styles.globalLabel}>{label}</Text>
          <Text style={[styles.globalValue, score.score == null && styles.notRated]}>
            {formatScore(score.score)}
            {grade && score.score != null ? <Text style={styles.globalGrade}>{`  ${obhGrade(score.score)}`}</Text> : null}
          </Text>
          <Text style={styles.globalDetail}>
            {score.score == null
              ? `No rated nights yet — pick a night above to rate them. Teams count them as ${fallback}.`
              : `${score.rule[0].toUpperCase()}${score.rule.slice(1)}: ${score.nights
                  .map((n) => `${n.name} ${n.value.toFixed(2)}`)
                  .join(" · ")}`}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Tile({ value, label, color }: { value: number | string; label: string; color?: string }) {
  return (
    <View style={styles.tile}>
      <Text style={[styles.tileValue, color ? { color } : null]}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function NightChip({
  label,
  active,
  badge,
  onPress,
}: {
  label: string;
  active: boolean;
  badge?: boolean;
  onPress: () => void;
}) {
  return (
    <Tap onPress={onPress} style={[styles.nightChip, active && styles.nightChipOn]}>
      <Text style={[styles.nightChipText, active && styles.nightChipTextOn]}>
        {label}
        {badge ? " ●" : ""}
      </Text>
    </Tap>
  );
}

function lockerOn(key: string) {
  if (key === "last_out") return { borderColor: colors.green, backgroundColor: colors.greenDim };
  if (key === "one_done") return { borderColor: colors.amber, backgroundColor: colors.amberDim };
  if (key === "bolt") return { borderColor: colors.red, backgroundColor: colors.redDim };
  return { borderColor: colors.textMuted };
}
function lockerDot(key: string) {
  if (key === "last_out") return { backgroundColor: colors.green };
  if (key === "one_done") return { backgroundColor: colors.amber };
  if (key === "bolt") return { backgroundColor: colors.red };
  return { borderWidth: 1, borderColor: colors.textMuted, borderStyle: "dashed" as const };
}
function lockerTextOn(key: string) {
  if (key === "last_out") return { color: colors.green };
  if (key === "one_done") return { color: colors.amber };
  if (key === "bolt") return { color: colors.red };
  return { color: colors.text };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

/** A non-playing member's title (server 0.39.3, owner 2026-10-26): shown in
 *  Player Profiles instead of a PPV. Blank goes back to "🏒 Front Office". */
const BORDER_LABEL: Record<BadgeBorder, string> = { "": "None", circle: "Circle", pill: "Pill" };

function BadgeEditorCard({ playerId, name, badge }: { playerId: number; name: string; badge: CustomBadge | null }) {
  const save = useSavePlayerBadge(playerId);
  const swatches = useBadges().data?.colors ?? [];
  const [text, setText] = useState(badge?.text ?? "");
  const [border, setBorder] = useState<BadgeBorder>(badge?.border ?? "");
  const [color, setColor] = useState(badge?.color ?? DEFAULT_BADGE_COLOR);
  const kind = badgeKind(text);
  const problem = text.trim() ? badgeProblem(text, border, color) : null;
  const allowed = kind ? BORDERS[kind] : BORDERS.letter;
  const preview: CustomBadge | null = kind && !problem ? { text: text.trim(), kind, border, color } : null;
  const onError = (e: unknown) => Alert.alert("Couldn't save", e instanceof ApiError ? e.detail : "Try again.");
  return (
    <Card>
      <Text style={styles.cardLabel}>Custom badge</Text>
      <Text style={styles.sub}>Shows beside their name on message boards, skate rosters and their profile. Only the Site Director can set it.</Text>
      <TextInput
        style={styles.titleInput}
        value={text}
        onChangeText={(t) => {
          setText(t);
          setBorder((b) => fitBorder(t, b));
        }}
        placeholder="A letter, a word or an emoji"
        placeholderTextColor={colors.textMuted}
        maxLength={24}
        autoCorrect={false}
        accessibilityLabel="Badge text"
      />
      {kind ? (
        <Text style={styles.sub}>
          {kind === "letter" ? "Single letter: None, Circle or Pill" : kind === "word" ? "Word: None or Pill" : "Emoji: None or Pill"}
        </Text>
      ) : null}
      <View style={styles.badgeChips}>
        {(["", "circle", "pill"] as BadgeBorder[]).map((b) => {
          const ok = allowed.includes(b);
          const on = border === b;
          return (
            <Tap
              key={b || "none"}
              onPress={() => ok && setBorder(b)}
              disabled={!ok}
              style={[styles.badgeChip, on && styles.badgeChipOn, !ok && styles.badgeChipOff]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on, disabled: !ok }}
            >
              <Text style={[styles.badgeChipText, on && styles.badgeChipTextOn]}>{BORDER_LABEL[b]}</Text>
            </Tap>
          );
        })}
      </View>
      <View style={styles.badgeChips}>
        {swatches.map((c) => (
          <Tap
            key={c}
            onPress={() => setColor(c)}
            style={[styles.swatch, { backgroundColor: c }, color.toLowerCase() === c && styles.swatchOn]}
            accessibilityRole="radio"
            accessibilityLabel={`Colour ${c}`}
            accessibilityState={{ selected: color.toLowerCase() === c }}
          />
        ))}
        <TextInput
          style={[styles.titleInput, styles.hexInput]}
          value={color}
          onChangeText={(t) => setColor(t.startsWith("#") ? t : `#${t}`)}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={7}
          accessibilityLabel="Colour hex code"
        />
      </View>
      <View style={styles.headerRow}>
        <Text style={styles.sub}>Preview:</Text>
        <Text style={styles.previewName}>{name}</Text>
        {preview ? <BadgeView badge={preview} /> : null}
      </View>
      {problem ? <Text style={styles.badgeProblem}>{problem}</Text> : null}
      <Button
        label="Save badge"
        onPress={() => save.mutate({ text: text.trim(), border, color }, { onError })}
        disabled={!preview}
        loading={save.isPending && save.variables != null}
      />
      {badge ? (
        <Button
          label="Remove badge"
          variant="secondary"
          onPress={() => save.mutate(null, { onError })}
          loading={save.isPending && save.variables == null}
        />
      ) : null}
    </Card>
  );
}

function MemberTitleCard({ playerId, title, raw }: { playerId: number; title: string; raw: string }) {
  const save = useSaveMemberTitle(playerId);
  const [text, setText] = useState(raw);
  const dirty = text.trim() !== raw.trim();
  return (
    <Card>
      <Text style={styles.cardLabel}>Member title</Text>
      <Text style={styles.memberTitle}>{title}</Text>
      <Text style={styles.sub}>Non-Players get a title instead of a PPV score.</Text>
      <TextInput
        style={styles.titleInput}
        value={text}
        onChangeText={setText}
        placeholder="🏒 Front Office"
        placeholderTextColor={colors.textMuted}
        maxLength={40}
        accessibilityLabel="Member title"
      />
      <Button
        label={dirty ? "Save title" : "Title saved"}
        onPress={() =>
          save.mutate(text.trim(), {
            onError: (e) => Alert.alert("Couldn't save", e instanceof ApiError ? e.detail : "Try again."),
          })
        }
        disabled={!dirty}
        loading={save.isPending}
      />
      <Text style={styles.sub}>Up to 40 characters, emoji welcome. Leave it blank for 🏒 Front Office.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  badgeChips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center" },
  badgeChip: {
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
  },
  badgeChipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  badgeChipOff: { opacity: 0.35 },
  badgeChipText: { color: colors.textMuted, fontSize: font.sm, fontWeight: "700" },
  badgeChipTextOn: { color: colors.goldText },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.border },
  swatchOn: { borderColor: "#fff" },
  hexInput: { minWidth: 96, paddingVertical: 6 },
  previewName: { color: colors.text, fontSize: font.base, fontWeight: "700" },
  badgeProblem: { color: colors.red, fontSize: font.sm },
  memberTitle: { color: colors.gold, fontSize: font.lg, fontWeight: "800" },
  titleInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    color: colors.text,
    fontSize: font.base,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  globalBlock: { gap: spacing.md, paddingVertical: spacing.sm },
  globalRow: { alignItems: "center", gap: 2 },
  globalLabel: { color: colors.textMuted, fontSize: font.sm, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  globalValue: { color: colors.gold, fontSize: font.xl, fontWeight: "800" },
  globalGrade: { color: colors.text, fontSize: font.base, fontWeight: "700" },
  globalDetail: { color: colors.textMuted, fontSize: font.sm, textAlign: "center" },
  notRated: { color: colors.textMuted, fontWeight: "600" },
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg },
  headerRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { color: colors.text, fontSize: font.lg, fontWeight: "800", flexShrink: 1 },
  sub: { color: colors.textMuted, fontSize: font.sm },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: {
    flexGrow: 1,
    flexBasis: "30%",
    backgroundColor: colors.cardRaised,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  tileValue: { color: colors.text, fontSize: font.md, fontWeight: "800" },
  tileLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 2,
  },
  cardLabel: { color: colors.text, fontSize: 16, fontWeight: "700" },
  nightChips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  nightChip: {
    paddingVertical: 5,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
  },
  nightChipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  lockerRow: { marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.sm },
  noteHead: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm, flexShrink: 1 },
  headLabel: { color: colors.text, fontSize: font.sm },
  lockerGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  lockerCell: {
    flexBasis: "47%",
    flexGrow: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.xs + 2,
    paddingVertical: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
  },
  lockerCellUnrated: { borderStyle: "dashed" },
  lockerDot: { width: 8, height: 8, borderRadius: 4 },
  lockerCellText: { color: colors.textMuted, fontSize: font.sm, fontWeight: "700" },
  lockerDesc: { color: colors.textMuted, fontSize: font.xs },
  lockerDescFlex: { flex: 1, color: colors.textMuted, fontSize: font.xs },

  nightChipText: { color: colors.textMuted, fontSize: font.xs, fontWeight: "700" },
  nightChipTextOn: { color: colors.goldText },
  ppvLine: { color: colors.textMuted, fontSize: font.sm, textAlign: "center" },
  ppvValue: { color: colors.gold, fontWeight: "800" },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  effortRow: { marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  effortNote: { color: colors.blue, fontSize: font.xs, fontWeight: "600" },
  ratingLabel: { color: colors.text, fontSize: font.sm, width: 96 },
  barWrap: {
    flex: 1,
    height: 22,
    backgroundColor: colors.cardRaised,
    borderRadius: radius.sm,
    justifyContent: "center",
    overflow: "hidden",
  },
  bar: { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: colors.goldDim, borderRightWidth: 2, borderRightColor: colors.gold },
  barValue: {
    color: colors.text,
    fontSize: font.xs,
    fontWeight: "700",
    textAlign: "right",
    paddingRight: spacing.sm,
    fontVariant: ["tabular-nums"],
  },
  editRow: { gap: 2, paddingVertical: spacing.xs },
  editHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  valueInput: {
    color: colors.gold,
    fontSize: font.base,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.cardRaised,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    minWidth: 60,
    textAlign: "center",
  },
  slider: { width: "100%", height: 36 },
  actionRow: { gap: spacing.sm },
});
