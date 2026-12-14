import { useCallback, useState } from "react";
import {
  Alert,
  Image,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Link, useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ApiError } from "@/src/api/client";
import type { HomeNight } from "@/src/api/types";
import { useAuth } from "@/src/auth/AuthContext";
import { SHAME_BOX, hasBeta } from "@/src/beta";
import { AppFooter } from "@/src/components/AppFooter";
import { BrandImage } from "@/src/components/BrandImage";
import { HomeAdBanner } from "@/src/components/HomeAdBanner";
import { DirectorToolsCard } from "@/src/components/DirectorToolsCard";
import { EventCard, canOpenEvent, myStatusBadge } from "@/src/components/EventCard";
import { Tap } from "@/src/components/Tap";
import { TeamAssignmentCard } from "@/src/components/TeamAssignmentCard";
import { PromotionCard } from "@/src/components/PromotionCard";
import { ShameBoxCard } from "@/src/components/ShameBoxCard";
import { UpdatePill } from "@/src/components/UpdatePill";
import { VerifyBanner } from "@/src/components/VerifyBanner";
import { Badge, Button, Card, ErrorState, Loading } from "@/src/components/ui";
import { useBranding, useHome, useHomeAds, useInbox, usePolls } from "@/src/hooks/queries";
import { colors, font, spacing } from "@/src/theme";
import { usePullToRefresh } from "@/src/hooks/usePullToRefresh";
import { formatEventDate, formatTime } from "@/src/format";
import { nightSpotsText, nightsByNextSkate } from "@/src/nightStatus";

const WORDMARK = require("@/assets/brand/wordmark.png");
const HERO = require("@/assets/brand/hero.jpg");

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { me, signOut } = useAuth();
  const query = useHome();
  const branding = useBranding();
  const ads = useHomeAds();
  // Like a website page load (owner 2026-10-21): every visit to Home — and a
  // pull-to-refresh — picks a fresh header, hero and ad, and picks up Admin
  // changes. Tabs keep Home mounted, so this runs on focus, not on mount.
  const [visit, setVisit] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setVisit((v) => v + 1);
      void branding.refetch();
      void ads.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );
  const pull = usePullToRefresh(
    useCallback(async () => {
      setVisit((v) => v + 1);
      await Promise.all([query.refetch(), branding.refetch(), ads.refetch()]);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query.refetch]),
  );
  const [nightsOpen, setNightsOpen] = useState(false);

  function confirmSignOut() {
    Alert.alert("Log out?", "You'll need to sign in again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: () => signOut() },
    ]);
  }

  const brand = (
    <View>
      <View style={[styles.brandBar, { paddingTop: insets.top + spacing.sm }]}>
        {/* Header + hero follow the website (Admin → Header / Home hero images). */}
        <BrandImage url={branding.data?.header_url} fallback={WORDMARK} style={styles.wordmark} resizeMode="contain" />
        <Text style={styles.tagline}>Four Decades{"\n"}One Brotherhood</Text>
      </View>
      <View style={styles.heroFrame}>
        <BrandImage url={branding.data?.hero_url} fallback={HERO} style={styles.hero} fitWidth />
      </View>
    </View>
  );

  if (query.isLoading) {
    return (
      <View style={styles.screen}>
        {brand}
        <Loading label="Loading…" />
      </View>
    );
  }
  if (query.isError || !query.data) {
    return (
      <View style={styles.screen}>
        {brand}
        <ErrorState
          message={
            query.error instanceof ApiError ? query.error.detail : "Couldn't load the home screen."
          }
          onRetry={() => query.refetch()}
        />
      </View>
    );
  }

  const { notices, next_skate, nights, custom_events, team_assignment, latest_app_version } =
    query.data;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={pull.refreshing}
          onRefresh={pull.onRefresh}
          tintColor={colors.gold}
        />
      }
    >
      {brand}

      <View style={styles.body}>
        <View style={styles.greetingRow}>
          <Text style={styles.greeting} numberOfLines={1}>
            Hi {me?.first_name || me?.username}
          </Text>
          <UpdatePill homeLatest={latest_app_version} />
        </View>

        <VerifyBanner />

        {/* Ad spot (server 0.38.1+): Admin → Home page ads, Show on App or Both. */}
        <HomeAdBanner visit={visit} />

        {/* Waitlist promotions to answer (server 0.36.0+): first, they hold a spot. */}
        {(query.data.pending_promotions ?? []).map((p) => (
          <PromotionCard key={p.event_id} eventId={p.event_id} promotion={p} eventName={p.event_name} />
        ))}

        <InboxRow />

        <PollsCard />

        {/* The Bender Box (server 0.43.0, Beta shame_box). */}
        <ShameBoxCard />

        {notices.length > 0 ? (
          <Card accent="public">
            <Text style={styles.noticeLabel}>League notices</Text>
            {notices.map((n) => (
              <Text key={n.id} style={styles.noticeText}>
                {n.message}
              </Text>
            ))}
          </Card>
        ) : null}

        {next_skate ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {next_skate.is_skating === false ? "Your next event" : "Your next skate"}
            </Text>
            <EventCard event={next_skate} />
          </View>
        ) : (
          <Card>
            <Text style={styles.muted}>You have no upcoming skates.</Text>
          </Card>
        )}

        {team_assignment ? (
          <TeamAssignmentCard
            assignment={team_assignment}
            onPress={() => router.push(`/event/${team_assignment.event_id}`)}
          />
        ) : null}

        <View style={styles.section}>
          <Tap
            feedback="row"
            onPress={() => setNightsOpen((o) => !o)}
            style={styles.collapseHeader}
            hitSlop={8}
          >
            <Text style={[styles.sectionLabel, styles.noMargin]}>Night status</Text>
            <Ionicons
              name={nightsOpen ? "chevron-down" : "chevron-forward"}
              size={16}
              color={colors.textMuted}
            />
          </Tap>
          {nightsOpen ? (
            <NightStatusCard nights={nights} />
          ) : null}
        </View>

        {custom_events.length > 0 ? (
          <>
            <Text style={styles.sectionLabel}>Other events</Text>
            {custom_events.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </>
        ) : null}

        <SkateDirectorsRow />

        <LinksCard />

        <DirectorToolsCard />

        <Button label="Sign out" variant="secondary" onPress={confirmSignOut} style={styles.signOut} />

        <AppFooter />
      </View>
    </ScrollView>
  );
}

