import { StyleSheet, Text, View } from "react-native";

import type { BenderCareer, BenderOfWeek } from "@/src/api/types";
import { Tap } from "@/src/components/Tap";
import { colors, font, radius, spacing } from "@/src/theme";

/** Career Bender badge (server 0.43.0): 10 Bronze, 15 Silver, 20 Gold,
 *  25 Epic (purple), 30+ Legendary (orange). Nothing below 10. */
export function CareerBadge({ career }: { career?: BenderCareer | null }) {
  const b = career?.badge;
  if (!b) return null;
  return (
    <View
      style={[styles.badge, { borderColor: b.color }]}
      accessible
      accessibilityLabel={`${b.title}, ${career!.count} trips to the box`}
    >
      <Text style={[styles.badgeText, { color: b.color }]}>🏅 {b.label}</Text>
    </View>
  );
}

/** All five Career Bender badges in a row: earned ones in their colour, the
 *  rest dimmed with the trips they take (owner 2026-12-09). */
export function BadgeLadder({ career }: { career: BenderCareer }) {
  const ladder = career.ladder ?? [];
  if (!ladder.length) return null;
  return (
    <View style={styles.ladder} accessibilityLabel="Career Bender badges">
      {ladder.map((b) => (
        <View
          key={b.level}
          style={[styles.step, b.earned ? { borderColor: b.color } : styles.stepLocked]}
          accessible
          accessibilityLabel={`${b.label}, ${b.at}${b.level === "legendary" ? " or more" : ""} trips, ${
            b.earned ? "earned" : "not yet"
          }`}
        >
          <Text style={[styles.stepLabel, { color: b.color }]} numberOfLines={1} adjustsFontSizeToFit>
            {b.earned ? "🏅 " : ""}
            {b.label}
          </Text>
          <Text style={styles.stepAt}>
            {b.at}
            {b.level === "legendary" ? "+" : ""}
          </Text>
        </View>
      ))}
    </View>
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
  badge: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    alignSelf: "center",
  },
  badgeText: { fontSize: font.xs, fontWeight: "800" },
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
  ladder: { flexDirection: "row", gap: 6, marginTop: spacing.sm },
  step: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
  },
  stepLocked: { opacity: 0.4 },
  stepLabel: { fontSize: font.xs, fontWeight: "700" },
  stepAt: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
