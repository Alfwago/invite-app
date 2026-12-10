import { useState } from "react";
import { Alert, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";

import { ApiError } from "@/src/api/client";
import type { JerseyForm, JerseyRequest } from "@/src/api/types";
import { Dropdown } from "@/src/components/Dropdown";
import { KeyboardAwareScrollView } from "@/src/components/KeyboardAwareScrollView";
import { Tap } from "@/src/components/Tap";
import { Badge, Button, Card, ErrorState, Loading } from "@/src/components/ui";
import { useJerseyActions, useJerseys } from "@/src/hooks/queries";
import { EMPTY_JERSEY, formFrom, jerseyEstimate, jerseyExtras, jerseyProblem, jerseyTitle } from "@/src/jerseys";
import { colors, font, radius, spacing } from "@/src/theme";

function errText(err: unknown): string {
  return err instanceof ApiError ? err.detail : String((err as Error)?.message ?? err);
}

/** Order a jersey (1.9.0): the vendor sheet's columns as a form, plus your
 *  own requests, which you can change or delete until they're ordered. */
export default function JerseysScreen() {
  const router = useRouter();
  const q = useJerseys();
  const { create, update, remove } = useJerseyActions();
  const [form, setForm] = useState<JerseyForm>(EMPTY_JERSEY);
  const [editingId, setEditingId] = useState<number | null>(null);

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <ErrorState message="Couldn't load jersey orders." onRetry={() => q.refetch()} />;
  const { options: o, requests, can_manage, player_name } = q.data;
  const colors_ = o.sock_colors ?? [];
  const problem = jerseyProblem(form, o.name_max, colors_);
  const estimate = jerseyEstimate(form, o.prices, colors_);
  const saving = create.isPending || update.isPending;
  const set = <K extends keyof JerseyForm>(k: K, v: JerseyForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  function reset() {
    setForm(EMPTY_JERSEY);
    setEditingId(null);
  }

  function submit() {
    if (problem) return;
    const onError = (err: unknown) => Alert.alert("Couldn't save", errText(err));
    // One colour on offer: it's that one. No socks: no colour.
    const body: JerseyForm = {
      ...form,
      socks_colors: !form.socks_size ? [] : colors_.length === 1 ? colors_ : form.socks_colors.filter((c) => colors_.includes(c)),
    };
    if (editingId) {
      update.mutate(
        { id: editingId, form: body },
        {
          onSuccess: () => {
            reset();
            Alert.alert("Request updated");
          },
          onError,
        },
      );
      return;
    }
    create.mutate(body, {
      // A new order closes the form (owner 2026-12-08).
      onSuccess: () => {
        if (router.canGoBack()) router.back();
        else router.replace("/(tabs)/profile" as never);
        Alert.alert("Order complete", "It's with the Equipment Manager for the next order.");
      },
      onError,
    });
  }

  function edit(r: JerseyRequest) {
    setEditingId(r.id);
    setForm(formFrom(r));
  }

  function confirmDelete(r: JerseyRequest) {
    Alert.alert("Delete this request?", jerseyTitle(r), [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          remove.mutate(r.id, {
            onSuccess: () => (editingId === r.id ? reset() : undefined),
            onError: (err) => Alert.alert("Couldn't delete", errText(err)),
          }),
      },
    ]);
  }

  const chips = (key: "jersey_size" | "socks_size" | "shells_size", values: string[], none?: string) => (
    <View style={styles.chips}>
      {none ? (
        <Tap style={[styles.chip, !form[key] && styles.chipOn]} onPress={() => set(key, "")}>
          <Text style={[styles.chipText, !form[key] && styles.chipTextOn]}>{none}</Text>
        </Tap>
      ) : null}
      {values.map((v) => (
        <Tap key={v} style={[styles.chip, form[key] === v && styles.chipOn]} onPress={() => set(key, v)}>
          <Text style={[styles.chipText, form[key] === v && styles.chipTextOn]}>{v}</Text>
        </Tap>
      ))}
    </View>
  );

  return (
    <KeyboardAwareScrollView style={styles.screen} contentContainerStyle={styles.body}>
      <Card>
        <Text style={styles.title}>{editingId ? "Change your request" : "New jersey request"}</Text>
        <Text style={styles.muted}>For {player_name}. It goes to the Equipment Manager for the next order.</Text>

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
            onValueChange={(v) => setForm((f) => ({ ...f, name_blank: v, name_on_back: v ? "" : f.name_on_back }))}
            trackColor={{ true: colors.gold, false: colors.border }}
            thumbColor="#fff"
            accessibilityLabel="Leave the name on the back blank"
          />
        </View>

        <Text style={styles.label}>Number</Text>
        <TextInput
          style={[styles.input, styles.number]}
          value={form.number}
          onChangeText={(t) => set("number", t.replace(/\D/g, "").slice(0, 2))}
          placeholder="0–99"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          maxLength={2}
        />

        <Text style={styles.label}>Jersey size</Text>
        {chips("jersey_size", o.jersey_sizes)}

        {/* Hidden until the Equipment Manager offers them (server 0.44.0). */}
        {o.offer_socks !== false ? (
          <>
            <Text style={styles.label}>Socks size</Text>
            {chips("socks_size", o.sock_sizes, "No socks")}
            {form.socks_size && colors_.length > 1 ? (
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
            ) : form.socks_size && colors_.length === 1 ? (
              <Text style={styles.muted}>Socks come in {colors_[0]}.</Text>
            ) : null}
          </>
        ) : null}

        {o.offer_shells !== false ? (
          <>
            <Text style={styles.label}>Shells size</Text>
            {chips("shells_size", o.shell_sizes, "No shells")}
          </>
        ) : null}


        {estimate != null ? (
          <View style={styles.estimate}>
            <Text style={styles.estimateTotal}>Estimated cost: ${estimate.toFixed(2)}</Text>
            <Text style={styles.muted}>
              {o.estimate_note ?? "This is an estimate. The Equipment Manager will let you know the final amount you owe."}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button
            label={saving ? "Saving…" : editingId ? "Save changes" : "Submit Jersey Request"}
            onPress={submit}
            disabled={!!problem || saving}
          />
          {editingId ? <Button label="Cancel" variant="secondary" onPress={reset} /> : null}
        </View>
        {/* Show what's missing once they've started filling it in. */}
        {problem && (form.shoulder_patch != null || form.number || form.jersey_size || form.name_on_back) ? (
          <Text style={styles.problem}>{problem}</Text>
        ) : null}
        {/* Equipment Manager and other managers only. */}
        {can_manage ? (
          <View style={styles.manage}>
            <Button label="Equipment Manager" variant="secondary" onPress={() => router.push("/jerseys/manage" as never)} />
          </View>
        ) : null}
      </Card>

      <Card>
        <Text style={styles.title}>Your requests</Text>
        {requests.length === 0 ? <Text style={styles.muted}>No jersey orders yet.</Text> : null}
        {requests.map((r) => (
          <View key={r.id} style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{jerseyTitle(r)}</Text>
              {jerseyExtras(r) ? <Text style={styles.muted}>{jerseyExtras(r)}</Text> : null}
              <View style={styles.badge}>
                <Badge
                  text={r.is_delivered ? "DELIVERED" : r.is_ordered ? "ORDERED" : "SUBMITTED"}
                  tone={r.is_delivered ? "good" : r.is_ordered ? "caution" : "white"}
                />
              </View>
            </View>
            {r.can_edit ? (
              <View style={styles.rowActions}>
                <Tap onPress={() => edit(r)} accessibilityLabel="Change this request">
                  <Text style={styles.link}>Change</Text>
                </Tap>
                <Tap onPress={() => confirmDelete(r)} accessibilityLabel="Delete this request">
                  <Text style={styles.delete}>Delete</Text>
                </Tap>
              </View>
            ) : null}
          </View>
        ))}
      </Card>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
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