/** Who runs which skate group (1.8.0) — app/directors.tsx. */
function SkateDirectorsRow() {
  const router = useRouter();
  return (
    <Card>
      <Tap feedback="row" style={styles.inboxRow} onPress={() => router.push("/directors" as never)}>
        <Ionicons name="people-outline" size={20} color={colors.gold} />
        <Text style={styles.inboxLabel}>Skate Directors</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Tap>
    </Card>
  );
}

// Links (1.9.0, owner 2026-12-08): under Skate Directors.
const HOME_LINKS: { label: string; icon: keyof typeof Ionicons.glyphMap; url?: string; route?: string }[] = [
  { label: "OBH Website", icon: "globe-outline", url: "https://www.obhockey.org" },
  { label: "OBH Store", icon: "cart-outline", url: "https://teamlocker.squadlocker.com/#/lockers/obh-275566" },
  { label: "Jerseys", icon: "shirt-outline", route: "/jerseys" },
  // Owner 2026-12-14: same as the website's Home Quick links.
  { label: "My Polls", icon: "stats-chart-outline", route: "/polls" },
];

function LinksCard() {
  const router = useRouter();
  const { me } = useAuth();
  // Bender Report (server 0.43.0) with the Bender Box Beta on.
  const links = hasBeta(me, SHAME_BOX)
    ? [
        ...HOME_LINKS,
        { label: "Bender Report", icon: "alert-circle-outline" as const, route: "/shame-box/report" },
        // Owner 2026-12-14 (server 0.44.3).
        { label: "Bender Rankings", icon: "trophy-outline" as const, route: "/shame-box/rankings" },
      ]
    : HOME_LINKS;
  return (
    <Card>
      <Text style={styles.linksHeading}>Links</Text>
      {links.map((l, i) => (
        <Tap
          key={l.label}
          feedback="row"
          style={[styles.inboxRow, styles.linkRow, i > 0 && styles.linkRowBorder]}
          onPress={() => (l.route ? router.push(l.route as never) : Linking.openURL(l.url!).catch(() => {}))}
          accessibilityRole={l.route ? "button" : "link"}
          accessibilityLabel={l.label}
          accessibilityHint={l.url ? "Opens in your browser" : undefined}
        >
          <Ionicons name={l.icon} size={20} color={colors.gold} />
          <Text style={styles.inboxLabel}>{l.label}</Text>
          <Ionicons name={l.url ? "open-outline" : "chevron-forward"} size={18} color={colors.textMuted} />
        </Tap>
      ))}
    </Card>
  );
}

