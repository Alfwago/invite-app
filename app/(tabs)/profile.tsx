import { useState } from "react";
import { Alert, Image, Linking, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation } from "@tanstack/react-query";

import { API_BASE, ApiError } from "@/src/api/client";
import * as api from "@/src/api/endpoints";
import type {
  BenderCareer,
  Me,
  NotificationPrefs,
  NotificationPrefsPatch,
  PlayerType,
  ProfilePatch,
} from "@/src/api/types";
import { useAuth } from "@/src/auth/AuthContext";
import { AppFooter } from "@/src/components/AppFooter";
import { KeyboardAwareScrollView } from "@/src/components/KeyboardAwareScrollView";
import { PrimaryNightMetrics } from "@/src/components/PrimaryNightMetrics";
import { Tap } from "@/src/components/Tap";
import { Badge, Button, Card } from "@/src/components/ui";
import { CareerBadge } from "@/src/components/Bender";
import { careerLine, nextLevelLine } from "@/src/shameBox";
import { VerifyBanner } from "@/src/components/VerifyBanner";
import { selectHaptic } from "@/src/haptics";
import { saveHapticsPref, useHapticsPref } from "@/src/hapticsSetting";
import { colors, font, radius, spacing } from "@/src/theme";

const CREST = require("@/assets/brand/crest.jpg");

