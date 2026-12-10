import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  StyleSheet,
  Text,
  UIManager,
  View,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Tap } from "@/src/components/Tap";
import { selectHaptic } from "@/src/haptics";
import { colors, font, radius, spacing } from "@/src/theme";

export { Tap, type TapFeedback } from "@/src/components/Tap";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ---- Button -------------------------------------------------------------
// Pressed = dimmed + slightly shrunk (Tap), plus a light haptic. Disabled or
// loading = dimmed further and inert, so a running action can't fire twice.

type ButtonVariant = "primary" | "secondary" | "danger";

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled,
  loading,
  style,
  labelColor,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  /** Override the label (and spinner) color — e.g. gold text on a secondary button. */
  labelColor?: string;
}) {
  const bg =
    variant === "primary" ? colors.gold : variant === "danger" ? colors.red : colors.cardRaised;
  const fg = labelColor ?? (variant === "secondary" ? colors.text : colors.goldText);
  const border = variant === "secondary" ? colors.border : bg;
  const isOff = disabled || loading;

  return (
    <Tap
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isOff, busy: !!loading }}
      onPress={onPress}
      disabled={isOff}
      haptic
      style={[
        styles.btn,
        { backgroundColor: bg, borderColor: border },
        isOff && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
      )}
    </Tap>
  );
}

// ---- Badge --------------------------------------------------------------
// Outlined pills, matching theme.css: dim fill, 1px colored border, colored
// text. One rule for tone — good / caution / bad — plus gold for "locked"
// and a solid "goalie" chip.

export type BadgeTone = "neutral" | "gold" | "good" | "caution" | "bad" | "goalie" | "info" | "unsent" | "white" | "unrated";

const TONES: Record<BadgeTone, { bg: string; border: string; fg: string }> = {
  neutral: { bg: "#0c0c0c", border: colors.border, fg: "#cfcfcf" },
  gold: { bg: colors.goldDim, border: colors.gold, fg: colors.gold },
  good: { bg: colors.greenDim, border: colors.green, fg: colors.green },
  caution: { bg: colors.amberDim, border: colors.amber, fg: colors.amber },
  bad: { bg: colors.redDim, border: colors.red, fg: colors.red },
  goalie: { bg: colors.gold, border: colors.gold, fg: colors.goldText },
  // Invite list (1.8.0, matching the website's 0.39.0 badges): Maybe, Not sent.
  info: { bg: colors.blueDim, border: colors.blue, fg: colors.blue },
  unsent: { bg: "transparent", border: colors.amber, fg: colors.amber },
  // Jersey "Submitted" (owner 2026-12-10).
  white: { bg: "#0c0c0c", border: "#ffffff", fg: "#ffffff" },
  // Locker Room "Unrated" (server 0.44.0): muted, dashed.
  unrated: { bg: "transparent", border: colors.textMuted, fg: colors.textMuted },
};

export function Badge({ text, tone = "neutral" }: { text: string; tone?: BadgeTone }) {
  const t = TONES[tone];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: t.bg, borderColor: t.border },
        (tone === "unsent" || tone === "unrated") && { borderStyle: "dashed" },
      ]}
    >
      <Text style={[styles.badgeText, { color: t.fg }]}>{text}</Text>
    </View>
  );
}

// ---- FillBar ----------------------------------------------------------
// Capacity / fill bar (theme.css .fill-bar). Always pair with the raw
// "X / Y" count in the surrounding markup — the bar alone isn't enough.

export function FillBar({
  pct,
  tone = "caution",
}: {
  pct: number;
  tone?: "good" | "caution" | "bad";
}) {
  const c = tone === "good" ? colors.green : tone === "bad" ? colors.red : colors.amber;
  const w = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <View style={styles.fillTrack}>
      {w > 0 ? <View style={[styles.fillValue, { flexGrow: w, backgroundColor: c }]} /> : null}
      {w < 100 ? <View style={{ flexGrow: 100 - w }} /> : null}
    </View>
  );
}

// ---- Card --------------------------------------------------------------
// accent="public" -> gold left border (anything players can see);
// accent="director" -> red left border (director-only).

