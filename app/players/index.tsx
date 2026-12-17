import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { ApiError } from "@/src/api/client";
import type { PlayerRow } from "@/src/api/types";
import { Tap } from "@/src/components/Tap";
import { Badge, ErrorState, Loading } from "@/src/components/ui";
import { usePlayers } from "@/src/hooks/queries";
import { PLAYER_SORTS, sortDetail, sortPlayers, type PlayerSortKey } from "@/src/playerSort";
import { nightButtonLabel, validNight } from "@/src/playersNight";
import { loadPlayersNight, rememberedPlayersNight, savePlayersNight } from "@/src/playersNightStore";
import { listText, NOT_RATED, ratingDots, roleTag, type DotTone } from "@/src/ratings";
import { colors, font, radius, spacing } from "@/src/theme";

export default function PlayersScreen() {
  const router = useRouter();
  const [q, setQ] = useState("");
  // The picked skate group stays picked until All (owner 2026-12-16).
  const [pickedNight, setPickedNight] = useState<number | null>(rememberedPlayersNight() ?? null);
  useEffect(() => {
    if (rememberedPlayersNight() !== undefined) return;
    let live = true;
    loadPlayersNight().then((n) => {
      if (live) setPickedNight(n);
    });
    return () => {
      live = false;
    };
  }, []);
  const setNight = (id: number | null) => {
    setPickedNight(id);
    void savePlayersNight(id);
  };
  const [goaliesOnly, setGoaliesOnly] = useState(false);
  // 0.38.0 #6/#7: by name ("Lastname, Firstname") unless picked otherwise.
  const [sort, setSort] = useState<PlayerSortKey>("name");

  const query = usePlayers({ night: pickedNight, goalies: goaliesOnly, q });
  const nights = query.data?.nights ?? [];
  // A remembered night the director no longer runs reads as All.
  const night = validNight(pickedNight, query.data?.nights);
  const players = query.data?.players ?? [];

  const sorted = useMemo(() => sortPlayers(players, sort, night != null), [players, sort, night]);

  return (
    <>
      <Stack.Screen options={{ title: "Player profiles" }} />
      <View style={styles.screen}>
        <View style={styles.controls}>
          <View style={styles.searchRow}>
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput
              style={styles.search}
              placeholder="Search players"
              placeholderTextColor={colors.textMuted}
              value={q}
              onChangeText={setQ}
              autoCorrect={false}
              autoCapitalize="none"
            />
          </View>

          {/* Skate groups: a grid that wraps, never a sideways scroll. */}
          <View style={styles.nightGrid} accessibilityRole="radiogroup">
            {[{ id: null as number | null, name: "All", short_name: "All" }, ...nights].map((item) => {
              const active = night === item.id;
              return (
                <Tap
                  key={String(item.id ?? "all")}
                  onPress={() => setNight(item.id)}
                  style={[styles.chip, styles.nightButton, active && styles.chipOn]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={item.name}
                >
                  <Text style={[styles.chipText, styles.nightText, active && styles.chipTextOn]} numberOfLines={1}>
                    {nightButtonLabel(item)}
                  </Text>
                </Tap>
              );
            })}
          </View>

          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            data={PLAYER_SORTS}
            keyExtractor={(s) => s.key}
            ListHeaderComponent={<Text style={styles.sortLabel}>Sort</Text>}
            renderItem={({ item }) => {
              const active = sort === item.key;
              return (
                <Tap
                  onPress={() => setSort(item.key)}
                  style={[styles.chip, styles.sortChip, active && styles.chipOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextOn]}>{item.label}</Text>
                </Tap>
              );
            }}
          />

          <Tap
            feedback="row"
            style={styles.toggleRow}
            onPress={() => setGoaliesOnly((v) => !v)}
            hitSlop={8}
          >
            <Ionicons
              name={goaliesOnly ? "checkbox" : "square-outline"}
              size={18}
              color={goaliesOnly ? colors.gold : colors.textMuted}
            />
            <Text style={styles.toggleText}>Goalies only</Text>
            <Text style={styles.sourceNote}>
              · {night != null ? `${nights.find((n) => n.id === night)?.name}` : "All nights"}
            </Text>
          </Tap>
          {players.some((p) => p.dots) ? <DotsKey sample={players.find((p) => p.dots)?.dots ?? null} /> : null}
        </View>

        {query.isLoading ? (
          <Loading label="Loading players…" />
        ) : query.isError ? (
          <ErrorState
            message={
              query.error instanceof ApiError ? query.error.detail : "Couldn't load players."
            }
            onRetry={() => query.refetch()}
          />
        ) : (
          <FlatList
            data={sorted}
            keyExtractor={(p) => String(p.id)}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <PlayerListRow
                row={item}
                detail={sortDetail(item, sort)}
                nightSelected={night != null}
                onPress={() => router.push(`/players/${item.id}` as never)}
              />
            )}
            ListEmptyComponent={
              <Text style={styles.empty}>No players match.</Text>
            }
          />
        )}
      </View>
    </>
  );
}