function InboxRow() {
  const router = useRouter();
  const inbox = useInbox();
  const unread = inbox.data?.unread_total ?? 0;
  return (
    <Card>
      <Tap feedback="row" style={styles.inboxRow} onPress={() => router.push("/inbox" as never)}>
        <Ionicons name="mail-outline" size={20} color={colors.gold} />
        <Text style={styles.inboxLabel}>Inbox</Text>
        {unread > 0 ? (
          <View style={styles.inboxBadge}>
            <Text style={styles.inboxBadgeText}>{unread > 9 ? "9+" : unread}</Text>
          </View>
        ) : null}
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Tap>
    </Card>
  );
}

function PollsCard() {
  const router = useRouter();
  const polls = usePolls();
  const open = (polls.data ?? []).filter((p) => !p.all_answered);
  if (open.length === 0) return null;
  return (
    <Card accent="public">
      <Text style={styles.noticeLabel}>
        {open.length === 1 ? "Poll" : "Polls"} to answer
      </Text>
      {open.map((p) => (
        <Tap
          feedback="row"
          key={p.id}
          style={styles.pollRow}
          onPress={() => router.push(`/polls/${p.id}` as never)}
        >
          <Text style={styles.pollTitle}>{p.title}</Text>
          <Text style={styles.pollMeta}>{p.answered_q}/{p.total_q}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </Tap>
      ))}
    </Card>
  );
}

/** Next up first, like the website's Home table (1.8.3): soonest skate at the
 *  top; nights with nothing scheduled folded away below, in day order. One
 *  compact row per night — name, date, spots open, your own status (owner
 *  2026-12-01: "not too busy"; Art + Amy). */
