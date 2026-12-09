import { StyleSheet, Text, View } from "react-native";

import type { BenderCareer, BenderOfWeek } from "@/src/api/types";
import { Tap } from "@/src/components/Tap";
import { colors, font, radius, spacing } from "@/src/theme";

/** Career Bender badge (server 0.43.0): 10 Bronze, 15 Silver, 20 Gold,
 *  25 Epic (purple), 30+ Legendary (blue). Nothing below 10. */
/** Circled-B Career Bender mark after a roster name (owner + Art
 *  2026-12-09). Never names the tier. */
export function BenderMark({ color, small }: { color?: string | null; small?: boolean }) {
  if (!color) return null;
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel="Career Bender"
      style={[styles.mark, small && styles.markSmall, { borderColor: color }]}
    >
      <Text style={[styles.markText, small && styles.markTextSmall, { color }]} importantForAccessibility="no">
        B
      </Text>
    </View>
  );
}

export function CareerBadge({ career }: { career?: BenderCareer | null }) {
  const b = career?.badge;
  if (!b) return null;
  // Owner 2026-12-09 + Art: just "BENDER" in the tier colour, no pill or medal.
  // Colour is the only visible tier cue, so the screen reader gets it in words.
  return (
    <Text
      style={[styles.badgeText, { color: b.color }]}
      accessibilityLabel={`Career Bender, ${career!.count} trips to the box`}
    >
      Bender
    </Text>
  );
}

type TileComponent = (p: { value: number | string; label: string; color?: string }) => React.ReactElement;

/** Bender Box record as stat tiles (owner 2026-12-09): In the box, Chirps,
 *  and the badge ("Bender" in its colour). The screen passes its own Tile so
 *  these match the metric tiles around them. Profile + a director's player
 *  screen. */
export function BenderTiles({ career, Tile, tileRow }: { career: BenderCareer; Tile: TileComponent; tileRow: object }) {
  const b = career.badge;

  return (
    <>
      <Text style={styles.recordLabel}>🚨 Bender record</Text>
      <View style={tileRow}>
        <Tile value={career.count} label="In the box" />
        <Tile value={career.chirps ?? 0} label="Chirps" />
        {/* Only once they've earned it; no tier names (owner 2026-12-09). */}
        {b ? <Tile value="Bender" label="Bender badge" color={b.color} /> : null}
      </View>
      {career.weeks_won ? <Text style={styles.recordNext}>Bender of the Week ×{career.weeks_won}</Text> : null}
    </>
  );
}

/** Last week's Bender of the Week, shown all this week. */
export function BenderOfWeekBanner({ botw }: { botw?: BenderOfWeek | null }) {
  if (!botw) return null;
  return (
    <View style={styles.botw}>
      <Text style={styles.trophy}>🏆</Text>
      <View style={styles.botwText}>
        <Text style={styles.botwTitle}>
          Bender of the Week <Text style={styles.botwWeek}>· {botw.week}</Text>
        </Text>
        <View style={styles.botwRow}>
          <Text style={styles.botwName}>{botw.name}</Text>
          <CareerBadge career={botw.career} />
          <Text style={styles.botwWeek}>
            {botw.chirps} chirp{botw.chirps === 1 ? "" : "s"}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** One-of chips (durations). */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.chips}>
      {options.map((o) => (
        <Tap
          key={String(o.value)}
          style={[styles.chip, value === o.value && styles.chipOn]}
          onPress={() => onChange(o.value)}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === o.value }}
        >
          <Text style={[styles.chipText, value === o.value && styles.chipTextOn]}>{o.label}</Text>
        </Tap>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    width: 16,
    height: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  // Message author lines (font.xs names).
  markSmall: { width: 13, height: 13, borderWidth: 1.25 },
  markTextSmall: { fontSize: 8, lineHeight: 10 },
  markText: {
    fontSize: font.xs,
    fontWeight: "800",
    lineHeight: 13,
    includeFontPadding: false,
    textAlign: "center",
  },
  badgeText: { fontSize: font.xs, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5 },
  botw: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  trophy: { fontSize: 28 },
  botwText: { flex: 1, gap: 2 },
  botwTitle: { color: colors.gold, fontWeight: "800", fontSize: font.sm },
  botwRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.sm },
  botwName: { color: colors.text, fontWeight: "800", fontSize: font.base },
  botwWeek: { color: colors.textMuted, fontSize: font.xs, fontWeight: "400" },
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
  recordLabel: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: spacing.xs,
  },
  recordNext: { color: colors.textMuted, fontSize: font.xs },
});
