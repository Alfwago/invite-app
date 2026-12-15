import { useState, type ReactNode } from "react";
import {
  Alert,
  Image,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";

import { ApiError } from "@/src/api/client";
import type {
  DayPlayer,
  EventDetail,
  EventManage,
  EventPatchBody,
  EventPreset,
  InviteeEntry,
  PayOverride,
  RosterAction,
  RosterEntry,
  RosterGuest,
  WaitlistEntry, LockerRoomHealth } from "@/src/api/types";
import { ClockField, DateField, DateTimeField, NumberField } from "@/src/components/pickers";
import { KeyboardAwareScrollView, useFocusScroll } from "@/src/components/KeyboardAwareScrollView";
import { BorrowPicker } from "@/src/components/BorrowCard";
import { useRolePicker } from "@/src/components/RolePicker";
import { addModeOptions, resolveAddMode, type AddMode } from "@/src/addPlayer";
import { buildInviteGroups, groupState, matches, toggleGroup, type InviteGroup } from "@/src/invitePicker";
import { filterChips, inviteStatus, matchesFilter, removeConfirmText, type InviteFilter } from "@/src/inviteList";
import { makePermanentCopy, weekdayOf } from "@/src/borrow";
import { fineBadge, fineSettingsPatch, lateDropLine, lateDropRows } from "@/src/lateDrop";
import { LATE_SCRATCHES_TITLE, lateScratchControl, postConfirmCopy } from "@/src/lateScratch";
import { JerseyIcon } from "@/src/components/TeamAssignmentCard";
import { EMAIL_GUESTS, isBetaTagged } from "@/src/beta";
import { useAuth } from "@/src/auth/AuthContext";
import { useToast } from "@/src/components/Toast";
import { Badge, Button, Card, ErrorState, FillBar, Loading, Segmented, Tap } from "@/src/components/ui";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Rect, Stop } from "react-native-svg";
import { LOCKER_ROOM_COLOR } from "@/src/lockerRoom";
import { formatDateTime, formatEventDate, formatTime } from "@/src/format";
import { fillPct, rosterHealth, spotsOpen } from "@/src/roster";
import { roleTag } from "@/src/roleTag";
import { directorSwitchCopy } from "@/src/rsvpSwitch";
import {
  useCandidates,
  useDeleteEvent,
  useEvent,
  useHeaderImage,
  useInviteSchedule,
  usePatchEvent,
  useEmailGuests,
  usePenaltyBox,
  usePresetMutations,
  usePresets,
  useRosterAction,
  useSendBatch,
  useSendInvites,
} from "@/src/hooks/queries";
import { colors, font, radius, spacing } from "@/src/theme";
import { usePullToRefresh } from "@/src/hooks/usePullToRefresh";
import { NameBadge } from "@/src/components/NameBadge";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "settings", label: "Settings" },
  { key: "communications", label: "Comms" },
  { key: "roster", label: "Roster" },
  { key: "advanced", label: "Advanced" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export default function ManageEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useEvent(id);
  const pull = usePullToRefresh(query.refetch);
  const [tab, setTab] = useState<TabKey>("overview");
  // Roster → "Add a player" mode; kept here so it survives tab switches and
  // adds, for as long as this screen is open (never persisted).
  const [addMode, setAddMode] = useState<AddMode | null>(null);

  if (query.isLoading) return <Loading label="Loading event…" />;
  if (query.isError || !query.data) {
    return (
      <ErrorState
        message={
          query.error instanceof ApiError ? query.error.detail : "Couldn't load this event."
        }
        onRetry={() => query.refetch()}
      />
    );
  }

  const event = query.data;
  if (!event.can_manage || !event.manage) {
    return <ErrorState message="You don't manage this event." />;
  }
  const manage = event.manage;

  return (
    <>
      <Stack.Screen options={{ title: "Manage event" }} />

      <View style={styles.tabBarWrap}>
        <View style={styles.tabBar}>
          {TABS.map((t) => (
            <Tap
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[styles.tab, tab === t.key && styles.tabActive]}
            >
              <Text
                style={[styles.tabText, tab === t.key && styles.tabTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {t.key === "roster" && event.is_skating === false ? "Who's Going" : t.label}
              </Text>
            </Tap>
          ))}
        </View>
      </View>

      <KeyboardAwareScrollView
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
        {tab === "overview" ? <OverviewPanel event={event} manage={manage} /> : null}
        {tab === "settings" ? <SettingsPanel event={event} /> : null}
        {tab === "communications" ? <CommunicationsPanel event={event} manage={manage} /> : null}
        {tab === "roster" ? <RosterCard event={event} addMode={addMode} onAddMode={setAddMode} /> : null}
        {tab === "advanced" ? <AdvancedPanel event={event} manage={manage} /> : null}
      </KeyboardAwareScrollView>
    </>
  );
}

// ====================================================================
// OVERVIEW
// ====================================================================

function OverviewPanel({ event, manage }: { event: EventDetail; manage: EventManage }) {
  const router = useRouter();
  const r = event.roster;
  const going = event.players.filter((p) => p.status === "YES").length;
  const maybe = event.players.filter((p) => p.status === "MAYBE").length;
  // From the invite list, where the server sends an unanswered (seeded NO)
  // invite as NO_RESPONSE, so nobody counts as both No and No response.
  const no = manage.invitees.filter((i) => i.status === "NO").length;
  const noResp = manage.invitees.filter((i) => i.status === "NO_RESPONSE").length;
  const emailGuestsGoing = event.day_players.filter((d) => d.is_guest).length;
  const pct = fillPct(r);
  // A non-skating event (party, golf outing — server 0.40.0+): no goalies,
  // Team Generator or skater wording (owner 2026-10-27).
  const skating = event.is_skating !== false;
  const open = spotsOpen(r);

  return (
    <>
      <Card accent="director">
        <Text style={styles.dirTag}>Director only</Text>
        <Text style={styles.title}>{event.display_name}</Text>
        <Text style={styles.meta}>
          {formatEventDate(event.date)}
          {event.start_time ? ` · ${formatTime(event.start_time)}` : ""}
        </Text>
        {event.location ? <Text style={styles.meta}>{event.location}</Text> : null}
        <View style={styles.badgeRow}>
          <Badge text={event.status} tone="neutral" />
          {event.rsvp_locked ? (
            <Badge text={skating ? "SKATERS LOCKED" : "RSVPS LOCKED"} tone="bad" />
          ) : null}
          {skating && event.goalie_rsvp_locked ? <Badge text="GOALIES LOCKED" tone="bad" /> : null}
        </View>
        {skating ? (
          <Button
            label="Team generator"
            variant="secondary"
            onPress={() => router.push(`/teams?event=${event.id}` as never)}
          />
        ) : null}
      </Card>

      {manage.locker_room ? <LockerRoomCard health={manage.locker_room} /> : null}

      <Card>
        <Text style={styles.heading}>Capacity</Text>
        <View style={styles.tiles}>
          <StatTile
            value={`${r.skaters}`}
            sub={r.capacity != null ? `/ ${r.capacity}` : undefined}
            label={skating ? "Skaters" : "Going"}
          />
          {skating ? (
            <StatTile
              value={`${r.goalies}`}
              sub={r.goalies_needed != null ? `/ ${r.goalies_needed}` : undefined}
              label="Goalies"
            />
          ) : null}
          <StatTile value={`${r.waitlist}`} label="Waitlist" />
        </View>
        {pct != null ? <FillBar pct={pct} tone={rosterHealth(r)} /> : null}
        <Text style={styles.meta}>
          {r.is_full
            ? skating
              ? "Roster full"
              : "Full"
            : open != null
              ? `${open} ${skating ? "skater " : ""}spot${open === 1 ? "" : "s"} open`
              : `${r.skaters} ${skating ? "in" : "going"}`}
          {skating && (r.goalie_spots_open ?? 0) > 0 ? ` · needs ${r.goalie_spots_open} goalie` : ""}
        </Text>
      </Card>

      <Card>
        <Text style={styles.heading}>RSVPs</Text>
        <View style={styles.countGrid}>
          <CountCell label="Yes" value={going} />
          <CountCell label="Maybe" value={maybe} />
          <CountCell label="No" value={no} />
          <CountCell label="No response" value={noResp} />
          <CountCell label="+1s" value={r.guest_yes} />
          {/* Email guests who said Yes are walk-on rows too (server 0.42.0);
              a party lists them as Guests, not Walk-ons. */}
          {/* Shown while guests are going even with the Beta off (1.8.3). */}
          {!skating && (event.can_invite_guests || emailGuestsGoing > 0) ? (
            <CountCell label="Guests" value={emailGuestsGoing} />
          ) : null}
          <CountCell label={skating ? "Day players" : "Walk-ons"} value={r.day_players - emailGuestsGoing} />
        </View>
      </Card>

      <Card>
        <Text style={styles.heading}>Invites</Text>
        <Text style={styles.status}>
          {event.invites_sent_at
            ? `Sent ${formatDateTime(event.invites_sent_at)}`
            : manage.invites_send_at
              ? `Scheduled for ${formatDateTime(manage.invites_send_at)}`
              : "Not sent yet."}
        </Text>
        {manage.penalty_box.length > 0 ? (
          <Text style={styles.status}>
            {manage.penalty_box.length} player{manage.penalty_box.length === 1 ? "" : "s"} in the
            penalty box
          </Text>
        ) : null}
      </Card>
    </>
  );
}

// Locker Room Health (server 0.44.0, owner 2026-12-10): Locker Room ratings
// of the players going. Layout per Art, copy per Amy.
function LockerRoomCard({ health }: { health: LockerRoomHealth }) {
  const lastOut = health.counts.last_out;
  return (
    <Card>
      <Text style={styles.heading}>Locker Room Health</Text>
      {health.going === 0 ? (
        <Text style={styles.meta}>No one's going yet.</Text>
      ) : (
        <>
          <View style={styles.tiles}>
            {health.tiers.map((t) => (
              <StatTile
                key={t.key || "unrated"}
                value={`${t.count}`}
                label={t.label}
                color={t.count ? (LOCKER_ROOM_COLOR[t.key] ?? colors.textMuted) : undefined}
              />
            ))}
          </View>
          {health.rated > 0 ? (
            <>
              <LockerRoomBar health={health} />
              <Text style={styles.meta}>
                Based on {health.rated} rated of {health.going} going
                {health.unrated ? ` · ${health.unrated} not rated` : ""}.
              </Text>
            </>
          ) : (
            <Text style={styles.meta}>
              None of the {health.going} going are rated yet. Set Locker Room on their player profiles.
            </Text>
          )}
        </>
      )}
    </Card>
  );
}

// Fixed green (left) -> amber -> red (right) scale with a mark at the
// Health score (owner 2026-12-10): (Last One Out + Few and Screw x 0.75) / rated.
function LockerRoomBar({ health }: { health: LockerRoomHealth }) {
  const at = Math.max(0, Math.min(100, health.marker ?? 50));
  return (
    <View accessibilityRole="image" accessibilityLabel={`Locker Room Health: ${health.assessment?.title ?? ""}`}>
      <View style={styles.lockerScale}>
        <View style={styles.lockerBar}>
          <Svg width="100%" height="100%">
            <Defs>
              <SvgLinearGradient id="lr" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={LOCKER_ROOM_COLOR.last_out} />
                <Stop offset="0.5" stopColor={LOCKER_ROOM_COLOR.one_done} />
                <Stop offset="1" stopColor={LOCKER_ROOM_COLOR.bolt} />
              </SvgLinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#lr)" />
          </Svg>
        </View>
        <View style={[styles.lockerMark, { left: `${at}%` }]} />
      </View>
      <View style={styles.lockerEnds}>
        <Text style={styles.lockerEnd}>Big night</Text>
        <Text style={styles.lockerEnd}>Quiet one</Text>
      </View>
      {health.assessment ? (
        <Text style={styles.lockerVerdict}>
          <Text style={styles.lockerVerdictTitle}>{health.assessment.title}. </Text>
          {health.assessment.text}
        </Text>
      ) : null}
    </View>
  );
}

function StatTile({
  value,
  sub,
  label,
  color,
}: {
  value: string;
  sub?: string;
  label: string;
  /** Value colour, e.g. a Locker Room count in its rating's colour. */
  color?: string;
}) {
  return (
    <View style={styles.tile}>
      <Text style={[styles.tileValue, color ? { color } : null]}>
        {value}
        {sub ? <Text style={styles.tileSub}> {sub}</Text> : null}
      </Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function CountCell({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.countCell}>
      <Text style={styles.countValue}>{value}</Text>
      <Text style={styles.countLabel}>
        {label === "+1s" ? (
        // Labels are capitalised; "+1S" reads wrong, so the s stays small.
        <>
          +1<Text style={{ textTransform: "none" }}>s</Text>
        </>
      ) : (
        label
      )}
      </Text>
    </View>
  );
}

// ====================================================================
// SETTINGS
// ====================================================================

function SettingsPanel({ event }: { event: EventDetail }) {
  // An archived skate (6 h after the start) is locked like the website's,
  // except "After the skate": fines get settled after the skate (owner,
  // 2026-10-14).
  if (event.is_past) return <AfterSkateCard event={event} />;
  return (
    <>
      <SettingsCard event={event} />
    </>
  );
}

// Fine late drops + skate fee on an archived skate. Server 0.35.0+ allows
// just these (and director notes) once a skate is archived; an older server
// sends neither field, so only the "locked" note shows.
function AfterSkateCard({ event }: { event: EventDetail }) {
  const patch = usePatchEvent(event.id);
  const m = event.manage!;
  const hasFineSetting = typeof m.fine_late_drops === "boolean";
  const hasSkateFee = typeof m.skate_fee === "number";
  const [fineLateDrops, setFineLateDrops] = useState(m.fine_late_drops ?? true);
  const [skateFee, setSkateFee] = useState(hasSkateFee ? String(m.skate_fee) : "");
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const skating = event.is_skating !== false;

  function save() {
    setError(null);
    patch.mutate(fineSettingsPatch(m, fineLateDrops, skateFee), {
      onSuccess: () => toast.show("Fine settings saved", "success"),
      onError: (e) => setError(errText(e)),
    });
  }

  return (
    <Card>
      <Text style={styles.heading}>{skating ? "After the skate" : "After the event"}</Text>
      <Text style={styles.hint}>
        {skating
          ? "This skate is over, so its other settings are locked. Fines can still be settled."
          : "This event is over, so its other settings are locked."}
      </Text>
      {hasFineSetting && skating ? (
        <>
          <View style={styles.afterSkateRow}>
            <Text style={styles.label} onPress={() => setFineLateDrops(!fineLateDrops)}>
              Fine late drops
            </Text>
            <View style={styles.fineSwitch}>
              <Switch
                value={fineLateDrops}
                onValueChange={setFineLateDrops}
                trackColor={{ true: colors.gold, false: colors.border }}
                thumbColor="#fff"
                accessibilityLabel="Fine late drops"
              />
            </View>
          </View>
          <Text style={styles.hint}>
            {fineLateDrops
              ? "A skater who dropped inside the warning window owes the skate fee."
              : "No late drop on this skate owes anything. Nobody is notified."}
          </Text>
        </>
      ) : null}
      {hasSkateFee ? (
        <Field label={skating ? "Skate fee, $ (a late drop is fined the same)" : "Cost per person, $"}>
          <NumberField value={skateFee} onChange={setSkateFee} min={0} max={skating ? 100 : 500} placeholder="—" />
        </Field>
      ) : null}
      {hasFineSetting || hasSkateFee ? (
        <>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={skating ? "Save fine settings" : "Save"} onPress={save} loading={patch.isPending} />
        </>
      ) : null}
    </Card>
  );
}

function SettingsCard({ event }: { event: EventDetail }) {
  const patch = usePatchEvent(event.id);
  const m = event.manage!;

  const [title, setTitle] = useState(m.title ?? "");
  const [startTime, setStartTime] = useState(event.start_time?.slice(0, 5) ?? "");
  const [date, setDate] = useState(m.date ?? "");
  const [location, setLocation] = useState(event.location ?? "");
  // Venue details (server 0.40.0+; hidden on an older server).
  const skating = event.is_skating !== false;
  const hasVenue = typeof m.directions_url === "string";
  const [arriveBy, setArriveBy] = useState(event.arrive_by?.slice(0, 5) ?? "");
  const [directions, setDirections] = useState(m.directions_url ?? "");
  const [venueNotes, setVenueNotes] = useState(event.venue_notes ?? "");
  const [allowFamily, setAllowFamily] = useState(!!event.allow_family);
  const [capacity, setCapacity] = useState(event.capacity != null ? String(event.capacity) : "");
  const [goaliesNeeded, setGoaliesNeeded] = useState(
    event.goalies_needed != null ? String(event.goalies_needed) : "",
  );
  const [warnHours, setWarnHours] = useState(
    m.rsvp_change_warning_hours != null ? String(m.rsvp_change_warning_hours) : "",
  );
  const [allowGuests, setAllowGuests] = useState(event.allow_guests);
  const [autoWaitlist, setAutoWaitlist] = useState(event.auto_waitlist_enabled);
  const [rsvpLocked, setRsvpLocked] = useState(event.rsvp_locked);
  const [goalieLocked, setGoalieLocked] = useState(event.goalie_rsvp_locked);
  const [beer, setBeer] = useState(event.beer_guy_enabled);
  const [whiskey, setWhiskey] = useState(event.whiskey_guy_enabled);
  const [whiskeyPays, setWhiskeyPays] = useState(m.whiskey_guy_pays);
  // Server 0.35.0+: "Fine late drops" (next to the warning hours) and the
  // skate fee the fine equals. Older server: both hidden, never sent.
  const hasFineSetting = typeof m.fine_late_drops === "boolean";
  const hasSkateFee = typeof m.skate_fee === "number";
  const [fineLateDrops, setFineLateDrops] = useState(m.fine_late_drops ?? true);
  const [skateFee, setSkateFee] = useState(hasSkateFee ? String(m.skate_fee) : "");
  // Measured so the Fine switch sits on the middle of the warning picker.
  const [warnLabelH, setWarnLabelH] = useState(0);
  const [warnChipH, setWarnChipH] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const numOrNull = (s: string) => (s.trim() === "" ? null : Number(s));

  function save() {
    setError(null);
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setError("Date must be YYYY-MM-DD.");
      return;
    }
    if (startTime && !/^\d{1,2}:\d{2}$/.test(startTime.trim())) {
      setError("Pick a valid start time, or clear it.");
      return;
    }
    if (arriveBy && !/^\d{1,2}:\d{2}$/.test(arriveBy.trim())) {
      setError("Pick a valid arrive-by time, or clear it.");
      return;
    }
    const body: EventPatchBody = {
      title: title.trim(),
      date: date.trim() || undefined,
      start_time: startTime.trim() ? `${startTime.trim()}:00` : null,
      location: location.trim(),
      capacity: numOrNull(capacity),
      goalies_needed: numOrNull(goaliesNeeded),
      rsvp_change_warning_hours: numOrNull(warnHours),
      allow_guests: allowGuests,
      auto_waitlist_enabled: autoWaitlist,
      rsvp_locked: rsvpLocked,
      goalie_rsvp_locked: goalieLocked,
      beer_guy_enabled: beer,
      whiskey_guy_enabled: whiskey,
      whiskey_guy_pays: whiskeyPays,
      ...fineSettingsPatch(m, fineLateDrops, skateFee),
      ...(hasVenue
        ? {
            arrive_by: arriveBy.trim() ? `${arriveBy.trim()}:00` : null,
            directions_url: directions.trim(),
            venue_notes: venueNotes.trim(),
            allow_family: skating && allowFamily,
          }
        : {}),
    };
    patch.mutate(body, {
      onError: (e) => setError(errText(e)),
    });
  }

  return (
    <Card>
      <Text style={styles.heading}>Event settings</Text>

      <Field label={skating ? "Title (blank = night name)" : "Title"}>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder={event.display_name}
          placeholderTextColor={colors.textMuted}
        />
      </Field>

      <Field label="Date">
        <DateField value={date} onChange={setDate} placeholder="Pick a date" />
      </Field>

      <Field label="Start time">
        <ClockField
          value={startTime}
          onChange={setStartTime}
          placeholder={event.start_time ? formatTime(event.start_time) : "Pick a time"}
        />
      </Field>

      <Field label="Location">
        <TextInput
          style={styles.input}
          value={location}
          onChangeText={setLocation}
          placeholder="Rink / address"
          placeholderTextColor={colors.textMuted}
        />
      </Field>

      {hasVenue ? (
        <View style={styles.venueBox}>
          <Text style={styles.label}>{skating ? "Different venue details" : "Venue details"}</Text>
          <Field label="Arrive by">
            <ClockField value={arriveBy} onChange={setArriveBy} placeholder="Optional" />
          </Field>
          <Field label="Directions link">
            <TextInput
              style={styles.input}
              value={directions}
              onChangeText={setDirections}
              placeholder="Blank = a map of the location"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
          </Field>
          <Field label="Venue notes">
            <TextInput
              style={[styles.input, styles.multiline]}
              value={venueNotes}
              onChangeText={setVenueNotes}
              placeholder="Parking, entrance…"
              placeholderTextColor={colors.textMuted}
              multiline
            />
          </Field>
          {skating ? (
            <ToggleRow label="Ask how many family are coming" value={allowFamily} onChange={setAllowFamily} />
          ) : null}
        </View>
      ) : null}

      <View style={styles.twoCol}>
        <Field label={skating ? "Roster limit" : "Headcount limit"} style={styles.col}>
          <NumberField
            value={capacity}
            onChange={setCapacity}
            min={skating ? 4 : 1}
            max={skating ? 60 : 300}
            placeholder="No limit"
          />
        </Field>
        {skating ? (
          <Field label="Goalies needed" style={styles.col}>
            <NumberField
              value={goaliesNeeded}
              onChange={setGoaliesNeeded}
              min={0}
              max={6}
              placeholder="—"
            />
          </Field>
        ) : null}
      </View>

      {/* No late-change warning or fines at a non-skating event. */}
      {skating ? (
      <View style={styles.twoCol}>
        <View style={[styles.field, styles.col]}>
          <Text style={styles.label} onLayout={(e) => setWarnLabelH(e.nativeEvent.layout.height)}>
            Late-change warning (hours before start)
          </Text>
          <View
            onLayout={(e) => {
              // The picker's own height (closed): its first layout. Opening
              // the number list grows this View; ignore that.
              const h = e.nativeEvent.layout.height;
              setWarnChipH((prev) => (prev == null ? h : Math.min(prev, h)));
            }}
          >
            <NumberField
              value={warnHours}
              onChange={setWarnHours}
              min={0}
              max={72}
              unit="h"
              placeholder="—"
            />
          </View>
        </View>
        {hasFineSetting ? (
          // "Fine late drops" label + switch, centred in its half and on the
          // middle of the warning-hours picker (owner, 2026-10-13): pushed down
          // by the picker's label, as tall as the closed picker.
          <View style={styles.col}>
            <View
              style={[
                styles.fineSetting,
                { marginTop: warnLabelH + spacing.xs },
                warnChipH != null ? { height: warnChipH } : null,
              ]}
            >
              <Text style={styles.label} onPress={() => setFineLateDrops(!fineLateDrops)}>
                Fine late drops
              </Text>
              {/* Its own box: in a row taller than the switch, iOS drew it at
                  the row's top (~8pt above the picker's middle). */}
              <View style={styles.fineSwitch}>
                <Switch
                  value={fineLateDrops}
                  onValueChange={setFineLateDrops}
                  trackColor={{ true: colors.gold, false: colors.border }}
                  thumbColor="#fff"
                  accessibilityLabel="Fine late drops"
                />
              </View>
            </View>
          </View>
        ) : null}
      </View>
      ) : null}
      {hasFineSetting && skating ? (
        <Text style={styles.hint}>
          {fineLateDrops
            ? "A skater who drops inside the warning window owes the skate fee. Goalies, the night's director and comped players never do."
            : "No late drop on this skate owes anything."}
        </Text>
      ) : null}
      {hasSkateFee ? (
        <Field label={skating ? "Skate fee, $ (a late drop is fined the same)" : "Cost per person, $ (0 = free)"}>
          <NumberField
            value={skateFee}
            onChange={setSkateFee}
            min={0}
            max={skating ? 100 : 500}
            placeholder="—"
            icon="cash-outline"
          />
        </Field>
      ) : null}

      <View style={styles.divider} />
      <View style={styles.toggleGrid}>
        <ToggleButton label="+1s" value={allowGuests} onChange={setAllowGuests} />
        <ToggleButton label="Auto Waitlist" value={autoWaitlist} onChange={setAutoWaitlist} />
        {skating ? <ToggleButton label="Beer Guy" value={beer} onChange={setBeer} /> : null}
        {skating ? <ToggleButton label="Whiskey Guy" value={whiskey} onChange={setWhiskey} /> : null}
      </View>
      {skating && whiskey ? (
        <ToggleRow label="WG Pays" value={whiskeyPays} onChange={setWhiskeyPays} />
      ) : null}
      <View style={styles.lockRow}>
        <ToggleButton label={skating ? "Roster Lock" : "RSVP Lock"} value={rsvpLocked} onChange={setRsvpLocked} />
        {skating ? (
          <ToggleButton label="Goalie Lock" value={goalieLocked} onChange={setGoalieLocked} />
        ) : null}
      </View>
      <Text style={styles.hint}>
        {skating
          ? "Roster and Goalie lock turn on automatically once the first player/goalie is waitlisted."
          : "RSVP lock turns on automatically once the first person is waitlisted."}{" "}
        Turn off and save to unlock.
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Save configuration" onPress={save} loading={patch.isPending} />
    </Card>
  );
}

// ====================================================================
// COMMUNICATIONS
// ====================================================================

// Laid out like the website's tab (1.8.0 / server 0.39.0, owner 2026-10-21,
// after Amy + Art's review): numbered cards in the order a director uses
// them — 1 Send invites, 2 Director message, 3 Invite list, 4 Add to invite
// list, 5 Penalty box.
function CommunicationsPanel({ event, manage }: { event: EventDetail; manage: EventManage }) {
  return (
    <>
      <SendInvitesCard event={event} manage={manage} />
      <DirectorMessageCard event={event} manage={manage} />
      <InviteListCard event={event} manage={manage} />
      <AddInvitesCard event={event} manage={manage} />
      {event.can_invite_guests ? <EmailGuestsCard event={event} /> : null}
      {/* No Penalty Box at a party (owner 2026-11-19). */}
      {event.is_skating !== false ? <PenaltyBoxCard event={event} manage={manage} /> : null}
    </>
  );
}

/** People with no account invited to a party by email (server 0.42.0).
 *  Their email links to a page where they answer without signing in; a
 *  Yes shows on Who's Going as a guest and counts toward the limit. */
function EmailGuestsCard({ event }: { event: EventDetail }) {
  const { me } = useAuth();
  const guests = useEmailGuests(event.id, true);
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const data = guests.list.data;
  const rows = data?.guests ?? [];
  const open = data?.open ?? false;

  function add() {
    guests.add.mutate(
      { name: name.trim(), email: email.trim() },
      {
        onSuccess: (res) => {
          toast.show(res.sent ? `Invite sent to ${name.trim()}` : `Added ${name.trim()}, but the email didn't go out. Try Resend.`);
          setName("");
          setEmail("");
        },
        onError: (e) => Alert.alert("Couldn't add guest", errText(e)),
      },
    );
  }

  function confirmRemove(id: number, who: string) {
    Alert.alert(`Remove ${who}?`, "Their invite link stops working and they come off Who's Going.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => guests.remove.mutate(id, { onError: (e) => Alert.alert("Couldn't remove", errText(e)) }),
      },
    ]);
  }

  return (
    <Card accent="director">
      <Text style={styles.heading}>
        Guests by email{rows.length ? <Text style={styles.stepCount}> ({rows.length})</Text> : null}
        {isBetaTagged(me, EMAIL_GUESTS) ? <Text style={styles.betaTag}>  BETA</Text> : null}
      </Text>
      <Text style={styles.hint}>
        For people without an OBH account: spouses, sponsors, alumni. They get an email with a link to answer Yes
        or No, no sign-in. A Yes shows on Who&apos;s Going as a guest and counts toward the limit.
      </Text>
      {guests.list.isLoading ? <Loading label="Loading…" /> : null}
      {rows.map((g) => (
        <View key={g.id} style={styles.rosterRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.playerName} numberOfLines={1}>
              {g.name}
            </Text>
            <Text style={styles.hint} numberOfLines={1}>
              {g.email}
            </Text>
          </View>
          <Badge text={g.status_label.toUpperCase()} tone={g.status === "YES" ? "good" : "neutral"} />
          {open ? (
            <Tap
              feedback="icon"
              hitSlop={8}
              onPress={() =>
                guests.resend.mutate(g.id, {
                  onSuccess: () => toast.show(`Invite sent to ${g.name}`),
                  onError: (e) => Alert.alert("Couldn't send", errText(e)),
                })
              }
              accessibilityLabel={`${g.sent_at ? "Resend" : "Send"} invite to ${g.name}`}
            >
              <Text style={[styles.commsLink, { marginLeft: spacing.sm }]}>{g.sent_at ? "Resend" : "Send"}</Text>
            </Tap>
          ) : null}
          <Tap feedback="icon" hitSlop={8} onPress={() => confirmRemove(g.id, g.name)} accessibilityLabel={`Remove ${g.name}`}>
            <Text style={[styles.commsLink, { marginLeft: spacing.sm }]}>Remove</Text>
          </Tap>
        </View>
      ))}
      {open ? (
        <View style={styles.addPanel}>
          <Field label="Name">
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={120}
              accessibilityLabel="Guest name"
            />
          </Field>
          <Field label="Email">
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              accessibilityLabel="Guest email"
            />
          </Field>
          <Button
            label="Add and send invite"
            onPress={add}
            loading={guests.add.isPending}
            disabled={!name.trim() || !email.trim()}
          />
        </View>
      ) : data ? (
        <Text style={styles.muted}>This event is over or closed, so guests can&apos;t be added.</Text>
      ) : null}
    </Card>
  );
}