function NightStatusCard({ nights }: { nights: HomeNight[] }) {
  const { dated, undated } = nightsByNextSkate(nights);
  const [undatedOpen, setUndatedOpen] = useState(false);
  return (
    <Card style={styles.nightCard}>
      {dated.map((night, i) => (
        <NightRow key={night.id} night={night} last={i === dated.length - 1 && undated.length === 0} />
      ))}
      {undated.length > 0 ? (
        <>
          <Tap
            feedback="row"
            onPress={() => setUndatedOpen((o) => !o)}
            style={[styles.collapseHeader, styles.undatedHeader]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityState={{ expanded: undatedOpen }}
          >
            <Text style={[styles.muted, styles.undatedLabel]}>Nights with no date set ({undated.length})</Text>
            <Ionicons
              name={undatedOpen ? "chevron-down" : "chevron-forward"}
              size={14}
              color={colors.textMuted}
            />
          </Tap>
          {undatedOpen
            ? undated.map((night, i) => (
                <View
                  key={night.id}
                  style={[styles.undatedRow, i < undated.length - 1 && styles.nightRowBorder]}
                  accessible
                  accessibilityLabel={`${night.name}, no date set`}
                >
                  <Text style={styles.undatedName}>{night.name}</Text>
                </View>
              ))
            : null}
        </>
      ) : null}
    </Card>
  );
}

function NightRow({ night, last }: { night: HomeNight; last?: boolean }) {
  const { me } = useAuth();
  const event = night.next_event!;
  const canOpen = canOpenEvent(event, !!me?.is_director);
  const goalieOnly = !!me?.is_goalie && !me?.is_goalie_skater;
  const spots = nightSpotsText(event, goalieOnly);
  const mine = myStatusBadge(event);
  const when = `${formatEventDate(event.date)}${event.start_time ? ` · ${formatTime(event.start_time)}` : ""}`;
  const a11y = [
    night.name,
    when.replace(" · ", " at "),
    spots.text,
    spots.goalieNeed,
    canOpen ? (mine ? `you: ${mine.text.toLowerCase()}` : null) : "you're not invited",
  ]
    .filter(Boolean)
    .join(", ");

  const body = (
    <>
      <View style={styles.nightMain}>
        <Text style={styles.nightTitle} numberOfLines={1}>
          {night.name}
        </Text>
        <Text style={styles.nightMeta}>
          {when}
          {spots.text ? (
            <Text style={canOpen && spots.text.includes("open") ? styles.spotsOpen : undefined}>
              {` · ${spots.text.replace(/ /g, "\u00a0")}`}
            </Text>
          ) : null}
        </Text>
        {spots.goalieNeed ? (
          <Text style={[styles.nightMeta, canOpen && styles.goalieNeed]}>{spots.goalieNeed}</Text>
        ) : null}
      </View>
      {canOpen ? (
        mine ? (
          <Badge text={mine.text} tone={mine.tone} />
        ) : null
      ) : (
        <Text style={styles.notInvited}>Not invited</Text>
      )}
      {canOpen ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
    </>
  );

  // One flat object: Link asChild spreads the child's style, so an array
  // would lose its entries.
  const rowStyle = StyleSheet.flatten([styles.nightRow, !last && styles.nightRowBorder]);
  if (!canOpen) {
    return (
      <View style={rowStyle} accessible accessibilityLabel={a11y}>
        {body}
      </View>
    );
  }
  return (
    <Link href={`/event/${event.id}`} asChild>
      <Tap feedback="row" style={rowStyle} accessibilityRole="button" accessibilityLabel={a11y}>
        {body}
      </Tap>
    </Link>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: spacing.xl },
  brandBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.bg,
  },
  wordmark: { width: 150, height: 42 },
  tagline: {
    color: colors.gold,
    fontSize: font.xs,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    lineHeight: 15,
  },
  // The gold rule sits on a frame, not the picture: borders on the image
  // would eat into its height and leave strips at the sides.
  heroFrame: {
    borderTopWidth: 3,
    borderTopColor: colors.gold,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  // Full width; the height follows the picture's shape (BrandImage fitWidth).
  hero: { width: "100%" },
  body: { padding: spacing.lg, gap: spacing.md },
  greetingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  greeting: { color: colors.text, fontSize: font.lg, fontWeight: "800", flexShrink: 1 },
  section: { gap: spacing.sm },
  noticeLabel: {
    color: colors.gold,
    fontSize: font.xs,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  noticeText: { color: colors.text, fontSize: font.sm, lineHeight: 20 },
  pollRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: 4 },
  pollTitle: { color: colors.text, fontSize: font.sm, fontWeight: "600", flex: 1 },
  pollMeta: { color: colors.textMuted, fontSize: font.xs, fontVariant: ["tabular-nums"] },
  inboxRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  linksHeading: { color: colors.textMuted, fontSize: font.xs, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", marginBottom: spacing.xs },
  linkRow: { paddingVertical: spacing.sm },
  linkRowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  inboxLabel: { color: colors.text, fontSize: font.base, fontWeight: "700", flex: 1 },
  inboxBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: colors.red,
    alignItems: "center",
    justifyContent: "center",
  },
  inboxBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: spacing.sm,
  },
  nightCard: { gap: 0, paddingVertical: spacing.xs },
  nightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 44,
  },
  nightMain: { flex: 1, minWidth: 0, gap: 2 },
  nightTitle: { color: colors.text, fontSize: font.base, fontWeight: "700" },
  nightMeta: { color: colors.textMuted, fontSize: font.sm, fontVariant: ["tabular-nums"] },
  spotsOpen: { color: colors.amber, fontWeight: "600" },
  goalieNeed: { color: colors.red, fontWeight: "700" },
  notInvited: { color: colors.textMuted, fontSize: font.sm },
  undatedRow: { paddingVertical: spacing.sm },
  undatedName: { color: colors.textMuted, fontSize: font.sm, fontWeight: "600" },
  nightRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  muted: { color: colors.textMuted },
  collapseHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  noMargin: { marginTop: 0 },
  undatedHeader: { paddingVertical: spacing.md },
  undatedLabel: { fontSize: font.sm },
  signOut: { marginTop: spacing.lg },
});
