import { StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";

import { useAuth } from "@/src/auth/AuthContext";

import type { EventSummary, RsvpStatus } from "@/src/api/types";
import { Tap } from "@/src/components/Tap";
import { Badge, FillBar, type BadgeTone } from "@/src/components/ui";
import { formatEventDate, formatTime, rosterLabel } from "@/src/format";
import { eventStarted, isUnanswered } from "@/src/inviteBadge";
import { fillPct, isSkating, rosterBadges, rosterHealth } from "@/src/roster";
import { colors, font, radius, spacing } from "@/src/theme";

const STATUS_TONE: Record<RsvpStatus, BadgeTone> = {
  YES: "good",
  MAYBE: "caution",
  WAITLIST: "caution",
  NO: "neutral",
  NO_RESPONSE: "neutral",
};

const STATUS_LABEL: Record<RsvpStatus, string> = {
  YES: "GOING",
  MAYBE: "MAYBE",
  WAITLIST: "WAITLIST",
  NO: "NOT GOING",
  NO_RESPONSE: "NO RESPONSE",
};

/** The viewer's own badge on an event — GOING / RESPOND / MAYBE / … — or
 *  null when they have no invitation. Shared with the Home night rows. */
export function myStatusBadge(event: EventSummary): { text: string; tone: BadgeTone } | null {
  const status = event.my_rsvp?.status ?? null;
  // Unanswered invites carry the server's seeded NO: ask for an answer
  // instead of showing NOT GOING (owner 2026-11-16).
  if (isUnanswered(event.my_rsvp)) {
    return eventStarted(event) ? { text: "NO RESPONSE", tone: "neutral" } : { text: "RESPOND", tone: "gold" };
  }
  return status ? { text: STATUS_LABEL[status], tone: STATUS_TONE[status] } : null;
}

/** Night Status shows skates the player isn't invited to (1.8.1): the skate
 *  page is invite-only, so those don't open. */
export function canOpenEvent(event: EventSummary, isDirector: boolean): boolean {
  return event.my_rsvp != null || event.can_manage || isDirector;
}

export function EventCard({ event, compact = false }: { event: EventSummary; compact?: boolean }) {
  const { me } = useAuth();
  const mine = myStatusBadge(event);
  const r = event.roster;
  const pct = fillPct(r);
  const skating = isSkating(r);
  const canOpen = canOpenEvent(event, !!me?.is_director);

  const body = (
    <>
        <View style={styles.topRow}>
          <Text style={styles.title}>{event.display_name}</Text>
          {mine ? (
            <Badge text={mine.text} tone={mine.tone} />
          ) : event.can_manage ? (
            <Badge text="MANAGE" tone="neutral" />
          ) : !canOpen ? (
            <Badge text="NOT INVITED" tone="neutral" />
          ) : null}
        </View>

        <Text style={styles.meta}>
          {formatEventDate(event.date)}
          {event.start_time ? ` · ${formatTime(event.start_time)}` : ""}
          {!compact && event.location ? ` · ${event.location}` : ""}
        </Text>
        {/* A party's cost, or a skate's price when it isn't the usual one (server 0.40.0+). */}
        {event.cost_per_person ? (
          <Text style={styles.meta}>
            Cost per {skating ? "player" : "person"}: ${event.cost_per_person}
          </Text>
        ) : null}

        {pct != null ? <FillBar pct={pct} tone={rosterHealth(r)} /> : null}

        <View style={styles.bottomRow}>
          <Text style={styles.roster}>
            {rosterLabel(r.skaters, r.capacity, skating ? "skaters" : "going")}
            {skating && r.goalies_needed != null ? ` · ${r.goalies} / ${r.goalies_needed} G` : ""}
          </Text>
          <View style={styles.badges}>
            {rosterBadges(r).map((b) => (
              <Badge key={b.label} text={b.label} tone={b.tone} />
            ))}
          </View>
        </View>
    </>
  );

  if (!canOpen) {
    return (
      <View style={styles.card} accessible accessibilityLabel={`${event.display_name}, not invited`}>
        {body}
      </View>
    );
  }
  return (
    <Link href={`/event/${event.id}`} asChild>
      <Tap feedback="row" style={styles.card}>
        {body}
      </Tap>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: { color: colors.text, fontSize: font.base, fontWeight: "700", flexShrink: 1 },
  meta: { color: colors.textMuted, fontSize: font.sm },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  roster: { color: colors.text, fontSize: font.sm, flexShrink: 1 },
  badges: { flexDirection: "row", gap: spacing.xs, flexShrink: 0, flexWrap: "wrap" },
});