function StepHeading({ n, title, count }: { n: number; title: string; count?: number }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.step}>
        <Text style={styles.stepText}>{n}</Text>
      </View>
      <Text style={styles.heading}>
        {title}
        {count != null ? <Text style={styles.stepCount}> ({count})</Text> : null}
      </Text>
    </View>
  );
}

function DirectorMessageCard({ event, manage }: { event: EventDetail; manage: EventManage }) {
  const [message, setMessage] = useState(event.director_message ?? "");
  const patch = usePatchEvent(event.id);
  const img = useHeaderImage(event.id);
  const dirty = message.trim() !== (event.director_message ?? "").trim();

  async function pick() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (res.canceled || !res.assets?.[0]) return;
    img.set.mutate(res.assets[0].uri, {
      onError: (e) => Alert.alert("Upload failed", errText(e)),
    });
  }

  return (
    <Card accent="public">
      <StepHeading n={2} title="Director message" />
      <Text style={styles.hint}>Shows first in the event messages for everyone, and goes out with the invite.</Text>
      <TextInput
        style={styles.textarea}
        value={message}
        onChangeText={setMessage}
        placeholder="Add a note for the invite…"
        placeholderTextColor={colors.textMuted}
        multiline
      />
      <Button
        label={dirty ? "Save message" : "Message saved"}
        variant="secondary"
        onPress={() =>
          patch.mutate(
            { director_message: message.trim() },
            { onError: (e) => Alert.alert("Couldn't save", errText(e)) },
          )
        }
        disabled={!dirty}
        loading={patch.isPending}
      />

      <Text style={styles.subhead}>Invite header image</Text>
      {manage.invite_header_image ? (
        <Image
          source={{ uri: manage.invite_header_image }}
          style={styles.headerPreview}
          resizeMode="cover"
        />
      ) : (
        <Text style={styles.muted}>Using the default header.</Text>
      )}
      <View style={styles.twoCol}>
        <Button
          label="Choose image"
          variant="secondary"
          onPress={pick}
          loading={img.set.isPending}
          style={styles.grow}
        />
        {manage.invite_header_image ? (
          <Button
            label="Clear"
            variant="secondary"
            onPress={() => img.clear.mutate()}
            loading={img.clear.isPending}
            style={styles.grow}
          />
        ) : null}
      </View>
    </Card>
  );
}

