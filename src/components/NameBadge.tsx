// Custom badge beside a player's name (server 0.44.3, owner 2026-12-15).
// Looks the player up in the cached badge map, so any screen with a user
// id can show it: <NameBadge userId={msg.author_id} />.
import { StyleSheet, Text, View } from "react-native";

import type { CustomBadge } from "@/src/api/types";
import { badgeFor } from "@/src/badges";
import { useBadges } from "@/src/hooks/queries";

export function NameBadge({ userId, small }: { userId: number | null | undefined; small?: boolean }) {
  const { data } = useBadges();
  const badge = badgeFor(data?.badges, userId);
  return badge ? <BadgeView badge={badge} small={small} /> : null;
}

/** One badge, drawn from its fields (also the editor's preview). */
export function BadgeView({ badge, small }: { badge: CustomBadge; small?: boolean }) {
  const size = small ? 11 : 13;
  const color = badge.color;
  const emoji = badge.kind === "emoji";
  const label = `Badge ${badge.text}`;
  const text = (
    <Text
      style={[
        styles.text,
        { fontSize: emoji ? size + 2 : size, color, fontWeight: emoji ? "400" : "800" },
      ]}
      numberOfLines={1}
    >
      {badge.text}
    </Text>
  );
  if (!badge.border) {
    return (
      <View style={styles.plain} accessible accessibilityLabel={label}>
        {text}
      </View>
    );
  }
  const circle = badge.border === "circle";
  const box = circle ? size + 9 : undefined;
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        styles.framed,
        {
          borderColor: color,
          backgroundColor: `${color}24`,
          borderRadius: 999,
          width: box,
          height: circle ? box : undefined,
          paddingHorizontal: circle ? 0 : emoji ? 5 : 7,
          paddingVertical: circle ? 0 : 1,
        },
      ]}
    >
      {text}
    </View>
  );
}

const styles = StyleSheet.create({
  plain: { marginLeft: 5, justifyContent: "center" },
  framed: { marginLeft: 5, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  text: { includeFontPadding: false, letterSpacing: 0.3 },
});
