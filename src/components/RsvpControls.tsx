import { useState } from "react";
import { StyleSheet, Switch, Text, TextInput, View } from "react-native";

import type { EventDetail, RsvpBody, RsvpGuest } from "@/src/api/types";
import { ApiError } from "@/src/api/client";
import * as api from "@/src/api/endpoints";
import { useAuth } from "@/src/auth/AuthContext";
import { Tap } from "@/src/components/Tap";
import { Button } from "@/src/components/ui";
import { useRsvp } from "@/src/hooks/queries";
import { isUnanswered } from "@/src/inviteBadge";
import { lateChangeWarning, lateDropOwedNote } from "@/src/lateChange";
import { sideFull, switchNote, switchWarning } from "@/src/rsvpSwitch";
import { colors, radius, spacing } from "@/src/theme";
import { Alert } from "react-native";
import { useMutation } from "@tanstack/react-query";

const CHOICES: RsvpBody["status"][] = ["YES", "NO", "MAYBE"];
const SKILLS: RsvpGuest["skill"][] = ["A", "B", "C", "D"];
const MAX_GUESTS = 10;
// A party's guests and an away skate's family are just a number (server 0.40.0).
const MAX_COUNT = 20;

// Selected-choice colour for the segmented control (a decision indicator,
// not a roster-health signal).
const CHOICE_COLOR: Record<RsvpBody["status"], string> = {
  YES: colors.green,
  MAYBE: colors.amber,
  NO: colors.red,
};