function InviteListCard({ event, manage }: { event: EventDetail; manage: EventManage }) {
  const roster = useRosterAction(event.id);
  const [filter, setFilter] = useState<InviteFilter>("all");

  const busy = roster.isPending;
  const batchOn = manage.batch_invites_enabled;
  const batchIds = new Set(manage.batch_invitee_ids);
  const invitees = [...manage.invitees].sort((a, b) => a.name.localeCompare(b.name));
  const chips = filterChips(invitees);
  // A filter whose last row was removed falls back to All.
  const current = chips.some((c) => c.key === filter) ? filter : "all";
  const shown = invitees.filter((i) => matchesFilter(i, current));

  function act(body: RosterAction, onErr = "Couldn't update the invite list") {
    roster.mutate(body, { onError: (e) => Alert.alert(onErr, errText(e)) });
  }

  function confirmRemove(i: InviteeEntry) {
    Alert.alert("Remove from the invite list?", removeConfirmText(i.name, i.status), [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => act({ action: "remove_invite", player_id: i.player_id }),
      },
    ]);
  }

  // The ⋯ menu: Resend (once sent), batch 2 (when batches are on), Remove.
  function openMenu(i: InviteeEntry) {
    const inBatch = batchOn && batchIds.has(i.player_id);
    const buttons: { text: string; style?: "cancel" | "destructive"; onPress?: () => void }[] = [];
    if (i.sent_at) {
      buttons.push({ text: "Resend invite", onPress: () => act({ action: "send_invite", player_id: i.player_id }) });
    }
    if (batchOn) {
      buttons.push({
        text: inBatch ? "Move to batch 1" : "Move to batch 2",
        onPress: () =>
          act(
            inBatch
              ? { action: "remove_batch", player_id: i.player_id }
              : { action: "add_batch", player_ids: [i.player_id] },
          ),
      });
    }
    buttons.push({ text: "Remove from list…", style: "destructive", onPress: () => confirmRemove(i) });
    buttons.push({ text: "Cancel", style: "cancel" });
    Alert.alert(i.name, undefined, buttons);
  }

  return (
    <Card>
      <StepHeading n={3} title="Invite list" count={invitees.length} />
      {invitees.length === 0 ? (
        <Text style={styles.muted}>No one is on the invite list yet. Add players below, then send.</Text>
      ) : (
        <View style={styles.chips}>
          {chips.map((c) => {
            const on = c.key === current;
            const warn = c.key === "notsent" && !on;
            return (
              <Tap
                key={c.key}
                onPress={() => setFilter(c.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.chip, on && styles.chipOn, warn && styles.chipWarn]}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn, warn && styles.chipTextWarn]}>
                  {c.label} {c.count}
                </Text>
              </Tap>
            );
          })}
        </View>
      )}

      {shown.map((i) => {
        const st = inviteStatus(i);
        const inBatch = batchOn && batchIds.has(i.player_id);
        return (
          <View key={i.player_id} style={[styles.inviteeRow, st.key === "notsent" && styles.inviteeRowUnsent]}>
            <View style={styles.inviteeMain}>
              <Text style={styles.playerName} numberOfLines={1}>
                {i.name}
              </Text>
              <Badge text={st.label} tone={st.tone} />
              {/* Not in this skate's group (owner 2026-10-20: so the director knows). */}
              {i.from_group ? <Badge text={`From ${i.from_group_short || i.from_group}`} tone="caution" /> : null}
              {inBatch ? <Badge text="Batch 2" tone="gold" /> : null}
            </View>
            <View style={styles.inviteeActions}>
              {/* Quiet row actions: only a not-sent row shows Send. */}
              {!i.sent_at ? (
                <Tap
                  onPress={() => act({ action: "send_invite", player_id: i.player_id })}
                  disabled={busy}
                  hitSlop={8}
                  accessibilityLabel={`Send ${i.name} their invite`}
                >
                  <Text style={styles.commsLink}>Send</Text>
                </Tap>
              ) : null}
              <Tap
                onPress={() => openMenu(i)}
                disabled={busy}
                hitSlop={8}
                style={styles.moreBtn}
                accessibilityLabel={`More for ${i.name}`}
              >
                <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
              </Tap>
            </View>
          </View>
        );
      })}
    </Card>
  );
}

function AddInvitesCard({ event, manage }: { event: EventDetail; manage: EventManage }) {
  const roster = useRosterAction(event.id);
  const candidates = useCandidates(event.id);
  const [picked, setPicked] = useState<number[]>([]);
  const busy = roster.isPending;
  const n = picked.length;
  // "Add N and send now" once invites are out (server 0.39.0+; an older
  // server has no can_add_and_send, so the button stays hidden).
  const canSend = !!manage.can_add_and_send;

  function add(send: boolean) {
    if (n === 0) return;
    roster.mutate(
      { action: send ? "add_invites_send" : "add_invites", player_ids: picked },
      {
        onSuccess: () => setPicked([]),
        onError: (e) => Alert.alert("Couldn't add", errText(e)),
      },
    );
  }

  return (
    <Card>
      <StepHeading n={4} title="Add to invite list" />
      <Text style={styles.hint}>Pick whole skate groups or just a few people. Already-invited people aren&apos;t shown.</Text>
      {candidates.isLoading ? (
        <Loading label="Loading…" />
      ) : candidates.data && (candidates.data.invitable.length > 0 || candidates.data.invite_groups?.length) ? (
        <>
          <InvitePicker
            groups={buildInviteGroups(
              candidates.data.invitable,
              candidates.data.invite_groups,
              candidates.data.invited_ids,
            )}
            ownKey={candidates.data.own_group_id != null ? String(candidates.data.own_group_id) : null}
            picked={picked}
            onChange={setPicked}
          />
          {candidates.data.invite_groups ? (
            <Text style={styles.hint}>Players from other skate groups come in as Borrowed.</Text>
          ) : null}
          <View style={styles.twoCol}>
            <Button
              label={n ? `Add ${n} to list` : "Add to list"}
              variant={canSend ? "secondary" : "primary"}
              onPress={() => add(false)}
              disabled={busy || n === 0}
              style={styles.grow}
            />
            {canSend ? (
              <Button
                label={n ? `Add ${n} and send now` : "Add and send now"}
                onPress={() => add(true)}
                disabled={busy || n === 0}
                style={styles.grow}
              />
            ) : null}
          </View>
        </>
      ) : (
        <Text style={styles.muted}>Everyone is already invited.</Text>
      )}
    </Card>
  );
}