export function Card({
  children,
  accent,
  style,
}: {
  children: ReactNode;
  accent?: "public" | "director";
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        styles.card,
        accent === "public" && styles.cardPublic,
        accent === "director" && styles.cardDirector,
        style,
      ]}
    >
      {children}
    </View>
  );
}

// ---- CollapsibleCard -------------------------------------------------
// A Card with a tappable header that shows/hides its body. `right` renders
// a small element (e.g. a count) next to the title.

export function CollapsibleCard({
  title,
  right,
  defaultOpen = false,
  summary,
  children,
  accent,
}: {
  title: string;
  right?: ReactNode;
  defaultOpen?: boolean;
  /** Shown under the header whether the card is open or collapsed. */
  summary?: ReactNode;
  children: ReactNode;
  accent?: "public" | "director";
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card accent={accent} style={styles.collapseCard}>
      <Tap
        feedback="row"
        style={styles.collapseHeader}
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setOpen((o) => !o);
        }}
        hitSlop={8}
      >
        <Text style={styles.collapseTitle}>{title}</Text>
        <View style={styles.collapseRight}>
          {right}
          <Ionicons
            name={open ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors.textMuted}
          />
        </View>
      </Tap>
      {summary ? <View style={styles.collapseBody}>{summary}</View> : null}
      {open ? <View style={styles.collapseBody}>{children}</View> : null}
    </Card>
  );
}

// ---- Segmented ---------------------------------------------------------
// Gold-on-selected segmented control (Borrow's Goalie/Skater, Add a player's
// Skate Group/Borrow/Walk-On). A radiogroup of radios for screen readers. A
// disabled option stays visible but dimmed; its `hint` says why.

export interface SegmentOption<K extends string> {
  key: K;
  label: string;
  disabled?: boolean;
  hint?: string;
}

export function Segmented<K extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentOption<K>[];
  value: K;
  onChange: (key: K) => void;
  /** Read out for the group, e.g. "Borrow a". */
  label: string;
}) {
  return (
    <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = value === o.key;
        return (
          <Tap
            key={o.key}
            onPress={() => {
              if (!on) selectHaptic();
              onChange(o.key);
            }}
            disabled={o.disabled}
            style={[styles.segmentItem, on && styles.segmentOn, o.disabled && styles.segmentOff]}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, checked: on, disabled: !!o.disabled }}
            accessibilityLabel={o.label}
            accessibilityHint={o.hint}
          >
            <Text
              style={[styles.segmentText, on && styles.segmentTextOn]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {o.label}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

// ---- Loading / error / empty placeholders -----------------------------

export function Loading({ label }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.gold} size="large" />
      {label ? <Text style={styles.muted}>{label}</Text> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={styles.errorText}>{message}</Text>
      {onRetry ? <Button label="Try again" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <View style={styles.center}>
      <Text style={styles.muted}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: "row", gap: spacing.sm },
  segmentItem: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
  },
  segmentOn: { borderColor: colors.gold, backgroundColor: colors.gold },
  segmentOff: { opacity: 0.45 },
  segmentText: { color: colors.textMuted, fontSize: font.sm, fontWeight: "700" },
  segmentTextOn: { color: colors.goldText },
  btn: {
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
    borderWidth: 1,
  },
  btnText: { fontSize: 15, fontWeight: "700" },
  badge: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: 3,
    paddingHorizontal: spacing.sm,
    alignSelf: "flex-start",
  },
  badgeText: { fontSize: 12, fontWeight: "700" },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  collapseCard: { gap: 0 },
  collapseHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  collapseTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  collapseRight: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  collapseBody: { gap: spacing.md, marginTop: spacing.md },
  cardPublic: { borderLeftWidth: 4, borderLeftColor: colors.gold },
  cardDirector: { borderLeftWidth: 4, borderLeftColor: colors.red },
  fillTrack: {
    width: "100%",
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: "#1f1f1f",
    overflow: "hidden",
    flexDirection: "row",
  },
  fillValue: { borderRadius: radius.pill },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: colors.bg,
  },
  muted: { color: colors.textMuted, textAlign: "center" },
  errorText: { color: colors.red, textAlign: "center", fontWeight: "600" },
});