export function RsvpControls({ event }: { event: EventDetail }) {
  const { me, refreshMe } = useAuth();
  const rsvp = useRsvp(event.id);

  const blockedUnverified = !!me && !me.email_verified && !me.is_director;
  const resend = useMutation({
    mutationFn: () => api.resendVerification(),
    onSuccess: () => {
      Alert.alert("Check your email", "Open the verification link, then reopen this event.");
      refreshMe();
    },
    onError: () => Alert.alert("Couldn't send", "Try again from your Profile."),
  });

  const current = event.my_rsvp;
  // An invite the player hasn't answered carries the server's seeded NO;
  // show it as a fresh RSVP, not "You're in as NO" (owner 2026-11-16).
  const answered = current && !isUnanswered(current) ? current : null;
  const [editing, setEditing] = useState(!answered);
  const locked = !!answered && !editing;
  const [choice, setChoice] = useState<RsvpBody["status"]>(
    answered && CHOICES.includes(answered.status as RsvpBody["status"])
      ? (answered.status as RsvpBody["status"])
      : "YES",
  );
  const [asGoalie, setAsGoalie] = useState(current?.is_goalie ?? me?.is_goalie ?? false);
  const [beerGuy, setBeerGuy] = useState(current?.is_beer_guy ?? false);
  const [whiskeyGuy, setWhiskeyGuy] = useState(current?.is_whiskey_guy ?? false);
  const [guests, setGuests] = useState<RsvpGuest[]>(current?.guests ?? []);
  const [guestCount, setGuestCount] = useState(current?.guest_count ?? 0);
  const [familyCount, setFamilyCount] = useState(current?.family_count ?? 0);
  const [notices, setNotices] = useState<string[]>([]);

  // Non-skating event (party, golf outing): no goalie question, guests are a count.
  const skating = event.is_skating !== false;
  const showGoalieToggle = skating && choice === "YES" && !!me?.is_goalie_skater;
  const showBeer = choice === "YES" && event.beer_guy_enabled;
  const showWhiskey = choice === "YES" && event.whiskey_guy_enabled;
  const showGuests = choice === "YES" && event.allow_guests;
  const showFamily = skating && choice === "YES" && !!event.allow_family;

  function setGuest(i: number, patch: Partial<RsvpGuest>) {
    setGuests((g) => g.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  }
  function addGuest() {
    setGuests((g) => (g.length >= MAX_GUESTS ? g : [...g, { name: "", skill: "C" }]));
  }
  function removeGuest(i: number) {
    setGuests((g) => g.filter((_, idx) => idx !== i));
  }

  // A borrowed player dropping out of a locked roster can't get back in on
  // their own — say so first.
  function confirmThenSubmit() {
    // Switching sides to a full one (owner 2026-12-13): the server puts them
    // on that side's waitlist, so say so first.
    const switchNote = switchWarning({
      answeredStatus: answered?.status,
      answeredGoalie: answered?.is_goalie,
      choice,
      asGoalie,
      rsvpSwitch: event.rsvp_switch,
    });
    if (switchNote) {
      Alert.alert("Switch anyway?", switchNote, [
        { text: "Keep my spot", style: "cancel" },
        { text: "Switch", style: "destructive", onPress: confirmBorrowThenSubmit },
      ]);
      return;
    }
    confirmBorrowThenSubmit();
  }

  function confirmBorrowThenSubmit() {
    const wasYes = current?.status === "YES";
    const lockedForThem = current?.is_goalie ? event.goalie_rsvp_locked : event.rsvp_locked;
    if (event.my_borrow && wasYes && choice !== "YES" && lockedForThem) {
      Alert.alert("Drop out of this skate?", "The roster is locked, so you won't be able to rejoin yourself.", [
        { text: "Stay in", style: "cancel" },
        { text: "Drop out", style: "destructive", onPress: confirmLateChangeThenSubmit },
      ]);
      return;
    }
    confirmLateChangeThenSubmit();
  }

  // Dropping from Yes inside the late-change window: same warning as the
  // website, with the $20 line only for players who'd owe it. A late
  // dropper switching No ↔ Maybe who still owes gets the server's note
  // instead ("only changing back to Yes clears it").
  function confirmLateChangeThenSubmit() {
    const owedNote = lateDropOwedNote({ current, choice });
    if (owedNote) {
      Alert.alert("You dropped late", owedNote, [
        { text: "Cancel", style: "cancel" },
        { text: "Change RSVP", onPress: () => void submit() },
      ]);
      return;
    }
    const warning = lateChangeWarning({
      current,
      choice,
      now: new Date(),
      fallbackHours: event.manage?.rsvp_change_warning_hours,
      date: event.date,
      startTime: event.start_time,
    });
    if (!warning) {
      void submit();
      return;
    }
    Alert.alert("Change your RSVP?", warning, [
      { text: "Keep Yes", style: "cancel" },
      { text: "Change RSVP", style: "destructive", onPress: () => void submit() },
    ]);
  }

  async function submit() {
    setNotices([]);
    const body: RsvpBody = { status: choice };
    if (choice === "YES") {
      if (me?.is_goalie_skater) body.is_goalie = asGoalie;
      if (event.beer_guy_enabled) body.beer_guy = beerGuy;
      if (event.whiskey_guy_enabled) body.whiskey_guy = whiskeyGuy;
      if (event.allow_guests && !skating) {
        body.guest_count = guestCount;
      } else if (event.allow_guests) {
        const named = guests.map((g) => ({ ...g, name: g.name.trim() })).filter((g) => g.name);
        body.guests = named;
        body.guest_count = named.length;
      }
      if (event.allow_family) body.family_count = familyCount;
    }
    try {
      const fresh = await rsvp.mutateAsync(body);
      setNotices(fresh.notices ?? []);
      setEditing(false);
    } catch {
      // error surfaced below via rsvp.error
    }
  }

  const errText =
    rsvp.error instanceof ApiError ? rsvp.error.detail : rsvp.isError ? "Couldn't save your RSVP." : null;

  if (blockedUnverified) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.error}>
          Verify your email address before you can RSVP.
        </Text>
        <Button
          label="Resend verification email"
          variant="secondary"
          onPress={() => resend.mutate()}
          loading={resend.isPending}
        />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {locked ? (
        <Text style={styles.currentLine}>
          You&apos;re in as {answered!.status.replace("_", " ")}
          {skating && me?.is_goalie_skater && answered!.status === "YES"
            ? answered!.is_goalie
              ? " · Goalie"
              : " · Skater"
            : answered!.is_goalie && skating
              ? " (goalie)"
              : ""}
          {answered!.guest_count > 0 ? ` · ${answered!.guest_count} +1${answered!.guest_count === 1 ? "" : "s"}` : ""}
          {(answered!.family_count ?? 0) > 0 ? ` · ${answered!.family_count} family` : ""}
        </Text>
      ) : null}

      <View
        style={[styles.controls, locked && styles.lockedControls]}
        pointerEvents={locked ? "none" : "auto"}
      >
      <View style={styles.segment}>
        {CHOICES.map((c) => (
          <Tap
            key={c}
            onPress={() => setChoice(c)}
            style={[
              styles.segmentItem,
              choice === c && { backgroundColor: CHOICE_COLOR[c], borderColor: CHOICE_COLOR[c] },
            ]}
          >
            <Text style={[styles.segmentText, choice === c && { color: colors.goldText }]}>{c}</Text>
          </Tap>
        ))}
      </View>

      {showGoalieToggle ? (
        // Goalie & Skaters (Amy 2026-12-13): both sides named, the chosen
        // one in gold — not an on/off switch where "off" meant skater.
        <View style={styles.roleWrap}>
          <Text style={styles.roleLabel}>Playing as</Text>
          <View
            style={styles.segment}
            accessibilityRole="radiogroup"
            accessibilityLabel="Playing as"
            accessibilityState={locked ? { disabled: true } : undefined}
          >
            {(["skater", "goalie"] as const).map((side) => {
              const on = asGoalie === (side === "goalie");
              const full = sideFull(event.rsvp_switch, side);
              const name = side === "goalie" ? "Goalie" : "Skater";
              return (
                <Tap
                  key={side}
                  onPress={() => setAsGoalie(side === "goalie")}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={full ? `${name}, full, saving puts you on the waitlist` : name}
                  style={[styles.roleItem, on && styles.roleItemOn]}
                >
                  <Text style={[styles.roleText, on && styles.roleTextOn]}>{name}</Text>
                  {full ? <Text style={[styles.roleFull, on && styles.roleTextOn]}>Full</Text> : null}
                </Tap>
              );
            })}
          </View>
        </View>
      ) : null}
      {showGoalieToggle && switchNote({
        answeredStatus: answered?.status,
        answeredGoalie: answered?.is_goalie,
        choice,
        asGoalie,
        rsvpSwitch: event.rsvp_switch,
      }) ? (
        <Text style={styles.switchNote}>
          {switchNote({
            answeredStatus: answered?.status,
            answeredGoalie: answered?.is_goalie,
            choice,
            asGoalie,
            rsvpSwitch: event.rsvp_switch,
          })}
        </Text>
      ) : null}
      {showBeer ? <ToggleRow label="I can be Beer Guy" value={beerGuy} onChange={setBeerGuy} /> : null}
      {showWhiskey ? (
        <ToggleRow label="I can be Whiskey Guy" value={whiskeyGuy} onChange={setWhiskeyGuy} />
      ) : null}

      {showGuests && !skating ? (
        <CountRow label="+1s you're bringing" value={guestCount} onChange={setGuestCount} />
      ) : null}
      {showFamily ? (
        <CountRow
          label="Family coming to watch"
          hint="Family doesn't take a roster spot."
          value={familyCount}
          onChange={setFamilyCount}
        />
      ) : null}

      {showGuests && skating ? (
        <View style={styles.guests}>
          <View style={styles.guestHead}>
            <Text style={styles.guestTitle}>+1s ({guests.length})</Text>
            <Tap
              onPress={addGuest}
              disabled={guests.length >= MAX_GUESTS}
              style={[styles.addGuest, guests.length >= MAX_GUESTS && { opacity: 0.4 }]}
            >
              <Text style={styles.addGuestText}>+ Add a +1</Text>
            </Tap>
          </View>
          {guests.map((g, i) => (
            <View key={i} style={styles.guestRow}>
              <View style={styles.guestTop}>
                <TextInput
                  style={styles.guestInput}
                  value={g.name}
                  onChangeText={(t) => setGuest(i, { name: t })}
                  placeholder={`+1 #${i + 1} name`}
                  placeholderTextColor={colors.textMuted}
                />
                <Tap feedback="icon" onPress={() => removeGuest(i)} hitSlop={8}>
                  <Text style={styles.removeGuest}>Remove</Text>
                </Tap>
              </View>
              <View style={styles.skillRow}>
                {SKILLS.map((s) => (
                  <Tap
                    key={s}
                    onPress={() => setGuest(i, { skill: s })}
                    style={[styles.skillChip, g.skill === s && styles.skillChipOn]}
                  >
                    <Text style={[styles.skillText, g.skill === s && styles.skillTextOn]}>{s}</Text>
                  </Tap>
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      </View>

      {errText ? <Text style={styles.error}>{errText}</Text> : null}
      {notices.map((n) => (
        <Text key={n} style={styles.notice}>
          {n}
        </Text>
      ))}

      {locked ? (
        <Button label="Change RSVP" variant="secondary" onPress={() => setEditing(true)} />
      ) : (
        <>
          <Button
            label={answered ? "Save changes" : "Save RSVP"}
            onPress={confirmThenSubmit}
            loading={rsvp.isPending}
          />
          {answered ? (
            <Button
              label="Cancel"
              variant="secondary"
              onPress={() => {
                setChoice(
                  CHOICES.includes(answered.status as RsvpBody["status"])
                    ? (answered.status as RsvpBody["status"])
                    : "YES",
                );
                setAsGoalie(answered.is_goalie);
                setBeerGuy(answered.is_beer_guy);
                setWhiskeyGuy(answered.is_whiskey_guy);
                setGuests(answered.guests ?? []);
                setGuestCount(answered.guest_count ?? 0);
                setFamilyCount(answered.family_count ?? 0);
                setEditing(false);
              }}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

/** A − / + counter for a number of people (0 to MAX_COUNT). */
function CountRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flexShrink: 1 }}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {hint ? <Text style={styles.countHint}>{hint}</Text> : null}
      </View>
      <View style={styles.counter}>
        <Tap
          style={[styles.counterBtn, value <= 0 && { opacity: 0.4 }]}
          disabled={value <= 0}
          onPress={() => onChange(Math.max(value - 1, 0))}
          accessibilityLabel={`Fewer: ${label}`}
        >
          <Text style={styles.counterBtnText}>−</Text>
        </Tap>
        <Text style={styles.counterValue}>{value}</Text>
        <Tap
          style={[styles.counterBtn, value >= MAX_COUNT && { opacity: 0.4 }]}
          disabled={value >= MAX_COUNT}
          onPress={() => onChange(Math.min(value + 1, MAX_COUNT))}
          accessibilityLabel={`More: ${label}`}
        >
          <Text style={styles.counterBtnText}>+</Text>
        </Tap>
      </View>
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

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  controls: { gap: spacing.md },
  lockedControls: { opacity: 0.45 },
  segment: { flexDirection: "row", gap: spacing.sm },
  segmentItem: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  segmentText: { color: colors.text, fontWeight: "700" },
  roleWrap: { gap: spacing.xs },
  roleLabel: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  roleItem: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  roleItemOn: { borderColor: colors.gold, backgroundColor: colors.goldDim },
  roleText: { color: colors.textMuted, fontWeight: "700" },
  roleTextOn: { color: colors.gold },
  roleFull: { color: colors.amber, fontSize: 12, fontWeight: "600", marginTop: 2 },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  toggleLabel: { color: colors.text, fontSize: 15 },
  countHint: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  counter: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  counterBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  counterBtnText: { color: colors.gold, fontSize: 20, fontWeight: "700" },
  counterValue: { color: colors.text, fontSize: 17, fontWeight: "700", minWidth: 22, textAlign: "center" },
  error: { color: colors.red, fontWeight: "600" },
  notice: { color: colors.amber },
  switchNote: { color: colors.textMuted, fontSize: 13, marginTop: -4 },
  currentLine: { color: colors.textMuted, fontSize: 13, textAlign: "center" },

  guests: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  guestHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  guestTitle: { color: colors.text, fontWeight: "700", fontSize: 14 },
  addGuest: { paddingVertical: 4, paddingHorizontal: spacing.sm },
  addGuestText: { color: colors.gold, fontWeight: "700", fontSize: 13 },
  guestRow: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  guestTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  guestInput: {
    flex: 1,
    backgroundColor: colors.bg,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: 15,
  },
  removeGuest: { color: colors.red, fontSize: 12, fontWeight: "700" },
  skillRow: { flexDirection: "row", gap: spacing.xs },
  skillChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
  },
  skillChipOn: { borderColor: colors.gold, backgroundColor: colors.goldDim },
  skillText: { color: colors.textMuted, fontWeight: "700", fontSize: 13 },
  skillTextOn: { color: colors.gold },
});