function SendInvitesCard({ event, manage }: { event: EventDetail; manage: EventManage }) {
  const patch = usePatchEvent(event.id);
  const sendInvites = useSendInvites(event.id);
  const sendBatch = useSendBatch(event.id);
  const schedule = useInviteSchedule(event.id);

  const [showOptions, setShowOptions] = useState(false);
  const [schedAt, setSchedAt] = useState<Date | null>(null);
  const [batchEnabled, setBatchEnabled] = useState(manage.batch_invites_enabled);
  const [batchDelay, setBatchDelay] = useState(String(manage.batch_invites_delay_hours ?? 24));
  const c = manage.invite_send_counts;

  function send(sendTo?: "new" | "all") {
    sendInvites.mutate(sendTo ? { sendTo } : undefined, {
      onSuccess: (r) => Alert.alert("Invites sent", `${r.notified} notified.`),
      onError: (e) => Alert.alert("Send failed", errText(e)),
    });
  }

  function confirmSend() {
    // Owner 2026-10-20: once invites are out, only the newly added or everyone.
    if (c?.sent_before) {
      const buttons: { text: string; style?: "cancel"; onPress?: () => void }[] = [];
      if (c.new > 0) buttons.push({ text: `Only newly added (${c.new})`, onPress: () => send("new") });
      buttons.push({ text: `Send to all on the list (${c.all})`, onPress: () => send("all") });
      buttons.push({ text: "Cancel", style: "cancel" });
      Alert.alert(
        "Send invites again?",
        c.new > 0
          ? `Invites already went out. ${c.new} on the list haven't been sent one yet.`
          : "Invites already went out, and everyone on the list got one.",
        buttons,
      );
      return;
    }
    const who = c ? `the ${c.all} player${c.all === 1 ? "" : "s"}` : "everyone";
    Alert.alert("Send invites now?", `Emails ${who} on the invite list (not the rest of the skate group).`, [
      { text: "Cancel", style: "cancel" },
      { text: "Send", onPress: () => send(c ? "all" : undefined) },
    ]);
  }

  function scheduleSend() {
    if (!schedAt) {
      Alert.alert("Pick a date and time", "Choose when the invites should go out.");
      return;
    }
    if (schedAt.getTime() <= Date.now()) {
      Alert.alert("That time has passed", "Pick a date and time in the future.");
      return;
    }
    const p = (n: number) => String(n).padStart(2, "0");
    const iso = `${schedAt.getFullYear()}-${p(schedAt.getMonth() + 1)}-${p(schedAt.getDate())}T${p(schedAt.getHours())}:${p(schedAt.getMinutes())}:00`;
    schedule.set.mutate(iso, {
      onSuccess: () => setSchedAt(null),
      onError: (e) => Alert.alert("Couldn't schedule", errText(e)),
    });
  }

  function saveBatch() {
    patch.mutate(
      {
        batch_invites_enabled: batchEnabled,
        batch_invites_delay_hours: Number(batchDelay) || 24,
      },
      { onError: (e) => Alert.alert("Couldn't save", errText(e)) },
    );
  }

  return (
    <Card style={styles.sendCard}>
      <StepHeading n={1} title="Send invites" />
      <Text style={styles.status}>
        {event.invites_sent_at ? (
          <>
            {`Sent ${formatDateTime(event.invites_sent_at)}. `}
            {c && c.new > 0 ? (
              <Text style={styles.pending}>{`${c.new} added since, not sent yet.`}</Text>
            ) : (
              "Everyone on the list has it."
            )}
          </>
        ) : manage.invites_send_at ? (
          `Scheduled for ${formatDateTime(manage.invites_send_at)}${c ? ` · ${c.all} on the invite list` : ""}.`
        ) : (
          `Not sent yet${c ? ` · ${c.all} on the invite list` : ""}.`
        )}
      </Text>

      <Button label="Send invites now" onPress={confirmSend} loading={sendInvites.isPending} />
      {manage.batch_invites_enabled ? (
        <Button
          label="Send batch 2 now"
          variant="secondary"
          onPress={() =>
            sendBatch.mutate(undefined, {
              onSuccess: (r) => Alert.alert("Batch 2 sent", `${r.notified} notified.`),
              onError: (e) => Alert.alert("Send failed", errText(e)),
            })
          }
          loading={sendBatch.isPending}
        />
      ) : null}

      {/* Schedule + batches fold away: most nights it's just the one button. */}
      <View style={styles.divider} />
      <Tap
        onPress={() => setShowOptions((s) => !s)}
        style={styles.foldRow}
        accessibilityRole="button"
        accessibilityState={{ expanded: showOptions }}
      >
        <Text style={styles.status}>
          Schedule: {manage.invites_send_at ? formatDateTime(manage.invites_send_at) : "not set"} · Batches:{" "}
          {manage.batch_invites_enabled ? "on" : "off"}
        </Text>
        <Text style={styles.commsLink}>{showOptions ? "Done" : "Change"}</Text>
      </Tap>

      {showOptions ? (
        <>
          <Text style={styles.subhead}>Schedule for later</Text>
          <DateTimeField value={schedAt} onChange={setSchedAt} minimumDate={new Date()} />
          <View style={styles.twoCol}>
            <Button
              label="Schedule"
              variant="secondary"
              onPress={scheduleSend}
              loading={schedule.set.isPending}
              style={styles.grow}
            />
            {manage.invites_send_at ? (
              <Button
                label="Clear schedule"
                variant="secondary"
                onPress={() => schedule.clear.mutate()}
                loading={schedule.clear.isPending}
                style={styles.grow}
              />
            ) : null}
          </View>

          <View style={styles.divider} />
          <ToggleRow label="Send in two batches" value={batchEnabled} onChange={setBatchEnabled} />
          {batchEnabled ? (
            <Field label="Batch 2 delay (hours)">
              <TextInput
                style={styles.input}
                value={batchDelay}
                onChangeText={setBatchDelay}
                keyboardType="number-pad"
                placeholderTextColor={colors.textMuted}
              />
            </Field>
          ) : null}
          <Button
            label="Save batch settings"
            variant="secondary"
            onPress={saveBatch}
            loading={patch.isPending}
          />
        </>
      ) : null}
    </Card>
  );
}