export default function ProfileScreen() {
  const { me, refreshMe } = useAuth();
  const [editing, setEditing] = useState(false);

  if (!me) {
    return (
      <View style={styles.screen}>
        <Text style={styles.muted}>Loading…</Text>
      </View>
    );
  }

  const m = me.metrics;

  return (
    <KeyboardAwareScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <VerifyBanner />

      <Card>
        <View style={styles.idRow}>
          <Image source={CREST} style={styles.crest} />
          <View style={styles.idText}>
            <Text style={styles.name}>{me.full_name || me.username}</Text>
            <Text style={styles.muted}>@{me.username}</Text>
            <View style={styles.emailRow}>
              <Text style={styles.muted} numberOfLines={1}>
                {me.email}
              </Text>
              {me.email_verified ? (
                <Badge text="VERIFIED" tone="good" />
              ) : (
                <Badge text="UNVERIFIED" tone="caution" />
              )}
            </View>
          </View>
        </View>
        <View style={styles.badges}>
          {me.is_director ? <Badge text="DIRECTOR" tone="gold" /> : null}
          <Badge text={PLAYER_TYPE_LABEL[me.player_type]} tone="neutral" />
          {me.skill_assessment ? <Badge text={`SKILL ${me.skill_assessment}`} tone="neutral" /> : null}
        </View>
        {!me.director_approved && !me.is_director ? (
          <Text style={styles.warn}>Your account is awaiting director approval.</Text>
        ) : null}
      </Card>

      <LockedIdentityCard me={me} onChanged={refreshMe} />

      <Card>
        <Text style={styles.heading}>Player metrics</Text>
        <PrimaryNightMetrics
          metrics={m}
          choices={me.primary_night_choices ?? []}
          onPick={async (id) => {
            await api.updateMe({ primary_night_id: id });
            await refreshMe();
          }}
          Tile={StatTile}
          tileRow={styles.tiles}
        />
        <View style={styles.tiles}>
          <StatTile value={m.years_in_obh ?? "—"} label="Years in OBH" />
          <StatTile value={m.invited_count} label="Invites" />
          <StatTile value={m.yes_count} label="Yes RSVPs" />
        </View>
        <View style={styles.tiles}>
          <StatTile
            value={m.attendance_pct != null ? `${m.attendance_pct}%` : "—"}
            label="Attendance"
          />
          <StatTile value={m.beer_guy_count} label="Beer Guy" />
          <StatTile value={m.whiskey_guy_count} label="Whiskey Guy" />
        </View>
        {m.invites_by_night.length > 0 ? (
          <>
            <Text style={styles.subLabel}>Invites by night</Text>
            {m.invites_by_night.map((n) => (
              <View key={n.name} style={styles.kv}>
                <Text style={styles.kvKey}>{n.name}</Text>
                <Text style={styles.kvVal}>{n.count}</Text>
              </View>
            ))}
          </>
        ) : null}
      </Card>

      {editing ? (
        <EditProfileCard
          me={me}
          onDone={async () => {
            await refreshMe();
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <Card>
          <Text style={styles.heading}>Profile</Text>
          <ReadRow k="Email" v={me.email} />
          <ReadRow k="OBH starting year" v={me.join_year != null ? String(me.join_year) : "—"} />
          <ReadRow k="Phone" v={me.phone_number || "—"} />
          <ReadRow k="Text alerts" v={me.sms_opt_in ? "On" : "Off"} />
          <ReadRow
            k="Provider"
            v={choiceLabel(me.profile_choices?.sms_provider, me.sms_provider)}
          />
          <ReadRow
            k="Self skill"
            v={choiceLabel(me.profile_choices?.skill_assessment, me.skill_assessment)}
          />
          <ReadRow k="Player type" v={PLAYER_TYPE_LABEL[me.player_type]} />
          <Button label="Edit profile" variant="secondary" onPress={() => setEditing(true)} />
        </Card>
      )}

      {me.notification_prefs ? (
        <NotificationsCard prefs={me.notification_prefs} onChanged={refreshMe} />
      ) : null}

      <JerseyCard canManage={!!me.can_manage_jerseys} />
      {me.bender ? <BenderRecordCard career={me.bender} /> : null}

      <AppCard />

      <AccountCard verified={me.email_verified} approved={me.director_approved || me.is_director} username={me.username} />

      <AppFooter />
    </KeyboardAwareScrollView>
  );
}

// ── notifications ──────────────────────────────────────────────────────

const NOTIFICATION_OPTIONS: { key: "invites" | "director_messages" | "president_messages"; label: string }[] = [
  { key: "invites", label: "Skate invites" },
  { key: "director_messages", label: "Director messages" },
  { key: "president_messages", label: "President messages" },
];

/** Saves each switch as it's flipped. With "All notifications" on, every push
 *  comes through; off, only the categories below do. Server 0.42.0+: the
 *  Director / President messages switches work on their own, and every board
 *  the person sees (Main, Directors, each skate group) can be muted. */
function NotificationsCard({
  prefs,
  onChanged,
}: {
  prefs: NotificationPrefs;
  onChanged: () => void | Promise<void>;
}) {
  const [local, setLocal] = useState(prefs);
  const save = useMutation({
    mutationFn: (patch: NotificationPrefsPatch) => api.updateMe({ notification_prefs: patch }),
    onSuccess: () => onChanged(),
    onError: (e) => {
      setLocal(prefs);
      Alert.alert(
        "Couldn't save",
        e instanceof ApiError ? e.detail : "Check your connection and try again.",
      );
    },
  });
  // Server 0.42.0+ sends main_muted; older servers get the old screen.
  const boardMutes = local.main_muted !== undefined;

  type SwitchKey = "all" | "main_muted" | "directors_board_muted" | (typeof NOTIFICATION_OPTIONS)[number]["key"];
  function set(key: SwitchKey, value: boolean) {
    setLocal((p) => ({ ...p, [key]: value }));
    save.mutate({ [key]: value });
  }

  // Skate groups: switch on = notified. Sends the full muted list each time.
  function setNight(id: number, on: boolean) {
    const nights = (local.nights ?? []).map((n) => (n.id === id ? { ...n, muted: !on } : n));
    setLocal((p) => ({ ...p, nights }));
    save.mutate({ muted_night_ids: nights.filter((n) => n.muted).map((n) => n.id) });
  }

  // With All on, only the switches that work on their own are shown.
  const options = NOTIFICATION_OPTIONS.filter((o) => !local.all || (boardMutes && o.key !== "invites"));
  const boards: { key: string; name: string; on: boolean; flip: (on: boolean) => void }[] = [];
  if (boardMutes) {
    boards.push({ key: "main", name: "Main", on: !local.main_muted, flip: (on) => set("main_muted", !on) });
    if (local.directors_board_muted != null)
      boards.push({
        key: "directors",
        name: "Directors",
        on: !local.directors_board_muted,
        flip: (on) => set("directors_board_muted", !on),
      });
  }
  for (const n of local.nights ?? [])
    boards.push({ key: `n${n.id}`, name: n.name, on: !n.muted, flip: (on) => setNight(n.id, on) });

  return (
    <Card>
      <Text style={styles.heading}>Notifications</Text>
      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>All notifications</Text>
        <Switch
          value={local.all}
          onValueChange={(v) => set("all", v)}
          trackColor={{ true: colors.gold, false: colors.border }}
          thumbColor="#fff"
        />
      </View>
      <Text style={styles.hint}>
        {local.all
          ? boardMutes
            ? "You get every push except what you turn off below."
            : "You get every push: invites, team picks, messages and chirps."
          : "Only the notifications switched on below. Emails still arrive."}
      </Text>
      {options.map((o) => (
        <View key={o.key} style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>{o.label}</Text>
          <Switch
            value={local[o.key]}
            onValueChange={(v) => set(o.key, v)}
            trackColor={{ true: colors.gold, false: colors.border }}
            thumbColor="#fff"
            accessibilityLabel={o.label}
          />
        </View>
      ))}
      {local.all && boardMutes ? (
        <Text style={styles.hint}>
          Turn off Director or President messages to stop their board posts. You&apos;ll still get
          their @mentions and direct messages.
        </Text>
      ) : null}
      {boards.length > 0 ? (
        <>
          <Text style={[styles.subLabel, { marginTop: spacing.md }]}>
            {boardMutes ? "Message boards" : "Skate groups"}
          </Text>
          <Text style={styles.hint}>
            {boardMutes
              ? "Turn a board off to stop its posts. A skate group's invites stop too. You'll still hear about your own spot (team picks, waitlist, being added or removed). Emails still arrive."
              : "Turn a group off to stop its invites and board posts. You'll still hear about your own spot (team picks, waitlist, being added or removed). Emails still arrive."}
          </Text>
          {boards.map((b) => (
            <View key={b.key} style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>{b.name}</Text>
              <Switch
                value={b.on}
                onValueChange={b.flip}
                trackColor={{ true: colors.gold, false: colors.border }}
                thumbColor="#fff"
                accessibilityLabel={`${b.name} notifications`}
              />
            </View>
          ))}
        </>
      ) : null}
    </Card>
  );
}

// ── jersey orders (1.9.0) ──────────────────────────────────────────────

function JerseyCard({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  return (
    <Card>
      <Text style={styles.heading}>Jerseys</Text>
      <Tap
        feedback="row"
        style={styles.linkRow}
        onPress={() => router.push("/jerseys" as never)}
        accessibilityRole="button"
        accessibilityLabel="Order a jersey"
      >
        <Text style={styles.toggleLabel}>Order a jersey</Text>
        <Text style={styles.chevron}>›</Text>
      </Tap>
      {canManage ? (
        <Tap
          feedback="row"
          style={styles.linkRow}
          onPress={() => router.push("/jerseys/manage" as never)}
          accessibilityRole="button"
          accessibilityLabel="Jersey Order"
        >
          <Text style={styles.toggleLabel}>Jersey Order</Text>
          <Text style={styles.chevron}>›</Text>
        </Tap>
      ) : null}
    </Card>
  );
}

/** My Bender Box record (server 0.43.0): trips, Career Bender badge, Bender
 *  of the Week wins, and how many more for the next badge. */
function BenderRecordCard({ career }: { career: BenderCareer }) {
  const router = useRouter();
  const next = nextLevelLine(career);
  return (
    <Card>
      <Text style={styles.heading}>🚨 Bender record</Text>
      <View style={styles.benderRow}>
        <Text style={styles.toggleLabel}>{careerLine(career)}</Text>
        <CareerBadge career={career} />
      </View>
      {next ? <Text style={styles.benderNext}>{next}</Text> : null}
      <Tap
        feedback="row"
        style={styles.linkRow}
        onPress={() => router.push("/shame-box/report" as never)}
        accessibilityRole="button"
        accessibilityLabel="File a Bender Report"
      >
        <Text style={styles.toggleLabel}>File a Bender Report</Text>
        <Text style={styles.chevron}>›</Text>
      </Tap>
    </Card>
  );
}

// ── this app (per device) ──────────────────────────────────────────────

/** Settings that live on this phone, not the account, plus What's New. */
function AppCard() {
  const haptics = useHapticsPref();
  return (
    <Card>
      <Text style={styles.heading}>App</Text>
      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Vibration on tap</Text>
        <Switch
          value={haptics}
          onValueChange={(v) => {
            void saveHapticsPref(v);
            // Turning it back on: one tick so they feel what they chose.
            if (v) selectHaptic();
          }}
          trackColor={{ true: colors.gold, false: colors.border }}
          thumbColor="#fff"
          accessibilityLabel="Vibration on tap"
        />
      </View>
      <Text style={styles.hint}>
        A light buzz when you tap a button or an action finishes. On this phone only.
      </Text>
      <Tap
        feedback="row"
        style={styles.linkRow}
        onPress={() => Linking.openURL(`${API_BASE}/whats-new/`).catch(() => {})}
        accessibilityRole="link"
        accessibilityLabel="What's New"
        accessibilityHint="Opens the release notes in your browser"
      >
        <Text style={styles.toggleLabel}>What's New</Text>
        <Text style={styles.chevron}>›</Text>
      </Tap>
    </Card>
  );
}

// ── edit form ──────────────────────────────────────────────────────────
function EditProfileCard({
  me,
  onDone,
  onCancel,
}: {
  me: NonNullable<ReturnType<typeof useAuth>["me"]>;
  onDone: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const [email, setEmail] = useState(me.email);
  const [year, setYear] = useState(me.join_year != null ? String(me.join_year) : "");
  const [phone, setPhone] = useState(me.phone_number);
  const [smsOptIn, setSmsOptIn] = useState(me.sms_opt_in);
  const [provider, setProvider] = useState(me.sms_provider);
  const [skill, setSkill] = useState(me.skill_assessment);
  const [ptype, setPtype] = useState<PlayerType>(me.player_type);
  const [error, setError] = useState<string | null>(null);

  const providerChoices = me.profile_choices?.sms_provider ?? [];
  const skillChoices = me.profile_choices?.skill_assessment ?? [];
  const typeChoices = me.profile_choices?.player_type ?? [];

  const save = useMutation({
    mutationFn: (patch: ProfilePatch) => api.updateMe(patch),
    onSuccess: async (fresh) => {
      if (fresh.email_reverification_sent) {
        Alert.alert(
          "Verify your new email",
          "We sent a verification link to your new address. You can't RSVP until it's confirmed.",
        );
      }
      await onDone();
    },
    onError: (e) => setError(e instanceof ApiError ? e.detail : "Couldn't save."),
  });

  function submit() {
    setError(null);
    if (year && !/^\d{4}$/.test(year.trim())) {
      setError("Starting year must be a 4-digit year, or blank.");
      return;
    }
    save.mutate({
      email: email.trim(),
      join_year: year.trim() ? Number(year) : null,
      phone_number: phone.trim(),
      sms_opt_in: smsOptIn,
      sms_provider: provider,
      skill_assessment: skill,
      player_type: ptype,
    });
  }

  return (
    <Card>
      <Text style={styles.heading}>Edit profile</Text>

      <Field label="Email">
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <Text style={styles.hint}>Changing your email requires re-verification.</Text>
      </Field>
      <Field label="OBH starting year">
        <TextInput
          style={styles.input}
          value={year}
          onChangeText={setYear}
          keyboardType="number-pad"
          placeholder="YYYY"
          placeholderTextColor={colors.textMuted}
        />
      </Field>
      <Field label="Phone number">
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
      </Field>

      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Receive SMS messages</Text>
        <Switch
          value={smsOptIn}
          onValueChange={setSmsOptIn}
          trackColor={{ true: colors.gold, false: colors.border }}
          thumbColor="#fff"
        />
      </View>

      <Field label="Provider">
        <ChoiceChips
          choices={providerChoices}
          value={provider}
          onChange={setProvider}
          allowClear
        />
      </Field>
      <Field label="Self skill assessment">
        <ChoiceChips choices={skillChoices} value={skill} onChange={setSkill} allowClear />
      </Field>
      <Field label="Player type">
        <ChoiceChips
          choices={typeChoices}
          value={ptype}
          onChange={(v) => setPtype(v as PlayerType)}
        />
      </Field>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button label="Save changes" onPress={submit} loading={save.isPending} />
      <Button label="Cancel" variant="secondary" onPress={onCancel} disabled={save.isPending} />
    </Card>
  );
}

// Name + username are locked: shown greyed out, and "Request … change"
// unlocks the field(s) in place. Saving files a request for the approving
// director — nothing changes until it's approved.
function LockedIdentityCard({ me, onChanged }: { me: Me; onChanged: () => void | Promise<void> }) {
  return (
    <Card>
      <Text style={styles.heading}>Name & username</Text>
      <LockedField
        label="Name"
        current={[me.first_name, me.last_name]}
        placeholders={["First name", "Last name"]}
        pending={
          me.pending_name_change
            ? `${me.pending_name_change.first_name} ${me.pending_name_change.last_name}`
            : null
        }
        requestLabel="Request name change"
        onSubmit={(v) => api.requestNameChange(v[0].trim(), v[1].trim())}
        onCancelPending={() => api.cancelNameChange()}
        onChanged={onChanged}
      />
      <LockedField
        label="Username"
        current={[me.username]}
        placeholders={["Username"]}
        pending={me.pending_username_change ? me.pending_username_change.username : null}
        requestLabel="Request username change"
        autoCapitalize="none"
        maxLength={20}
        onSubmit={(v) => api.requestUsernameChange(v[0].trim())}
        onCancelPending={() => api.cancelUsernameChange()}
        onChanged={onChanged}
      />
      <Text style={styles.hint}>Your director reviews name and username changes before they take effect.</Text>
    </Card>
  );
}

function LockedField({
  label,
  current,
  placeholders,
  pending,
  requestLabel,
  autoCapitalize,
  maxLength,
  onSubmit,
  onCancelPending,
  onChanged,
}: {
  label: string;
  current: string[];
  placeholders: string[];
  pending: string | null;
  requestLabel: string;
  autoCapitalize?: "none" | "words";
  maxLength?: number;
  onSubmit: (values: string[]) => Promise<unknown>;
  onCancelPending: () => Promise<unknown>;
  onChanged: () => void | Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState(current);
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () => onSubmit(values),
    onSuccess: async () => {
      setEditing(false);
      await onChanged();
    },
    onError: (e) => setError(e instanceof ApiError ? e.detail : "Couldn't submit."),
  });
  const cancelPending = useMutation({
    mutationFn: () => onCancelPending(),
    onSuccess: () => onChanged(),
    onError: (e) =>
      Alert.alert("Couldn't cancel", e instanceof ApiError ? e.detail : "Try again later."),
  });

  function startEditing() {
    setValues(current);
    setError(null);
    setEditing(true);
  }

  return (
    <View style={styles.lockedField}>
      <Text style={styles.lockedLabel}>{label}</Text>
      {pending ? (
        <>
          <View style={styles.lockedRow}>
            <Text style={[styles.lockedValue, styles.lockedGrey]}>{pending}</Text>
            <Tap feedback="icon" onPress={() => cancelPending.mutate()} disabled={cancelPending.isPending} hitSlop={6}>
              <Text style={styles.smallBtnText}>Cancel request</Text>
            </Tap>
          </View>
          <Text style={styles.hint}>Pending director approval</Text>
        </>
      ) : editing ? (
        <>
          <View style={styles.lockedRow}>
            {values.map((v, i) => (
              <TextInput
                key={i}
                style={[styles.input, styles.lockedInput]}
                value={v}
                placeholder={placeholders[i]}
                placeholderTextColor={colors.textMuted}
                autoCapitalize={autoCapitalize ?? "words"}
                autoCorrect={false}
                maxLength={maxLength}
                onChangeText={(t) => setValues((prev) => prev.map((x, n) => (n === i ? t : x)))}
              />
            ))}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.lockedRow}>
            <Tap style={styles.smallBtn} onPress={() => submit.mutate()} disabled={submit.isPending}>
              <Text style={styles.smallBtnText}>{submit.isPending ? "Saving…" : "Save"}</Text>
            </Tap>
            <Tap feedback="icon" onPress={() => setEditing(false)} disabled={submit.isPending} hitSlop={6}>
              <Text style={styles.hint}>Cancel</Text>
            </Tap>
          </View>
        </>
      ) : (
        <View style={styles.lockedRow}>
          <Text style={[styles.lockedValue, styles.lockedGrey]}>{current.join(" ") || "—"}</Text>
          <Tap style={styles.smallBtn} onPress={startEditing}>
            <Text style={styles.smallBtnText}>{requestLabel}</Text>
          </Tap>
        </View>
      )}
    </View>
  );
}

function AccountCard({
  verified,
  approved,
  username,
}: {
  verified: boolean;
  approved: boolean;
  username: string;
}) {
  const router = useRouter();
  const reset = useMutation({
    mutationFn: () => api.requestPasswordReset(),
    onSuccess: () =>
      Alert.alert("Check your email", "We sent a password reset link to your address."),
    onError: (e) =>
      Alert.alert("Couldn't send", e instanceof ApiError ? e.detail : "Try again later."),
  });

  return (
    <Card>
      <Text style={styles.heading}>Account</Text>
      <ReadRow k="Username" v={username} />
      <View style={styles.kv}>
        <Text style={styles.kvKey}>Approval</Text>
        <Badge text={approved ? "APPROVED" : "PENDING"} tone={approved ? "good" : "caution"} />
      </View>
      <View style={styles.kv}>
        <Text style={styles.kvKey}>Email verification</Text>
        <Badge text={verified ? "VERIFIED" : "UNVERIFIED"} tone={verified ? "good" : "caution"} />
      </View>
      <Button
        label="Send password reset email"
        variant="secondary"
        onPress={() => reset.mutate()}
        loading={reset.isPending}
      />
      <View style={styles.legalRow}>
        <Text
          style={styles.legalLink}
          onPress={() => Linking.openURL(`${API_BASE}/privacy/`).catch(() => {})}
        >
          Privacy Policy
        </Text>
        <Text style={[styles.legalLink, styles.deleteLink]} onPress={() => router.push("/delete-account" as never)}>
          Delete account
        </Text>
      </View>
    </Card>
  );
}

// ── bits ───────────────────────────────────────────────────────────────
const PLAYER_TYPE_LABEL: Record<PlayerType, string> = {
  non_playing: "Non-Player",
  skater: "Skater",
  goalie: "Goalie",
  goalie_skater: "Goalie & Skater",
};

function choiceLabel(choices: { value: string; label: string }[] | undefined, value: string) {
  if (!value) return "—";
  return choices?.find((c) => c.value === value)?.label ?? value;
}

function StatTile({ value, label }: { value: string | number; label: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function ReadRow({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.kv}>
      <Text style={styles.kvKey}>{k}</Text>
      <Text style={styles.kvVal} numberOfLines={1}>
        {v}
      </Text>
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

function ChoiceChips({
  choices,
  value,
  onChange,
  allowClear,
}: {
  choices: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  allowClear?: boolean;
}) {
  const opts = choices.filter((c) => c.value !== "" || !allowClear);
  return (
    <View style={styles.chips}>
      {opts.map((c) => {
        const on = value === c.value;
        return (
          <Tap
            key={c.value || "none"}
            onPress={() => onChange(allowClear && on ? "" : c.value)}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{c.label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  benderRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", paddingVertical: 6 },
  benderNext: { color: colors.textMuted, fontSize: font.xs },
  legalRow: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.xs },
  legalLink: { color: colors.textMuted, fontSize: font.sm, textDecorationLine: "underline" },
  deleteLink: { color: colors.red },
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg },
  idRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  crest: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  idText: { flexShrink: 1, gap: 2 },
  name: { color: colors.text, fontSize: font.lg, fontWeight: "800" },
  emailRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  muted: { color: colors.textMuted },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.xs },
  warn: { color: colors.amber, fontWeight: "600" },

  heading: { color: colors.gold, fontSize: font.md, fontWeight: "800" },
  subLabel: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: spacing.xs,
  },
  tiles: { flexDirection: "row", gap: spacing.sm },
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
  tileLabel: {
    marginTop: spacing.xs,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.textMuted,
    textAlign: "center",
  },
  kv: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  kvKey: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  kvVal: { color: colors.text, fontSize: font.sm, flexShrink: 1, textAlign: "right" },

  field: { gap: spacing.xs },
  fieldLabel: {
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
  hint: { color: colors.textMuted, fontSize: font.sm },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  toggleLabel: { color: colors.text, fontSize: 15 },
  linkRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  chevron: { color: colors.textMuted, fontSize: 22, lineHeight: 22 },

  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
  },
  chipOn: { borderColor: colors.gold, backgroundColor: colors.goldDim },
  chipText: { color: colors.textMuted, fontSize: font.sm, fontWeight: "600" },
  chipTextOn: { color: colors.gold },

  error: { color: colors.red, fontWeight: "600" },
  lockedField: { gap: spacing.xs },
  lockedLabel: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  lockedRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  lockedValue: { flexGrow: 1, flexShrink: 1, fontSize: font.base },
  lockedGrey: { color: colors.textMuted, opacity: 0.7 },
  lockedInput: { flexGrow: 1, flexBasis: 120 },
  smallBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  smallBtnText: { color: colors.gold, fontSize: font.xs, fontWeight: "700" },
});
