import { useEffect, useRef, useState } from "react";
import { Alert, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Stack, useLocalSearchParams, useNavigation, useRouter } from "expo-router";

import { ApiError } from "@/src/api/client";
import type { JerseyForm } from "@/src/api/types";
import { Dropdown } from "@/src/components/Dropdown";
import { KeyboardAwareScrollView } from "@/src/components/KeyboardAwareScrollView";
import { Tap } from "@/src/components/Tap";
import { Button, Card, ErrorState, Loading } from "@/src/components/ui";
import { useJerseyActions, useJerseys } from "@/src/hooks/queries";
import { EMPTY_JERSEY, NOTHING_PICKED, blockedMessage, formFrom, jerseyBody, jerseyEstimate, jerseyProblem } from "@/src/jerseys";
import { colors, font, radius, spacing } from "@/src/theme";

function errText(err: unknown): string {
  return err instanceof ApiError ? err.detail : String((err as Error)?.message ?? err);
}

/** Request a Jersey, or change one (?id=). Opened from Jerseys
 *  (app/jerseys/index.tsx); back there after saving (Amy 2026-12-10). */
export default function JerseyFormScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editingId = id ? Number(id) : null;
  const q = useJerseys();
  const { create, update } = useJerseyActions();
  const [form, setForm] = useState<JerseyForm>(EMPTY_JERSEY);
  const loaded = useRef(false);
  const dirty = useRef(false);
  const leaving = useRef(false);

  // Changing a request: fill the form from it once.
  const existing = editingId ? q.data?.requests.find((r) => r.id === editingId) : undefined;
  useEffect(() => {
    if (existing && !loaded.current) {
      loaded.current = true;
      setForm(formFrom(existing));
    }
  }, [existing]);

  // Leaving with unsaved input asks first.
  useEffect(
    () =>
      navigation.addListener("beforeRemove", (e) => {
        if (!dirty.current || leaving.current) return;
        e.preventDefault();
        Alert.alert(editingId ? "Discard your changes?" : "Discard this request?", undefined, [
          { text: "Keep editing", style: "cancel" },
          {
            text: "Discard",
            style: "destructive",
            onPress: () => {
              leaving.current = true;
              navigation.dispatch(e.data.action);
            },
          },
        ]);
      }),
    [navigation, editingId],
  );

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <ErrorState message="Couldn't load jersey orders." onRetry={() => q.refetch()} />;
  const { options: o, player_name } = q.data;
  if (editingId && !existing) return <ErrorState message="That request isn't there any more." />;
  const colors_ = o.sock_colors ?? [];
  // Missing (older server) = offered.
  const offerSocks = o.offer_socks !== false;
  const offerShells = o.offer_shells !== false;
  // Socks / shells no longer offered stay on a request (Amy 2026-12-11).
  const keptSocks = !offerSocks && existing?.socks_size ? [existing.socks_size, existing.socks_color].filter(Boolean).join(", ") : "";
  const keptShells = !offerShells && existing?.shells_size ? existing.shells_size : "";
  const problem = jerseyProblem(form, o.name_max, colors_, !!(keptSocks || keptShells), o.blocked_numbers);
  const estimate = jerseyEstimate(form, o.prices, colors_);
  const saving = create.isPending || update.isPending;
  const set = <K extends keyof JerseyForm>(k: K, v: JerseyForm[K]) => {
    dirty.current = true;
    setForm((f) => ({ ...f, [k]: v }));
  };

  function done(title: string, message?: string) {
    leaving.current = true;
    if (router.canGoBack()) router.back();
    else router.replace("/jerseys" as never);
    Alert.alert(title, message);
  }

  function submit() {
    if (problem) return;
    const onError = (err: unknown) => Alert.alert("Couldn't save", errText(err));
    // Unticked items blanked; one colour on offer is that one.
    const body = jerseyBody(form, colors_);
    if (editingId) {
      update.mutate(
        { id: editingId, form: body },
        { onSuccess: () => done("Request updated"), onError },
      );
      return;
    }
    create.mutate(body, {
      onSuccess: () => done("Request sent", "The Equipment Manager will include it in the next order."),
      onError,
    });
  }

  const chips = (key: "jersey_size" | "socks_size" | "shells_size", values: string[]) => (
    <View style={styles.chips}>
      {values.map((v) => (
        <Tap
          key={v}
          style={[styles.chip, form[key] === v && styles.chipOn]}
          onPress={() => set(key, v)}
          accessibilityRole="radio"
          accessibilityState={{ checked: form[key] === v }}
        >
          <Text style={[styles.chipText, form[key] === v && styles.chipTextOn]}>{v}</Text>
        </Tap>
      ))}
    </View>
  );

  // What are you ordering (owner + Amy 2026-12-11): tick one or more.
  const picks = (
    [
      ["order_jersey", "Jerseys", true],
      ["order_socks", "Socks", offerSocks],
      ["order_shells", "Shells", offerShells],
    ] as const
  ).filter(([, , offered]) => offered);

  return (
    <KeyboardAwareScrollView style={styles.screen} contentContainerStyle={styles.body}>
      <Stack.Screen options={{ title: editingId ? "Change your request" : "New Request" }} />
      <Card>
        <Text style={styles.muted}>For {player_name}. It goes to the Equipment Manager for the next order.</Text>

        {picks.length > 1 ? (
          <>
            <Text style={styles.label}>What are you ordering?</Text>
            <Text style={styles.muted}>Pick one or more.</Text>
            <View style={[styles.chips, styles.picks]}>
              {picks.map(([key, label]) => {
                const on = form[key];
                return (
                  <Tap
                    key={key}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() => set(key, !on)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
                  </Tap>
                );
              })}
            </View>
          </>
        ) : null}
        {keptSocks ? <Text style={styles.muted}>Your socks ({keptSocks}) stay on this request.</Text> : null}
        {keptShells ? <Text style={styles.muted}>Your shells ({keptShells}) stay on this request.</Text> : null}

        {form.order_jersey ? (
        <>
        {/* Owner 2026-12-14: a jersey order is the pair. */}
        <Text style={styles.setNote}>Jerseys come as a set: one Black and one Gold (2 jerseys).</Text>
        <Text style={styles.label}>Shoulder patch</Text>
        <Dropdown
          options={o.patches.map((p) => ({ value: String(p.id), label: p.name }))}
          value={form.shoulder_patch == null ? "" : String(form.shoulder_patch)}
          placeholder="Pick a skate group…"
          onChange={(v) => set("shoulder_patch", v ? Number(v) : null)}
        />

        <Text style={styles.label}>Name on back</Text>
        <TextInput
          style={[styles.input, form.name_blank && styles.inputOff]}
          value={form.name_on_back}
          onChangeText={(t) => set("name_on_back", t)}
          placeholder="NAME"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="characters"
          maxLength={o.name_max}
          editable={!form.name_blank}
        />
        <View style={styles.blankRow}>
          <Text style={styles.blankLabel}>Leave blank (no name on the back)</Text>
          <Switch
            value={form.name_blank}
            onValueChange={(v) => {
              dirty.current = true;
              setForm((f) => ({ ...f, name_blank: v, name_on_back: v ? "" : f.name_on_back }));
            }}
            trackColor={{ true: colors.gold, false: colors.border }}
            thumbColor="#fff"
            accessibilityLabel="Leave the name on the back blank"
          />
        </View>

        <Text style={styles.label}>Number</Text>
        <TextInput
          style={[styles.input, styles.number]}
          value={form.number}
          onChangeText={(t) => {
            const n = t.replace(/\D/g, "").slice(0, 2);
            // The Equipment Manager's numbers that aren't allowed (99 to start).
            const no = blockedMessage(n, o.blocked_numbers);
            if (no) {
              set("number", "");
              Alert.alert(no);
              return;
            }
            set("number", n);
          }}
          placeholder="0–99"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          maxLength={2}
        />

        <Text style={styles.label}>Jersey size</Text>
        {chips("jersey_size", o.jersey_sizes)}
        </>
        ) : null}

        {/* Only when offered and ticked. */}
        {offerSocks && form.order_socks ? (
          <>
            {/* Colour first, then size (owner 2026-12-11). */}
            {colors_.length > 1 ? (
              <>
                <Text style={styles.label}>Sock colour (one or both)</Text>
                <View style={styles.chips}>
                  {colors_.map((c) => {
                    const on = form.socks_colors.includes(c);
                    return (
                      <Tap
                        key={c}
                        style={[styles.chip, on && styles.chipOn]}
                        onPress={() =>
                          set("socks_colors", on ? form.socks_colors.filter((x) => x !== c) : [...form.socks_colors, c])
                        }
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                      >
                        <Text style={[styles.chipText, on && styles.chipTextOn]}>{c}</Text>
                      </Tap>
                    );
                  })}
                </View>
              </>
            ) : colors_.length === 1 ? (
              <Text style={styles.muted}>Socks come in {colors_[0]}.</Text>
            ) : null}
            <Text style={styles.label}>Socks size</Text>
            {chips("socks_size", o.sock_sizes)}
          </>
        ) : null}

        {offerShells && form.order_shells ? (
          <>
            <Text style={styles.label}>Shells size</Text>
            {chips("shells_size", o.shell_sizes)}
          </>
        ) : null}


        {estimate != null ? (
          <View style={styles.estimate}>
            <Text style={styles.estimateTotal}>Estimated cost: ${estimate.toFixed(2)}</Text>
            {o.prices?.shipping ? <Text style={styles.muted}>Includes ${o.prices.shipping} shipping.</Text> : null}
            <Text style={styles.muted}>
              {o.estimate_note ?? "This is an estimate. The Equipment Manager will let you know the final amount you owe."}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button
            label={saving ? "Saving…" : editingId ? "Save changes" : "Submit Request"}
            onPress={submit}
            disabled={!!problem || saving}
          />
          <Button label="Cancel" variant="secondary" onPress={() => router.back()} />
        </View>
        {/* Show what's missing once they've started filling it in. */}
        {problem &&
        (problem === NOTHING_PICKED || form.order_socks || form.order_shells || form.shoulder_patch != null || form.number || form.jersey_size || form.name_on_back) ? (
          <Text style={styles.problem}>{problem}</Text>
        ) : null}
      </Card>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  setNote: { color: colors.text, fontSize: font.sm, fontWeight: "700", marginTop: spacing.sm },
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.md, gap: spacing.md },
  title: { color: colors.text, fontSize: font.base, fontWeight: "800", marginBottom: spacing.xs },
  label: { color: colors.text, fontWeight: "700", fontSize: font.sm, marginTop: spacing.md, marginBottom: spacing.xs },
  muted: { color: colors.textMuted, fontSize: font.xs },
  inputOff: { opacity: 0.45 },
  manage: { marginTop: spacing.md },
  estimate: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 3,
    borderLeftColor: colors.gold,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  estimateTotal: { color: colors.text, fontSize: font.base, fontWeight: "700" },
  problem: { color: colors.amber, fontSize: font.sm, marginTop: spacing.sm },
  blankRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm, marginTop: spacing.sm },
  blankLabel: { color: colors.textMuted, fontSize: font.sm, flex: 1 },
  picks: { marginTop: spacing.xs },
  input: {
    backgroundColor: colors.bg,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: font.sm,
  },
  number: { width: 100 },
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
  actions: { gap: spacing.sm, marginTop: spacing.lg },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { color: colors.text, fontSize: font.sm, fontWeight: "700" },
  badge: { flexDirection: "row", marginTop: 4 },
  rowActions: { gap: spacing.sm, alignItems: "flex-end" },
  link: { color: colors.gold, fontSize: font.sm },
  delete: { color: colors.textMuted, fontSize: font.sm },
});