function PenaltyBoxCard({ event, manage }: { event: EventDetail; manage: EventManage }) {
  const pb = usePenaltyBox(event.id);
  const candidates = useCandidates(event.id);
  const [player, setPlayer] = useState<number | null>(null);
  const [delay, setDelay] = useState("24");
  const [reason, setReason] = useState("");
  const [open, setOpen] = useState(false);

  // Anyone with an invitation is eligible; use invitees minus those already boxed.
  const boxedIds = new Set(manage.penalty_box.map((p) => p.player_id));
  const addable = manage.invitees.filter((i) => !boxedIds.has(i.player_id));

  function add() {
    if (player == null) return;
    pb.add.mutate(
      { player_id: player, delay_hours: Number(delay) || 24, reason: reason.trim() },
      {
        onSuccess: () => {
          setPlayer(null);
          setReason("");
          setOpen(false);
        },
        onError: (e) => Alert.alert("Couldn't add", errText(e)),
      },
    );
  }

  function confirmRemove(name: string, playerId: number) {
    Alert.alert("Take them out of the box?", `${name} will be able to RSVP right away.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => pb.remove.mutate(playerId) },
    ]);
  }

  return (
    <Card accent="director">
      <StepHeading
        n={5}
        title="Penalty box"
        count={manage.penalty_box.length ? manage.penalty_box.length : undefined}
      />
      <Text style={styles.hint}>
        Players in the box can&apos;t RSVP for this skate until their delay has passed. Shown on the invite page, so
        set it up before sending invites.
      </Text>

      {manage.penalty_box.length === 0 ? (
        <Text style={styles.muted}>No one is in the penalty box for this skate.</Text>
      ) : (
        manage.penalty_box.map((p) => (
          <View key={p.id} style={styles.rosterRow}>
            <Text style={styles.playerName} numberOfLines={1}>
              {p.name} · {p.delay_hours}h{p.reason ? ` · ${p.reason}` : ""}
            </Text>
            <Tap feedback="icon" onPress={() => confirmRemove(p.name, p.player_id)} hitSlop={8}>
              <Text style={styles.commsLink}>Remove</Text>
            </Tap>
          </View>
        ))
      )}

      <Button
        label={open ? "Cancel" : "Add to penalty box"}
        variant="secondary"
        onPress={() => setOpen((o) => !o)}
      />
      {open ? (
        <View style={styles.addPanel}>
          {candidates.isLoading ? (
            <Loading label="Loading…" />
          ) : (
            addable.map((i) => (
              <CheckRow
                key={i.player_id}
                label={i.name}
                checked={player === i.player_id}
                onToggle={() => setPlayer((cur) => (cur === i.player_id ? null : i.player_id))}
              />
            ))
          )}
          <View style={styles.twoCol}>
            <Field label="Delay (hours)" style={styles.col}>
              <TextInput
                style={styles.input}
                value={delay}
                onChangeText={setDelay}
                keyboardType="number-pad"
              />
            </Field>
            <Field label="Reason" style={styles.col}>
              <TextInput
                style={styles.input}
                value={reason}
                onChangeText={setReason}
                placeholder="optional"
                placeholderTextColor={colors.textMuted}
              />
            </Field>
          </View>
          <Button label="Add" onPress={add} disabled={player == null || pb.add.isPending} />
        </View>
      ) : null}
    </Card>
  );
}

// ====================================================================
// ROSTER
// ====================================================================

function RosterCard({
  event,
  addMode,
  onAddMode,
}: {
  event: EventDetail;
  addMode: AddMode | null;
  onAddMode: (mode: AddMode) => void;
}) {
  const roster = useRosterAction(event.id);
  const candidates = useCandidates(event.id);
  const [showAdd, setShowAdd] = useState(false);
  const [walkOn, setWalkOn] = useState("");
  const [walkOnGoalie, setWalkOnGoalie] = useState(false);
  const [walkOnRating, setWalkOnRating] = useState("");
  // Walk-On fields scroll near the top on focus, clear of the keyboard.
  const walkOnNameFocus = useFocusScroll();
  const walkOnRatingFocus = useFocusScroll();
  const [editWalkOn, setEditWalkOn] = useState<DayPlayer | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const { pick, modal } = useRolePicker();

  const going = event.players.filter((p) => p.status === "YES");
  // Late drops (server 0.34.3+; directors only — this screen is).
  const lateDrops = lateDropRows(event.players);
  const busy = roster.isPending || bulkBusy;

  // is_goalie_skater comes from the candidates endpoint, not EventDetail.waitlist.
  const gsWaitlist = new Set(
    (candidates.data?.waitlist ?? []).filter((w) => w.is_goalie_skater).map((w) => w.waitlist_id),
  );

  const toast = useToast();

  // `done`: a toast on success, for adds whose result is off-screen (the
  // roster list is above the Add a player card). Borrow keeps its Alerts.
  function act(body: RosterAction, done?: string) {
    roster.mutate(body, {
      onSuccess: done ? () => toast.show(done) : undefined,
      onError: (e) => Alert.alert("Roster update failed", errText(e)),
    });
  }

  // "Select all" for Present/Paid: one on/off toggle per column — on when
  // every eligible row is already set, off otherwise, and flips them all the
  // other way on press (never a half-select). `pays` excludes goalies/
  // directors/beer-or-whiskey guys from Paid, same as their row hides $.
  const presentEligible = [
    ...going.map((p) => ({ player_id: p.player_id, present: p.present })),
    ...event.day_players
      .filter((dp) => !dp.is_reservation)
      .map((dp) => ({ day_player_id: dp.id, present: dp.present })),
  ];
  const paidEligible = [
    ...going.filter((p) => p.pays).map((p) => ({ player_id: p.player_id, paid: p.paid })),
    ...event.day_players
      .filter((dp) => dp.pays && !dp.is_reservation)
      .map((dp) => ({ day_player_id: dp.id, paid: dp.paid })),
  ];
  const presentAllOn = presentEligible.length > 0 && presentEligible.every((t) => t.present);
  const paidAllOn = paidEligible.length > 0 && paidEligible.every((t) => t.paid);

  async function toggleAllPresent() {
    const desired = !presentAllOn;
    setBulkBusy(true);
    try {
      for (const { present, ...target } of presentEligible) {
        if (present !== desired) {
          await roster.mutateAsync({ action: "set_present", present: desired, ...target });
        }
      }
    } catch (e) {
      Alert.alert("Couldn't update everyone's present status", errText(e));
    } finally {
      setBulkBusy(false);
    }
  }

  async function toggleAllPaid() {
    const desired = !paidAllOn;
    setBulkBusy(true);
    try {
      for (const { paid, ...target } of paidEligible) {
        if (paid !== desired) {
          await roster.mutateAsync({ action: "set_paid", paid: desired, ...target });
        }
      }
    } catch (e) {
      Alert.alert("Couldn't update everyone's paid status", errText(e));
    } finally {
      setBulkBusy(false);
    }
  }

  async function promote(w: WaitlistEntry) {
    let role: "goalie" | "skater" | undefined;
    if (gsWaitlist.has(w.waitlist_id)) {
      const choice = await pick(w.name);
      if (choice == null) return; // cancelled → don't promote
      role = choice;
    }
    act({ action: "promote", waitlist_id: w.waitlist_id, ...(role ? { role } : {}) });
  }

  // "Add to <Night>" under a borrowed player's name — director only (this
  // whole screen is), confirmed first. The server is idempotent.
  function confirmMakePermanent(entry: RosterEntry) {
    if (!event.night) return;
    const copy = makePermanentCopy(
      entry.name,
      event.night.name,
      event.night.weekday ?? weekdayOf(event.date),
      entry.borrowed_from_name ?? "",
    );
    Alert.alert(copy.title, copy.body, [
      { text: "Cancel", style: "cancel" },
      { text: copy.button, onPress: () => act({ action: "make_permanent", player_id: entry.player_id }) },
    ]);
  }

  // Goalie & Skater: the director moves them to the other side (0.44.3).
  function switchSide(entry: RosterEntry) {
    const copy = directorSwitchCopy(entry.name, entry.is_goalie, !!entry.side_full);
    const go = () => act({ action: "switch_side", player_id: entry.player_id, to: copy.to as "goalie" | "skater" });
    if (!copy.confirm) return go();
    Alert.alert(copy.confirm.title, copy.confirm.body, [
      { text: "Cancel", style: "cancel" },
      { text: copy.label, onPress: go },
    ]);
  }

  function confirmRemove(entry: RosterEntry) {
    const told = entry.is_borrowed ? " They'll be told they've been taken off this skate." : "";
    Alert.alert("Remove from roster?", `${entry.name} will be set to Not going.${told}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => act({ action: "remove", player_id: entry.player_id }),
      },
    ]);
  }

  function addWalkOn() {
    const name = walkOn.trim();
    if (!name) return;
    const rating = walkOnRating.trim();
    act(
      {
        action: "add_day_player",
        name,
        is_goalie: walkOnGoalie,
        ...(rating ? { rating_ppv: rating } : {}),
      },
      `Added ${name} as a walk-on${walkOnGoalie ? " (goalie)" : ""}`,
    );
    setWalkOn("");
    setWalkOnGoalie(false);
    setWalkOnRating("");
  }

  // "Add a player": one card, Skate Group | Borrow | Walk-On. Borrow only
  // when the server sends can_borrow (0.33+), disabled with its reason when
  // false.
  const modes = addModeOptions({
    nightName: event.night?.name ?? null,
    status: event.status,
    isPast: event.is_past,
    canBorrow: event.manage?.can_borrow,
    canReserve: event.manage?.can_reserve,
    isSkating: event.is_skating,
  });
  const mode = resolveAddMode(addMode, modes);
  const current = modes.find((m) => m.key === mode)!;
  const borrowOff = modes.find((m) => m.key === "borrow" && m.disabledReason);

  return (
    <>
      <Card>
        <Text style={styles.heading}>{event.is_skating === false ? "Who's Going" : "Roster"}</Text>

        <Text style={styles.subhead}>Going ({going.length})</Text>
        {presentEligible.length > 0 || paidEligible.length > 0 ? (
          <View style={styles.bulkRow}>
            {presentEligible.length > 0 ? (
              <Tap feedback="icon" onPress={toggleAllPresent} disabled={busy} hitSlop={6}>
                <Text style={styles.linkText}>
                  {presentAllOn ? "Deselect all present" : "Select all present"}
                </Text>
              </Tap>
            ) : null}
            {paidEligible.length > 0 ? (
              <Tap feedback="icon" onPress={toggleAllPaid} disabled={busy} hitSlop={6}>
                <Text style={styles.linkText}>{paidAllOn ? "Deselect all paid" : "Select all paid"}</Text>
              </Tap>
            ) : null}
          </View>
        ) : null}
        {going.length === 0 ? (
          <Text style={styles.muted}>Nobody yet.</Text>
        ) : (
          going.map((p) => (
            <RosterAdminRow
              key={`p-${p.player_id}`}
              name={p.name}
              isGoalie={p.is_goalie}
              isDirector={p.is_director}
              isHost={p.is_host}
              isAssistantDirector={p.is_assistant_director}
              isActingDirector={p.is_acting_director}
              isNew={!!p.is_new}
              payOverride={p.pay_override}
              onPayOverride={() =>
                choosePayOverride(p.name, p.pay_override ?? "", (v) =>
                  act({ action: "set_pay_override", player_id: p.player_id, pay_override: v }),
                )
              }
              borrowed={!!p.is_borrowed}
              borrowedFrom={p.borrowed_from_name}
              promotionPending={!!p.promotion_pending}
              makePermanentLabel={event.night ? `Add to ${event.night.name}` : undefined}
              onMakePermanent={event.night ? () => confirmMakePermanent(p) : undefined}
              team={p.team}
              pays={p.pays}
              present={p.present}
              paid={p.paid}
              disabled={busy}
              tickDisabled={bulkBusy}
              beerOn={p.is_beer_guy}
              whiskeyOn={p.is_whiskey_guy}
              showBeer={event.beer_guy_enabled}
              showWhiskey={event.whiskey_guy_enabled}
              guests={p.guests}
              onBeer={() =>
                act({ action: "set_beer_guy", player_id: p.is_beer_guy ? null : p.player_id })
              }
              onWhiskey={() =>
                act({ action: "set_whiskey_guy", player_id: p.is_whiskey_guy ? null : p.player_id })
              }
              onGuestPresent={(i, v) =>
                act({ action: "guest_present", player_id: p.player_id, guest_index: i, present: v })
              }
              onGuestPaid={(i, v) =>
                act({ action: "guest_paid", player_id: p.player_id, guest_index: i, paid: v })
              }
              onGuestRemove={(i) =>
                act({ action: "remove_guest", player_id: p.player_id, guest_index: i })
              }
              onPresent={(v) => act({ action: "set_present", player_id: p.player_id, present: v })}
              onPaid={(v) => act({ action: "set_paid", player_id: p.player_id, paid: v })}
              onRemove={() => confirmRemove(p)}
              switchLabel={p.can_switch_side ? directorSwitchCopy(p.name, p.is_goalie, !!p.side_full).label : undefined}
              onSwitchSide={p.can_switch_side ? () => switchSide(p) : undefined}
            />
          ))
        )}

        {event.day_players.map((dp: DayPlayer) =>
          dp.is_reservation ? (
            <ReservedSpotRow
              key={`dp-${dp.id}`}
              dp={dp}
              eventId={event.id}
              busy={busy}
              onFill={(player) =>
                act(
                  { action: "fill_reservation", day_player_id: dp.id, player_id: player.id },
                  `${player.name} is in the reserved spot`,
                )
              }
              onRelease={() =>
                Alert.alert("Release this spot?", "It opens up for players again (and the waitlist, if that's on).", [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Release",
                    style: "destructive",
                    onPress: () => act({ action: "release_reservation", day_player_id: dp.id }, "Spot released"),
                  },
                ])
              }
            />
          ) : editWalkOn?.id === dp.id ? (
            <WalkOnEditor
              key={`dp-${dp.id}`}
              dp={dp}
              skating={event.is_skating !== false}
              busy={busy}
              onCancel={() => setEditWalkOn(null)}
              onSave={(patch) => {
                act({ action: "edit_day_player", day_player_id: dp.id, ...patch });
                setEditWalkOn(null);
              }}
            />
          ) : (
            <RosterAdminRow
              key={`dp-${dp.id}`}
              name={dp.name}
              isGoalie={dp.is_goalie}
              pays={dp.pays}
              payOverride={dp.pay_override}
              onPayOverride={() =>
                choosePayOverride(dp.name, dp.pay_override ?? "", (v) =>
                  act({ action: "set_pay_override", day_player_id: dp.id, pay_override: v }),
                )
              }
              walkOn
              walkOnLabel={dp.is_guest ? "guest" : "walk-on"}
              ratingPpv={event.is_skating !== false ? dp.rating_ppv : null}
              present={dp.present}
              paid={dp.paid}
              disabled={busy}
              tickDisabled={bulkBusy}
              onEdit={() => setEditWalkOn(dp)}
              onPresent={(v) => act({ action: "set_present", day_player_id: dp.id, present: v })}
              onPaid={(v) => act({ action: "set_paid", day_player_id: dp.id, paid: v })}
              onRemove={() => act({ action: "remove_day_player", day_player_id: dp.id })}
            />
          ),
        )}

        {lateDrops.length > 0 ? (
          <>
            <View style={styles.divider} />
            <Text style={styles.subhead}>Late drops ({lateDrops.length})</Text>
            {lateDrops.map((p) => (
              <LateDropRow
                key={`ld-${p.player_id}`}
                entry={p}
                skateFee={event.manage?.skate_fee}
                tickDisabled={bulkBusy}
                onPaid={(v) => act({ action: "set_paid", player_id: p.player_id, paid: v })}
                isPast={!!event.is_past}
                postDisabled={busy}
                onPost={(posted) => {
                  const send = () =>
                    act(
                      { action: "set_late_drop_posted", player_id: p.player_id, posted },
                      posted ? `Posted ${p.name} to ${LATE_SCRATCHES_TITLE}` : `Took ${p.name} off ${LATE_SCRATCHES_TITLE}`,
                    );
                  if (!posted) return send();
                  const copy = postConfirmCopy(p.name);
                  Alert.alert(copy.title, copy.body, [
                    { text: "Cancel", style: "cancel" },
                    { text: copy.button, onPress: send },
                  ]);
                }}
              />
            ))}
          </>
        ) : null}

        {event.waitlist.length > 0 ? (
          <>
            <View style={styles.divider} />
            <Text style={styles.subhead}>Waitlist ({event.waitlist.length})</Text>
            <Text style={styles.muted}>In promotion order — use ▲▼ to reorder.</Text>
            {event.waitlist.map((w: WaitlistEntry, i) => (
              <View key={`w-${w.waitlist_id}`} style={styles.rosterRow}>
                <Text style={styles.wlNum}>{i + 1}</Text>
                <Text style={[styles.playerName, styles.grow]} numberOfLines={1}>
                  {w.name}
                  {gsWaitlist.has(w.waitlist_id) ? " (G/S)" : w.is_goalie ? " (G)" : ""}
                </Text>
                <Tap
                  feedback="icon"
                  onPress={() =>
                    act({ action: "reorder_waitlist", waitlist_id: w.waitlist_id, direction: "up" })
                  }
                  disabled={busy || i === 0}
                  hitSlop={6}
                  style={[styles.arrowBtn, i === 0 && styles.arrowDisabled]}
                >
                  <Text style={styles.arrowText}>▲</Text>
                </Tap>
                <Tap
                  feedback="icon"
                  onPress={() =>
                    act({ action: "reorder_waitlist", waitlist_id: w.waitlist_id, direction: "down" })
                  }
                  disabled={busy || i === event.waitlist.length - 1}
                  hitSlop={6}
                  style={[styles.arrowBtn, i === event.waitlist.length - 1 && styles.arrowDisabled]}
                >
                  <Text style={styles.arrowText}>▼</Text>
                </Tap>
                <Button
                  label="Promote"
                  variant="secondary"
                  onPress={() => promote(w)}
                  disabled={busy}
                  style={styles.promoteBtn}
                />
              </View>
            ))}
          </>
        ) : null}
        {modal}
      </Card>

      <Card>
        <Text style={styles.heading}>Add a player</Text>
        <Segmented
          label="Add a player from"
          value={mode}
          onChange={onAddMode}
          options={modes.map((m) => ({
            key: m.key,
            label: m.label,
            disabled: !!m.disabledReason,
            hint: m.disabledReason ?? undefined,
          }))}
        />
        <Text style={styles.muted}>{current.description}</Text>
        {borrowOff ? <Text style={styles.addModeNote}>Borrow: {borrowOff.disabledReason}</Text> : null}

        {mode === "group" ? (
          <>
            <Button
              label={showAdd ? "Close player list" : event.night ? "Choose players" : "Add players"}
              variant="secondary"
              onPress={() => setShowAdd((s) => !s)}
            />
            {showAdd ? <AddPlayerPanel event={event} busy={busy} onAct={act} /> : null}
          </>
        ) : null}

        {mode === "borrow" ? <BorrowPicker event={event} busy={busy} /> : null}

        {mode === "walkon" ? (
          <>
            <View style={styles.walkOnRow}>
              <TextInput
                {...walkOnNameFocus}
                style={[styles.input, styles.grow]}
                value={walkOn}
                onChangeText={setWalkOn}
                placeholder="Name"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Walk-on name"
              />
              {event.is_skating !== false ? (
                <Tap
                  onPress={() => setWalkOnGoalie((g) => !g)}
                  style={[styles.goaliePick, walkOnGoalie && styles.goaliePickOn]}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: walkOnGoalie }}
                  accessibilityLabel="Goalie"
                >
                  <Text style={[styles.goaliePickText, walkOnGoalie && styles.goaliePickTextOn]}>G</Text>
                </Tap>
              ) : null}
            </View>
            {/* No goalie or rating at a non-skating event. */}
            {event.is_skating !== false ? (
            <View style={styles.walkOnRow}>
              <TextInput
                {...walkOnRatingFocus}
                style={[styles.input, styles.walkOnRatingInput]}
                value={walkOnRating}
                onChangeText={setWalkOnRating}
                keyboardType="decimal-pad"
                placeholder={walkOnGoalie ? "Goalie score" : "PPV"}
                placeholderTextColor={colors.textMuted}
              />
              <Text style={[styles.muted, styles.grow]}>
                {walkOnGoalie ? "0–3, defaults to 2.0" : "0–5, defaults to 3.0"} · feeds Team Generator
              </Text>
            </View>
            ) : null}
            <Button
              label="Add walk-on"
              variant="secondary"
              onPress={addWalkOn}
              disabled={busy || !walkOn.trim()}
            />
          </>
        ) : null}

        {mode === "reserve" ? (
          <ReserveSpotsForm
            busy={busy}
            skating={event.is_skating !== false}
            onReserve={(count, isGoalie, note) =>
              act(
                { action: "reserve_spots", count, is_goalie: isGoalie, note },
                `Reserved ${count} ${isGoalie ? "goalie " : event.is_skating === false ? "" : "skater "}spot${count === 1 ? "" : "s"}`,
              )
            }
          />
        ) : null}
      </Card>
    </>
  );
}