function PlayerListRow({
  row,
  detail,
  nightSelected,
  onPress,
}: {
  row: PlayerRow;
  detail: string | null;
  nightSelected: boolean;
  onPress: () => void;
}) {
  const text = listText(row, nightSelected);
  const tag = roleTag(row);
  // Server 0.44.3+: dots, not numbers (open the profile for the values).
  // Older servers send no dots: show the number as before.
  const dots = row.dots ? ratingDots(row.dots) : null;
  return (
    <Tap feedback="row" style={styles.row} onPress={onPress}>
      <View style={styles.rowMain}>
        <View style={styles.nameCol}>
          <Text style={styles.name}>{row.name}</Text>
          {detail ? <Text style={styles.detail}>{detail}</Text> : null}
        </View>
        {tag ? <Badge text={tag} tone={tag === "Non-Player" ? "neutral" : "goalie"} /> : null}
        {row.is_new ? <Badge text="NEW" tone="good" /> : null}
      </View>
      <View style={styles.rowRight}>
        {dots ? (
          <View
            style={styles.dots}
            accessible
            accessibilityLabel={dots.map((d) => d.label).join(", ")}
          >
            {dots.map((d) => (
              <View key={d.key} style={[styles.dot, { backgroundColor: DOT_COLOR[d.tone] }]} />
            ))}
          </View>
        ) : (
          <Text style={[styles.ppv, text === NOT_RATED && styles.notRated]}>{text}</Text>
        )}
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
    </Tap>
  );
}

const DOT_COLOR: Record<DotTone, string> = {
  gold: colors.gold,
  blue: colors.blue,
  green: colors.green,
  amber: colors.amber,
  red: colors.red,
  gray: "#4a4f55",
};

/** What the dots mean; Effort / Locker Room only when the server sends them. */
function DotsKey({ sample }: { sample: PlayerRow["dots"] }) {
  const item = (colorList: string[], label: string) => (
    <View style={styles.keyItem} key={label}>
      {colorList.map((c, i) => (
        <View key={i} style={[styles.keyDot, { backgroundColor: c }]} />
      ))}
      <Text style={styles.keyText}>{label}</Text>
    </View>
  );
  return (
    <View style={styles.keyRow}>
      {item([colors.gold], "PPV")}
      {sample?.effort !== undefined ? item([colors.blue], "Effort") : null}
      {sample?.locker_room !== undefined ? item([colors.green, colors.amber, colors.red], "Locker Room") : null}
      {item([DOT_COLOR.gray], "Not rated")}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  keyRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing.md, rowGap: 4 },
  keyItem: { flexDirection: "row", alignItems: "center", gap: 3 },
  keyDot: { width: 8, height: 8, borderRadius: 4 },
  keyText: { color: colors.textMuted, fontSize: font.xs },
  sortLabel: { color: colors.textMuted, fontSize: font.xs, fontWeight: "700", alignSelf: "center", marginRight: 4 },
  sortChip: { paddingHorizontal: 10 },
  nameCol: { flexShrink: 1, gap: 1 },
  detail: { color: colors.textMuted, fontSize: font.xs },
  screen: { flex: 1, backgroundColor: colors.bg },
  controls: {
    padding: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.cardRaised,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  search: { flex: 1, color: colors.text, fontSize: 15, paddingVertical: spacing.sm },
  chipRow: { gap: spacing.xs, paddingVertical: 2 },
  nightGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  // Four to a row on a phone: All + seven nights = two rows.
  nightButton: { flexBasis: "23%", flexGrow: 1, alignItems: "center", paddingHorizontal: 4 },
  nightText: { fontSize: font.xs },
  chip: {
    paddingVertical: 5,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
  },
  chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: colors.textMuted, fontSize: font.xs, fontWeight: "700" },
  chipTextOn: { color: colors.goldText },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  toggleText: { color: colors.text, fontSize: font.sm },
  sourceNote: { color: colors.textMuted, fontSize: font.xs },
  list: { padding: spacing.md, gap: 2 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowMain: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexShrink: 1 },
  rowRight: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  name: { color: colors.text, fontSize: font.base, fontWeight: "600" },
  notRated: { color: colors.textMuted, fontWeight: "600" },
  ppv: {
    color: colors.gold,
    fontSize: font.base,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  empty: { color: colors.textMuted, textAlign: "center", padding: spacing.xl },
});