/** Director-reserved spots (server 0.38.0 #5): how many, goalie or skater,
 *  and a note only directors see. */
function ReserveSpotsForm({
  busy,
  skating = true,
  onReserve,
}: {
  busy: boolean;
  /** False at a non-skating event: plain spots, no goalie choice. */
  skating?: boolean;
  onReserve: (count: number, isGoalie: boolean, note: string) => void;
}) {
  const [count, setCount] = useState(1);
  const [goalie, setGoalie] = useState(false);
  const [note, setNote] = useState("");
  const noteFocus = useFocusScroll();
  return (
    <>
      <View style={styles.walkOnRow}>
        <Tap
          onPress={() => setCount((c) => Math.max(1, c - 1))}
          style={styles.stepBtn}
          accessibilityLabel="One fewer"
          disabled={count <= 1}
        >
          <Ionicons name="remove" size={18} color={colors.text} />
        </Tap>
        <Text style={styles.stepValue} accessibilityLabel={`${count} spots`}>
          {count}
        </Text>
        <Tap
          onPress={() => setCount((c) => Math.min(10, c + 1))}
          style={styles.stepBtn}
          accessibilityLabel="One more"
          disabled={count >= 10}
        >
          <Ionicons name="add" size={18} color={colors.text} />
        </Tap>
        <Text style={[styles.muted, styles.grow]}>spot{count === 1 ? "" : "s"}</Text>
        {skating ? (
          <Tap
            onPress={() => setGoalie((g) => !g)}
            style={[styles.goaliePick, goalie && styles.goaliePickOn]}
            accessibilityRole="switch"
            accessibilityState={{ checked: goalie }}
            accessibilityLabel="Goalie spots"
          >
            <Text style={[styles.goaliePickText, goalie && styles.goaliePickTextOn]}>G</Text>
          </Tap>
        ) : null}
      </View>
      <TextInput
        {...noteFocus}
        style={styles.input}
        value={note}
        onChangeText={setNote}
        maxLength={200}
        placeholder="Note (only directors see it)"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Reservation note"
      />
      <Button
        label={`Reserve ${count} ${goalie ? "goalie " : skating ? "skater " : ""}spot${count === 1 ? "" : "s"}`}
        variant="secondary"
        onPress={() => {
          onReserve(count, goalie, note.trim());
          setCount(1);
          setGoalie(false);
          setNote("");
        }}
        disabled={busy}
      />
    </>
  );
}

/** A reserved spot on the director roster: Fill it with a player from this
 *  skate group, or Release it. */
function ReservedSpotRow({
  dp,
  eventId,
  busy,
  onFill,
  onRelease,
}: {
  dp: DayPlayer;
  eventId: number;
  busy: boolean;
  onFill: (player: { id: number; name: string }) => void;
  onRelease: () => void;
}) {
  const [picking, setPicking] = useState(false);
  const candidates = useCandidates(eventId, picking);
  const choices = (candidates.data?.addable ?? []).filter((c) =>
    dp.is_goalie ? c.is_goalie || c.is_goalie_skater : !c.is_goalie || c.is_goalie_skater,
  );
  return (
    <View style={styles.reservedRow}>
      <View style={styles.reservedHead}>
        <View style={styles.grow}>
          <Text style={styles.reservedName}>{dp.name}</Text>
          <Text style={styles.muted}>
            {dp.is_goalie ? "Goalie spot" : "Skater spot"}
            {dp.reservation_note ? ` · ${dp.reservation_note}` : ""}
          </Text>
        </View>
        <Tap onPress={() => setPicking((p) => !p)} style={styles.reservedBtn} disabled={busy}>
          <Text style={styles.reservedBtnText}>{picking ? "Cancel" : "Fill"}</Text>
        </Tap>
        <Tap onPress={onRelease} style={styles.reservedBtn} disabled={busy}>
          <Text style={styles.reservedBtnText}>Release</Text>
        </Tap>
      </View>
      {picking ? (
        candidates.isLoading ? (
          <Loading label="Loading players…" />
        ) : choices.length === 0 ? (
          <Text style={styles.muted}>Nobody left in this skate group to put here.</Text>
        ) : (
          <View style={styles.reservedList}>
            {choices.map((c) => (
              <Tap
                key={c.id}
                feedback="row"
                style={styles.reservedChoice}
                onPress={() => {
                  setPicking(false);
                  onFill(c);
                }}
              >
                <Text style={styles.reservedChoiceText}>{c.name}</Text>
              </Tap>
            ))}
          </View>
        )
      ) : null}
    </View>
  );
}

function WalkOnEditor({
  dp,
  skating = true,
  busy,
  onSave,
  onCancel,
}: {
  dp: DayPlayer;
  /** False at a party: no goalie flag or rating, just the name. */
  skating?: boolean;
  busy?: boolean;
  onSave: (patch: { name: string; is_goalie: boolean; rating_ppv?: string }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(dp.name);
  const [goalie, setGoalie] = useState(dp.is_goalie);
  const [rating, setRating] = useState(dp.rating_ppv ?? "");
  const max = goalie ? 3 : 5;
  const bad = rating.trim() !== "" && (Number.isNaN(Number(rating)) || Number(rating) < 0 || Number(rating) > max);
  return (
    <View style={styles.walkOnEditor}>
      <View style={styles.walkOnRow}>
        <TextInput
          style={[styles.input, styles.grow]}
          value={name}
          onChangeText={setName}
          placeholder="Name"
          placeholderTextColor={colors.textMuted}
        />
        {skating ? (
          <Tap
            onPress={() => setGoalie((g) => !g)}
            style={[styles.goaliePick, goalie && styles.goaliePickOn]}
          >
            <Text style={[styles.goaliePickText, goalie && styles.goaliePickTextOn]}>G</Text>
          </Tap>
        ) : null}
      </View>
      {skating ? (
        <View style={styles.walkOnRow}>
          <TextInput
            style={[styles.input, styles.walkOnRatingInput]}
            value={rating}
            onChangeText={setRating}
            keyboardType="decimal-pad"
            placeholder={goalie ? "Goalie score" : "PPV"}
            placeholderTextColor={colors.textMuted}
          />
          <Text style={[styles.muted, styles.grow]}>{goalie ? "0–3" : "0–5"}</Text>
        </View>
      ) : null}
      {bad ? <Text style={styles.walkOnErr}>{goalie ? "Goalie score must be 0–3." : "PPV must be 0–5."}</Text> : null}
      <View style={styles.walkOnRow}>
        <Button
          label="Save"
          onPress={() =>
            onSave({
              name: name.trim() || dp.name,
              is_goalie: goalie,
              ...(skating && rating.trim() ? { rating_ppv: rating.trim() } : {}),
            })
          }
          disabled={busy || bad || !name.trim()}
          style={styles.grow}
        />
        <Button label="Cancel" variant="secondary" onPress={onCancel} disabled={busy} style={styles.grow} />
      </View>
    </View>
  );
}

// Director's per-event "who pays" override (server 0.34+): Default follows
// the usual rule, Comp = free tonight, Charge = pays tonight. A payment
// already marked is kept either way — the $ just hides while they don't pay.
function choosePayOverride(name: string, current: PayOverride, onPick: (v: PayOverride) => void) {
  const mark = (v: PayOverride) => (v === current ? " ✓" : "");
  Alert.alert(`Pays: ${name}`, "Tonight only. Default follows the usual rule (goalies, ND, Beer Guy… don't pay).", [
    { text: `Default${mark("")}`, onPress: () => current !== "" && onPick("") },
    { text: `Comp — doesn't pay${mark("comp")}`, onPress: () => current !== "comp" && onPick("comp") },
    { text: `Charge — pays${mark("charge")}`, onPress: () => current !== "charge" && onPick("charge") },
    { text: "Cancel", style: "cancel" },
  ]);
}

function RosterAdminRow({
  name,
  isGoalie,
  isDirector,
  isHost,
  isAssistantDirector,
  isActingDirector,
  isNew,
  payOverride,
  onPayOverride,
  borrowed,
  borrowedFrom,
  promotionPending,
  makePermanentLabel,
  onMakePermanent,
  team,
  pays = true,
  walkOn,
  walkOnLabel = "walk-on",
  ratingPpv,
  present,
  paid,
  disabled,
  tickDisabled = disabled,
  beerOn,
  whiskeyOn,
  showBeer,
  showWhiskey,
  guests = [],
  onBeer,
  onWhiskey,
  onGuestPresent,
  onGuestPaid,
  onGuestRemove,
  onEdit,
  onPresent,
  onPaid,
  onRemove,
  switchLabel,
  onSwitchSide,
}: {
  name: string;
  isGoalie: boolean;
  isDirector?: boolean;
  /** Creator of a non-skating event — "Host" (server 0.40.0+). */
  isHost?: boolean;
  isAssistantDirector?: boolean;
  /** The AD standing in for an absent ND (server 0.34+). */
  isActingDirector?: boolean;
  /** Approved in the last 14 days (server 0.40.4+). */
  isNew?: boolean;
  /** undefined = an older server without the override (control hidden). */
  payOverride?: PayOverride;
  onPayOverride?: () => void;
  /** Borrowed from another skate group — its own badge after the role tag. */
  borrowed?: boolean;
  borrowedFrom?: string;
  /** Promoted off the waitlist, hasn't answered (server 0.36.0+). Marking
   *  them Present confirms them. */
  promotionPending?: boolean;
  makePermanentLabel?: string;
  onMakePermanent?: () => void;
  team?: "Gold" | "Black" | null;
  pays?: boolean;
  walkOn?: boolean;
  /** "walk-on", or "guest" for an email guest who said Yes (server 0.42.0). */
  walkOnLabel?: string;
  ratingPpv?: string | null;
  present: boolean;
  paid: boolean;
  disabled?: boolean;
  /** Present / paid ticks update instantly (optimistic), so they stay
   *  tappable while another roster change is saving — only a bulk
   *  "Select all" run locks them. */
  tickDisabled?: boolean;
  beerOn?: boolean;
  whiskeyOn?: boolean;
  showBeer?: boolean;
  showWhiskey?: boolean;
  guests?: RosterGuest[];
  onBeer?: () => void;
  onWhiskey?: () => void;
  onGuestPresent?: (i: number, v: boolean) => void;
  onGuestPaid?: (i: number, v: boolean) => void;
  onGuestRemove?: (i: number) => void;
  onEdit?: () => void;
  onPresent: (v: boolean) => void;
  onPaid: (v: boolean) => void;
  onRemove: () => void;
  /** Goalie & Skater: "Move to goalie" / "Move to skater" (server 0.44.3+). */
  switchLabel?: string;
  onSwitchSide?: () => void;
}) {
  // A director playing goalie keeps "ND" and gets "G" too (1.8.1).
  const goldTag = roleTag({
    is_goalie: isGoalie,
    is_host: isHost,
    is_director: isDirector,
    is_acting_director: isActingDirector,
    is_assistant_director: isAssistantDirector,
  });
  const hasGuys = (showBeer && onBeer) || (showWhiskey && onWhiskey);
  const hasTags =
    (!goldTag && walkOn) || isNew || borrowed || promotionPending || !!payOverride || (walkOn && ratingPpv != null);
  return (
    <View style={styles.adminRow}>
      <View style={styles.adminLine}>
        {/* Name column (1.8.1, owner 2026-10-26): the name keeps its own
            line and any tags wrap underneath, so a borrowed / pending /
            walk-on player's name can't be squeezed out and the buttons stay
            on screen. */}
        <View style={styles.adminNameCol}>
          <View style={styles.adminNameLine}>
            <Text style={styles.playerName} numberOfLines={1}>
              {name}
            </Text>
            {goldTag ? <Text style={styles.goldTag}>{goldTag}</Text> : null}
            {team ? (
              <JerseyIcon team={team} size={15} />
            ) : null}
          </View>
          {hasTags ? (
            <View style={styles.adminTagLine}>
              {!goldTag && walkOn ? <Text style={styles.roleTag}>{walkOnLabel}</Text> : null}
              {isNew ? <Badge text="NEW" tone="good" /> : null}
              {borrowed ? (
                <Text
                  style={styles.roleTag}
                  accessibilityLabel={borrowedFrom ? `Borrowed from ${borrowedFrom}` : "Borrowed"}
                >
                  borrowed
                </Text>
              ) : null}
              {promotionPending ? (
                <Text
                  style={styles.pendingTag}
                  accessibilityLabel="Pending: promoted from the waitlist, hasn't confirmed"
                >
                  Pending
                </Text>
              ) : null}
              {payOverride ? <Text style={styles.payTag}>{payOverride}</Text> : null}
              {walkOn && ratingPpv != null ? (
                <Text style={styles.dpRating}>
                  {isGoalie ? "G" : "PPV"} {ratingPpv}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
        <View style={styles.tinyBtns}>
          <TinyBtn icon="checkmark" on={present} disabled={tickDisabled} onPress={() => onPresent(!present)} />
          {pays ? (
            <TinyBtn text="$" on={paid} disabled={tickDisabled} onPress={() => onPaid(!paid)} />
          ) : null}
          {payOverride !== undefined && onPayOverride ? (
            <TinyBtn
              icon={payOverride ? "pricetag" : "pricetag-outline"}
              gold={!!payOverride}
              disabled={disabled}
              onPress={onPayOverride}
            />
          ) : null}
          {hasGuys ? <View style={styles.grpGap} /> : null}
          {showBeer && onBeer ? (
            <TinyBtn icon="beer" on={!!beerOn} disabled={disabled} onPress={onBeer} />
          ) : null}
          {showWhiskey && onWhiskey ? (
            <TinyBtn icon="wine" on={!!whiskeyOn} disabled={disabled} onPress={onWhiskey} />
          ) : null}
          <View style={styles.grpGap} />
          {onEdit ? (
            <TinyBtn icon="pencil" disabled={disabled} onPress={onEdit} />
          ) : null}
          <TinyBtn icon="close" danger disabled={disabled} onPress={onRemove} />
        </View>
      </View>

      {borrowed && onMakePermanent && makePermanentLabel ? (
        <Tap
          feedback="icon"
          onPress={onMakePermanent}
          disabled={disabled}
          hitSlop={6}
          style={styles.makePermanent}
          accessibilityRole="button"
          accessibilityLabel={`${makePermanentLabel}: ${name}`}
        >
          <Text style={styles.linkText}>{makePermanentLabel}</Text>
        </Tap>
      ) : null}

      {onSwitchSide && switchLabel ? (
        <Tap
          feedback="icon"
          onPress={onSwitchSide}
          disabled={disabled}
          hitSlop={6}
          style={styles.makePermanent}
          accessibilityRole="button"
          accessibilityLabel={`${switchLabel}: ${name}`}
        >
          <Text style={styles.linkText}>{switchLabel}</Text>
        </Tap>
      ) : null}

      {guests.map((g, i) => (
        <View key={i} style={styles.guestAdminRow}>
          <Text style={styles.guestAdminName} numberOfLines={1}>
            + {g.name}
            {g.skill ? ` (${g.skill})` : ""}
          </Text>
          <View style={styles.tinyBtns}>
            <TinyBtn icon="checkmark" on={g.present} disabled={tickDisabled} onPress={() => onGuestPresent?.(i, !g.present)} />
            <TinyBtn text="$" on={g.paid} disabled={tickDisabled} onPress={() => onGuestPaid?.(i, !g.paid)} />
            <View style={styles.grpGap} />
            <TinyBtn icon="close" danger disabled={disabled} onPress={() => onGuestRemove?.(i)} />
          </View>
        </View>
      ))}
    </View>
  );
}

// A Late Drop row in Manage → Roster: when they dropped and how close to
// the start (server-formatted), and what they owe — a red "Fine $25" (the
// skate's price) with $ to mark it paid, or "no fee" (goalie, ND, comped) in
// the line under the name. With Settings → Fine late drops off there's no
// fine label, $ or wording at all — just when they dropped.
function LateDropRow({
  entry,
  skateFee,
  tickDisabled,
  onPaid,
  isPast,
  postDisabled,
  onPost,
}: {
  entry: RosterEntry;
  skateFee?: number;
  tickDisabled?: boolean;
  onPaid: (paid: boolean) => void;
  isPast: boolean;
  postDisabled?: boolean;
  onPost: (posted: boolean) => void;
}) {
  const badge = fineBadge(entry, skateFee);
  // Late Scratches: private until a director posts it (server 0.36.0 b97+).
  const board = lateScratchControl(entry, isPast);
  return (
    <View style={styles.adminRow}>
      <View style={styles.adminLine}>
        <Text style={styles.playerName} numberOfLines={1}>
          {entry.name}
        </Text>
        <NameBadge userId={entry.player_id} small />
        {entry.is_goalie ? <Text style={styles.goldTag}>G</Text> : null}
        {badge ? (
          <View style={styles.tinyBtns}>
            <Text style={styles.fineBadge}>{badge}</Text>
            <TinyBtn text="$" on={entry.paid} disabled={tickDisabled} onPress={() => onPaid(!entry.paid)} />
          </View>
        ) : null}
      </View>
      <Text style={styles.lateDropLine}>{lateDropLine(entry)}</Text>
      {board ? (
        <View style={styles.boardLine}>
          <Text style={[styles.boardTag, board.posted && styles.boardTagOn]}>{board.tag}</Text>
          <Tap feedback="icon" hitSlop={6} disabled={postDisabled} onPress={() => onPost(!board.posted)}>
            <Text style={styles.linkText}>{board.button}</Text>
          </Tap>
        </View>
      ) : null}
    </View>
  );
}

function TinyBtn({
  text,
  icon,
  on,
  danger,
  gold,
  disabled,
  onPress,
}: {
  text?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  on?: boolean;
  danger?: boolean;
  gold?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const color = danger
    ? colors.red
    : gold
      ? colors.gold
      : on
        ? colors.goldText
        : colors.textMuted;
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      haptic
      hitSlop={4}
      style={[
        styles.tiny,
        on && styles.tinyOn,
        danger && styles.tinyDanger,
        disabled && { opacity: 0.4 },
      ]}
    >
      {icon ? (
        <Ionicons name={icon} size={15} color={color} />
      ) : (
        <Text style={[styles.tinyText, { color }]}>{text}</Text>
      )}
    </Tap>
  );
}

function AddPlayerPanel({
  event,
  busy,
  onAct,
}: {
  event: EventDetail;
  busy: boolean;
  onAct: (body: RosterAction, done?: string) => void;
}) {
  const candidates = useCandidates(event.id);
  const [selected, setSelected] = useState<number[]>([]);
  const { pick, modal } = useRolePicker();

  if (candidates.isLoading) return <Loading label="Loading players…" />;
  if (candidates.isError || !candidates.data) {
    return <Text style={styles.error}>Couldn&apos;t load the player list.</Text>;
  }

  const { addable } = candidates.data;
  if (addable.length === 0) {
    return (
      <Text style={styles.muted}>
        Everyone on this skate group is already on the roster or waitlist.
      </Text>
    );
  }

  async function submit(to: "roster" | "waitlist") {
    if (selected.length === 0) return;

    // Adding to the roster: ask Goalie/Skater for every Goalie&Skater player,
    // one at a time. Cancelling any prompt aborts the whole add.
    let roles: Record<string, "goalie" | "skater"> | undefined;
    if (to === "roster") {
      const picked: Record<string, "goalie" | "skater"> = {};
      for (const id of selected) {
        const c = addable.find((x) => x.id === id);
        if (!c?.is_goalie_skater) continue;
        const choice = await pick(c.name);
        if (choice == null) return; // cancelled → add nothing
        picked[String(id)] = choice;
      }
      if (Object.keys(picked).length > 0) roles = picked;
    }

    const n = selected.length;
    onAct(
      { action: "add", player_ids: selected, to, ...(roles ? { roles } : {}) },
      `Added ${n} player${n === 1 ? "" : "s"} to the ${to}`,
    );
    setSelected([]);
  }

  return (
    <View style={styles.addPanel}>
      {addable.map((c) => (
        <CheckRow
          key={c.id}
          label={c.name + (c.is_goalie_skater ? " (G/S)" : c.is_goalie ? " (G)" : "")}
          checked={selected.includes(c.id)}
          onToggle={() =>
            setSelected((s) => (s.includes(c.id) ? s.filter((x) => x !== c.id) : [...s, c.id]))
          }
        />
      ))}
      <View style={styles.twoCol}>
        <Button
          label={`Add to roster${selected.length ? ` (${selected.length})` : ""}`}
          onPress={() => submit("roster")}
          disabled={busy || selected.length === 0}
          style={styles.grow}
        />
        <Button
          label="To waitlist"
          variant="secondary"
          onPress={() => submit("waitlist")}
          disabled={busy || selected.length === 0}
          style={styles.grow}
        />
      </View>
      {modal}
    </View>
  );
}

// ====================================================================
// ADVANCED
// ====================================================================

function AdvancedPanel({ event, manage }: { event: EventDetail; manage: EventManage }) {
  return (
    <>
      <DirectorNotesCard event={event} manage={manage} />
      <PresetsCard event={event} />
      <DeleteCard event={event} />
    </>
  );
}

function DirectorNotesCard({ event, manage }: { event: EventDetail; manage: EventManage }) {
  const patch = usePatchEvent(event.id);
  const [notes, setNotes] = useState(manage.director_notes ?? "");
  const dirty = notes.trim() !== (manage.director_notes ?? "").trim();

  return (
    <Card>
      <Text style={styles.heading}>Director notes</Text>
      <Text style={styles.hint}>Private to directors — never shown to players.</Text>
      <TextInput
        style={styles.textarea}
        value={notes}
        onChangeText={setNotes}
        placeholder="Anything to remember for this skate…"
        placeholderTextColor={colors.textMuted}
        multiline
      />
      <Button
        label={dirty ? "Save notes" : "Notes saved"}
        variant="secondary"
        onPress={() =>
          patch.mutate(
            { director_notes: notes.trim() },
            { onError: (e) => Alert.alert("Couldn't save", errText(e)) },
          )
        }
        disabled={!dirty}
        loading={patch.isPending}
      />
    </Card>
  );
}

function PresetsCard({ event }: { event: EventDetail }) {
  const nightId = event.night?.id ?? null;
  const presets = usePresets(nightId);
  const mut = usePresetMutations(event.id, nightId);
  const [name, setName] = useState("");
  const [makeDefault, setMakeDefault] = useState(false);

  if (nightId == null) {
    return (
      <Card>
        <Text style={styles.heading}>Event setup presets</Text>
        <Text style={styles.muted}>Custom events don&apos;t support presets.</Text>
      </Card>
    );
  }

  function save() {
    const n = name.trim();
    if (!n) return;
    mut.save.mutate(
      { name: n, is_default: makeDefault },
      {
        onSuccess: () => {
          setName("");
          setMakeDefault(false);
        },
        onError: (e) => Alert.alert("Couldn't save preset", errText(e)),
      },
    );
  }

  function confirmDelete(p: EventPreset) {
    Alert.alert("Delete preset?", `"${p.name}" will be removed.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => mut.remove.mutate(p.id) },
    ]);
  }

  return (
    <Card>
      <Text style={styles.heading}>Event setup presets</Text>
      <Text style={styles.hint}>
        A reusable snapshot of time, capacity, beer/whiskey, and this event&apos;s Yes roster. The
        default preset auto-applies to new events for this night.
      </Text>

      {presets.isLoading ? (
        <Loading label="Loading presets…" />
      ) : (presets.data ?? []).length === 0 ? (
        <Text style={styles.muted}>No presets yet.</Text>
      ) : (
        (presets.data ?? []).map((p) => (
          <View key={p.id} style={styles.adminRow}>
            <View style={styles.adminRowTop}>
              <Text style={styles.playerName}>{p.name}</Text>
              {p.is_default ? <Badge text="DEFAULT" tone="gold" /> : null}
            </View>
            <View style={styles.adminRowActions}>
              {!p.is_default ? (
                <Tap
                  feedback="icon"
                  onPress={() => mut.update.mutate({ presetId: p.id, body: { is_default: true } })}
                  hitSlop={6}
                >
                  <Text style={styles.linkText}>Make default</Text>
                </Tap>
              ) : null}
              <Tap
                feedback="icon"
                onPress={() =>
                  mut.update.mutate({ presetId: p.id, body: { from_event_id: Number(event.id) } })
                }
                hitSlop={6}
              >
                <Text style={styles.linkText}>Update from this event</Text>
              </Tap>
              <Tap feedback="icon" onPress={() => confirmDelete(p)} hitSlop={6}>
                <Text style={styles.removeXText}>Delete</Text>
              </Tap>
            </View>
          </View>
        ))
      )}

      <View style={styles.divider} />
      <Text style={styles.subhead}>Save this event as a preset</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="Preset name"
        placeholderTextColor={colors.textMuted}
      />
      <ToggleRow label="Make it the default" value={makeDefault} onChange={setMakeDefault} />
      <Button
        label="Save preset"
        variant="secondary"
        onPress={save}
        disabled={!name.trim() || mut.save.isPending}
      />
    </Card>
  );
}

function DeleteCard({ event }: { event: EventDetail }) {
  const del = useDeleteEvent(event.id);
  const router = useRouter();

  function confirm() {
    Alert.alert(
      "Delete this event?",
      "This permanently removes the event and every RSVP. It can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            del.mutate(undefined, {
              onSuccess: () => router.replace("/(tabs)/events"),
              onError: (e) => Alert.alert("Delete failed", errText(e)),
            }),
        },
      ],
    );
  }

  return (
    <Card>
      <Text style={styles.heading}>Delete event</Text>
      <Button label="Delete event" variant="danger" onPress={confirm} loading={del.isPending} />
    </Card>
  );
}

// ====================================================================
// shared
// ====================================================================

function Field({
  label,
  children,
  style,
}: {
  label: string;
  children: ReactNode;
  style?: object;
}) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.gold, false: colors.border }}
        thumbColor="#fff"
      />
    </View>
  );
}

// On/off pill used in the Settings grid — matches the web's .settings-toggle.
function ToggleButton({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Tap
      onPress={() => onChange(!value)}
      style={[styles.toggleBtn, value && styles.toggleBtnOn]}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
    >
      <Text
        style={[styles.toggleBtnText, value && styles.toggleBtnTextOn]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {label}
      </Text>
    </Tap>
  );
}

/** Invite picker (server 0.38.0 #3): each skate group with "All of …" and
 *  its people, plus a search. Someone in two groups is one pick. */
function InvitePicker({
  groups,
  picked,
  onChange,
  ownKey = null,
}: {
  groups: InviteGroup[];
  picked: number[];
  onChange: (next: number[]) => void;
  /** This skate's own group: hidden unless searching (owner 2026-10-20). */
  ownKey?: string | null;
}) {
  const [term, setTerm] = useState("");
  // Every group starts collapsed (owner 2026-10-30).
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const pickedSet = new Set(picked);
  const searching = term.trim().length > 0;
  const toggleOne = (id: number) =>
    onChange(pickedSet.has(id) ? picked.filter((x) => x !== id) : [...picked, id]);

  return (
    <View style={styles.pickerWrap}>
      <TextInput
        style={styles.input}
        value={term}
        onChangeText={setTerm}
        placeholder="Search players"
        placeholderTextColor={colors.textMuted}
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel="Search players"
      />
      <Text style={styles.muted}>
        {picked.length === 1 ? "1 person selected" : `${picked.length} people selected`}
      </Text>
      {groups.map((g) => {
        const shown = g.members.filter((m) => matches(m, term));
        const state = groupState(g.members, pickedSet);
        const expanded = (searching || open.has(g.key)) && g.members.length > 0;
        const count = g.members.filter((m) => pickedSet.has(m.id)).length;
        // Owner 2026-10-20: the skate's own group stays out of the way, and
        // people already on the invite list aren't listed.
        if (g.key === ownKey && !searching) return null;
        if (searching && shown.length === 0) return null;
        return (
          <View key={g.key} style={styles.pickerGroup}>
            <View style={styles.pickerHead}>
              <Tap
                feedback="row"
                style={styles.pickerAll}
                disabled={g.members.length === 0}
                onPress={() => onChange(toggleGroup(picked, g.members))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: state === "all" ? true : state === "some" ? "mixed" : false }}
                accessibilityLabel={`All of ${g.name}`}
              >
                <View style={[styles.checkbox, state !== "none" && styles.checkboxOn]}>
                  {state === "all" ? (
                    <Text style={styles.checkboxMark}>✓</Text>
                  ) : state === "some" ? (
                    <Text style={styles.checkboxMark}>–</Text>
                  ) : null}
                </View>
                <Text style={styles.pickerName} numberOfLines={1}>
                  All of {g.name}
                </Text>
              </Tap>
              <Tap
                onPress={() =>
                  setOpen((o) => {
                    const n = new Set(o);
                    if (n.has(g.key)) n.delete(g.key);
                    else n.add(g.key);
                    return n;
                  })
                }
                style={styles.pickerToggle}
                accessibilityLabel={expanded ? `Hide ${g.name}` : `Show ${g.name}`}
              >
                <Text style={styles.muted}>
                  {g.members.length === 0 ? "everyone's invited" : `${count} of ${g.members.length}`}
                </Text>
                <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={16} color={colors.textMuted} />
              </Tap>
            </View>
            {expanded
              ? shown.map((c) => (
                  <CheckRow
                    key={`${g.key}-${c.id}`}
                    label={c.name + (c.is_goalie_skater ? " (G/S)" : c.is_goalie ? " (G)" : "")}
                    checked={pickedSet.has(c.id)}
                    onToggle={() => toggleOne(c.id)}
                  />
                ))
              : null}

          </View>
        );
      })}
    </View>
  );
}

function CheckRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <Tap feedback="row" onPress={onToggle} style={styles.checkRow}>
      <View style={[styles.checkbox, checked && styles.checkboxOn]}>
        {checked ? <Text style={styles.checkboxMark}>✓</Text> : null}
      </View>
      <Text style={styles.checkLabel} numberOfLines={1}>
        {label}
      </Text>
    </Tap>
  );
}

function errText(e: unknown): string {
  return e instanceof ApiError ? e.detail : "Something went wrong.";
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg },

  tabBarWrap: {
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  tabBar: { flexDirection: "row", gap: 4 },
  tab: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 2,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  tabActive: { backgroundColor: colors.gold },
  tabText: { color: colors.textMuted, fontWeight: "700", fontSize: font.xs },
  tabTextActive: { color: colors.goldText },

  dirTag: {
    alignSelf: "flex-start",
    color: colors.red,
    backgroundColor: colors.redDim,
    borderColor: colors.red,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingVertical: 2,
    paddingHorizontal: 8,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  title: { color: colors.text, fontSize: font.lg, fontWeight: "800" },
  meta: { color: colors.textMuted, fontSize: font.sm },
  badgeRow: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  bulkRow: {
    flexDirection: "row",
    gap: spacing.md,
    flexWrap: "wrap",
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  heading: { color: colors.gold, fontSize: font.md, fontWeight: "800" },
  subhead: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: spacing.xs,
  },
  hint: { color: colors.textMuted, fontSize: font.sm, lineHeight: 18 },
  status: { color: colors.textMuted, fontSize: 13 },
  error: { color: colors.red, fontWeight: "600" },
  muted: { color: colors.textMuted },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
  addModeNote: { color: colors.textMuted, fontSize: font.xs },
  grow: { flex: 1 },

  tiles: { flexDirection: "row", gap: spacing.sm },
  lockerScale: { marginTop: spacing.md, justifyContent: "center" },
  lockerBar: { height: 12, borderRadius: 6, overflow: "hidden" },
  lockerMark: {
    position: "absolute",
    top: -5,
    width: 6,
    height: 22,
    marginLeft: -3,
    borderRadius: 3,
    backgroundColor: colors.text,
    borderWidth: 1.5,
    borderColor: colors.bg,
  },
  lockerEnds: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.xs },
  lockerEnd: { color: colors.textMuted, fontSize: font.xs },
  lockerVerdict: { color: colors.text, fontSize: font.sm, marginTop: spacing.sm },
  lockerVerdictTitle: { fontWeight: "800" },
  tile: {
    flex: 1,
    backgroundColor: colors.cardRaised,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  tileValue: { fontSize: font.lg, fontWeight: "800", color: colors.text },
  tileSub: { fontSize: font.sm, fontWeight: "600", color: colors.textMuted },
  tileLabel: {
    textAlign: "center",
    marginTop: spacing.xs,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.textMuted,
  },
  countGrid: { flexDirection: "row", flexWrap: "wrap" },
  countCell: { width: "33%", paddingVertical: spacing.sm },
  countValue: { color: colors.text, fontSize: font.md, fontWeight: "800" },
  countLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },

  field: { gap: spacing.xs },
  label: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  input: {
    backgroundColor: colors.bg,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    color: colors.text,
    fontSize: 16,
  },
  multiline: { minHeight: 64, textAlignVertical: "top" },
  venueBox: {
    gap: spacing.sm,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  textarea: {
    backgroundColor: colors.bg,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    color: colors.text,
    minHeight: 80,
    textAlignVertical: "top",
    fontSize: 15,
  },
  twoCol: { flexDirection: "row", gap: spacing.md },
  col: { flex: 1 },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  toggleLabel: { color: colors.text, fontSize: 15, flexShrink: 1 },

  toggleGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  lockRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  toggleBtn: {
    flexGrow: 1,
    flexBasis: "22%",
    minWidth: 68,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleBtnOn: { borderColor: colors.gold, backgroundColor: colors.gold },
  toggleBtnText: { color: colors.textMuted, fontSize: font.sm, fontWeight: "700" },
  toggleBtnTextOn: { color: colors.goldText },

  headerPreview: {
    width: "100%",
    height: 120,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },

  rosterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
    gap: spacing.sm,
  },
  playerName: { color: colors.text, fontSize: font.sm, flexShrink: 1 },
  promoteBtn: { flexGrow: 0, paddingHorizontal: spacing.md, minHeight: 36 },
  wlNum: { color: colors.textMuted, fontSize: font.xs, fontWeight: "800", width: 16 },
  arrowBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowDisabled: { opacity: 0.3 },
  arrowText: { color: colors.text, fontSize: 12 },
  guestAdminRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingTop: 4,
  },
  guestAdminName: { color: colors.textMuted, fontSize: font.xs, flex: 1 },

  adminRow: {
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  adminRowTop: { flexDirection: "row", alignItems: "center", gap: spacing.xs, flexWrap: "wrap" },
  adminRowActions: { flexDirection: "row", alignItems: "center", gap: spacing.md, flexWrap: "wrap" },
  inviteeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  inviteeMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    flexWrap: "wrap",
  },
  inviteeActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.xs,
    flexShrink: 0,
  },
  removeXText: { color: colors.red, fontSize: font.xs, fontWeight: "700" },
  // Communications tab (1.8.0, matching the website's 0.39.0 tab).
  stepRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  step: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { color: colors.gold, fontSize: font.xs, fontWeight: "800" },
  stepCount: { color: colors.textMuted, fontSize: font.sm, fontWeight: "600" },
  betaTag: { color: colors.blue, fontSize: font.xs, fontWeight: "700" },
  sendCard: { borderColor: colors.gold },
  pending: { color: colors.amber },
  foldRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  commsLink: { color: colors.gold, fontSize: font.sm, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: "#333",
    borderRadius: radius.pill,
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  chipOn: { borderColor: colors.gold, backgroundColor: colors.goldDim },
  chipWarn: { borderColor: "#5a3d10" },
  chipText: { color: "#cccccc", fontSize: font.sm },
  chipTextOn: { color: colors.gold, fontWeight: "700" },
  chipTextWarn: { color: colors.amber },
  inviteeRowUnsent: { backgroundColor: "#0f0c04" },
  moreBtn: { paddingHorizontal: 6, paddingVertical: 2 },
  adminLine: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  // Name on its own line, tags under it; takes the room the buttons leave.
  adminNameCol: { flex: 1, minWidth: 0, gap: 2 },
  adminNameLine: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  adminTagLine: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  roleTag: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  goldTag: {
    color: colors.gold,
    fontSize: 15,
    fontWeight: "900",
  },
  // "comp" / "charge" — the director's pay override for this skate.
  pendingTag: {
    color: colors.gold,
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: radius.sm,
    paddingHorizontal: 4,
    overflow: "hidden",
  },
  payTag: {
    color: colors.gold,
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  tinyBtns: { flexDirection: "row", alignItems: "center", gap: 4, marginLeft: "auto", flexShrink: 0 },
  lateDropLine: { color: colors.textMuted, fontSize: font.xs, marginTop: 2 },
  boardLine: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 4 },
  boardTag: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "700",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    overflow: "hidden",
  },
  boardTagOn: { color: colors.gold, borderColor: colors.gold },
  fineBadge: { color: colors.red, fontSize: font.xs, fontWeight: "800" },
  fineSetting: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: 44,
  },
  fineSwitch: { height: 31 },
  afterSkateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.sm,
  },
  grpGap: { width: 1, alignSelf: "stretch", marginHorizontal: 4, backgroundColor: colors.border },
  tiny: {
    minWidth: 30,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  tinyOn: { borderColor: colors.gold, backgroundColor: colors.gold },
  tinyDanger: { borderColor: colors.redDim, paddingHorizontal: 4 },
  tinyText: { color: colors.textMuted, fontSize: 12, fontWeight: "800" },
  tinyTextOn: { color: colors.goldText },
  tinyTextDanger: { color: colors.red },
  linkText: { color: colors.gold, fontSize: font.xs, fontWeight: "700" },
  makePermanent: { alignSelf: "flex-start", paddingTop: 2 },

  walkOnRow: { flexDirection: "row", gap: spacing.sm, alignItems: "center" },
  pickerWrap: { gap: spacing.sm },
  pickerGroup: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm },
  pickerHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  pickerAll: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: 8 },
  pickerName: { color: colors.text, fontSize: font.sm, fontWeight: "800", flexShrink: 1 },
  pickerToggle: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 8, paddingLeft: 8 },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepValue: { color: colors.text, fontSize: font.base, fontWeight: "800", minWidth: 22, textAlign: "center" },
  reservedRow: {
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  reservedHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  reservedName: { color: colors.gold, fontSize: font.sm, fontWeight: "800" },
  reservedBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reservedBtnText: { color: colors.text, fontSize: font.xs, fontWeight: "700" },
  reservedList: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
  reservedChoice: { paddingVertical: 10, paddingHorizontal: spacing.md },
  reservedChoiceText: { color: colors.text, fontSize: font.sm },
  goaliePick: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  goaliePickOn: { borderColor: colors.gold, backgroundColor: colors.goldDim },
  goaliePickText: { color: colors.textMuted, fontWeight: "800" },
  goaliePickTextOn: { color: colors.gold },
  walkOnRatingInput: { width: 120 },
  walkOnEditor: {
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  walkOnErr: { color: colors.red, fontSize: font.xs },
  dpRating: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.blue,
    borderWidth: 1,
    borderColor: colors.blue,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },

  addPanel: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  checkRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: 6 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxOn: { borderColor: colors.gold, backgroundColor: colors.goldDim },
  checkboxMark: { color: colors.gold, fontWeight: "800", fontSize: 13 },
  checkLabel: { color: colors.text, fontSize: font.sm, flexShrink: 1 },
});
