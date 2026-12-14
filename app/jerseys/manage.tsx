import { useEffect, useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { ApiError } from "@/src/api/client";
import type { JerseyStatus } from "@/src/api/types";
import { useAuth } from "@/src/auth/AuthContext";
import { Tap } from "@/src/components/Tap";
import { Badge, Button, Card, ErrorState, Loading } from "@/src/components/ui";
import {
  useDeleteJersey,
  useJerseyManage,
  useSetJerseyBlocked,
  useSetJerseyCaptain,
  useSetJerseyOffer,
  useSetJerseysDelivered,
  useSetJerseysOrdered,
} from "@/src/hooks/queries";
import { shareJerseySheet } from "@/src/jerseyExport";
import { jerseyExtras, jerseyTitle } from "@/src/jerseys";
import { colors, font, radius, spacing } from "@/src/theme";

const TABS: { key: JerseyStatus; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "ordered", label: "Ordered" },
  { key: "delivered", label: "Delivered" },
  { key: "all", label: "All" },
];

const PRICE_LABELS = { jersey: "Jersey set", socks: "Socks (pair)", shells: "Shells", shipping: "Shipping (per request)" } as const;
const OFFER_LABELS = { socks: "Socks", socks_black: "Black socks", socks_gold: "Gold socks", shells: "Shells" } as const;

function errText(err: unknown): string {
  return err instanceof ApiError ? err.detail : String((err as Error)?.message ?? err);
}

/** Jersey Order (Equipment Manager, President, Site Director, admins):
 *  everyone's requests, the vendor sheet as .xlsx, and mark-as-ordered. */
export default function JerseyManageScreen() {
  const { me } = useAuth();
  const allowed = !!me?.can_manage_jerseys;
  const [status, setStatus] = useState<JerseyStatus>("open");
  const q = useJerseyManage(status, allowed);
  const mark = useSetJerseysOrdered(status);
  const deliver = useSetJerseysDelivered(status);
  const captain = useSetJerseyCaptain();
  const remove = useDeleteJersey();
  const offerMut = useSetJerseyOffer();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const blockMut = useSetJerseyBlocked();
  const [blockedOpen, setBlockedOpen] = useState(false);
  const [newNumber, setNewNumber] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [priceDraft, setPriceDraft] = useState<Record<"jersey" | "socks" | "shells" | "shipping", string> | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [sharing, setSharing] = useState(false);

  const rows = useMemo(() => q.data?.requests ?? [], [q.data]);
  // Everything on screen starts ticked: download, send, mark them all ordered.
  useEffect(() => setPicked(new Set(rows.map((r) => r.id))), [rows]);

  if (!allowed) return <ErrorState message="Only the Equipment Manager, President, Site Director and admins can see jersey orders." />;
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <ErrorState message="Couldn't load jersey orders." onRetry={() => q.refetch()} />;
  const { counts, offer, prices, blocked_numbers: blocked } = q.data;

  function addBlocked() {
    blockMut.mutate(
      { number: newNumber, message: newMessage },
      {
        onSuccess: () => {
          setNewNumber("");
          setNewMessage("");
        },
        onError: (err) => Alert.alert("Couldn't add it", errText(err)),
      },
    );
  }

  function removeBlocked(number: string) {
    Alert.alert(`Allow #${number} again?`, undefined, [
      { text: "Keep it", style: "cancel" },
      {
        text: "Allow",
        style: "destructive",
        onPress: () =>
          blockMut.mutate({ number, remove: true }, { onError: (err) => Alert.alert("Couldn't remove it", errText(err)) }),
      },
    ]);
  }
  const draft = priceDraft ?? {
    jersey: prices?.jersey ?? "",
    socks: prices?.socks ?? "",
    shells: prices?.shells ?? "",
    shipping: prices?.shipping ?? "",
  };
  const priceChanged =
    !!priceDraft && (["jersey", "socks", "shells", "shipping"] as const).some((k) => priceDraft[k] !== (prices?.[k] ?? ""));

  function savePrices() {
    offerMut.mutate(
      { prices: draft },
      {
        onSuccess: () => {
          setPriceDraft(null);
          q.refetch();
        },
        onError: (err) => Alert.alert("Couldn't save the prices", errText(err)),
      },
    );
  }
  const letters = ["", "C", "A"];

  function confirmDelete(id: number, who: string, number: string) {
    Alert.alert(`Delete ${who}'s order #${number}?`, "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => remove.mutate(id, { onError: (err) => Alert.alert("Couldn't delete", errText(err)) }),
      },
    ]);
  }

  function assign(id: number, letter: string) {
    captain.mutate({ id, letter }, { onError: (err) => Alert.alert("Couldn't save the letter", errText(err)) });
  }
  const ids = rows.filter((r) => picked.has(r.id)).map((r) => r.id);

  function toggle(id: number) {
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function download() {
    setSharing(true);
    try {
      await shareJerseySheet(status);
    } catch (err) {
      Alert.alert("Couldn't download", errText(err));
    } finally {
      setSharing(false);
    }
  }

  function setOrdered(ordered: boolean) {
    const n = ids.length;
    const what = `${n} request${n === 1 ? "" : "s"}`;
    Alert.alert(
      ordered ? `Mark ${what} ordered?` : `Move ${what} back to open?`,
      ordered ? "Players can't change them after this, and they leave the next sheet." : undefined,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: ordered ? "Mark ordered" : "Move back",
          onPress: () => mark.mutate({ ids, ordered }, { onError: (err) => Alert.alert("Couldn't update", errText(err)) }),
        },
      ],
    );
  }

  function setDelivered(delivered: boolean) {
    const n = ids.length;
    const what = `${n} jersey${n === 1 ? "" : "s"}`;
    Alert.alert(
      delivered ? `Mark ${what} delivered?` : `Move ${what} back to ordered?`,
      delivered ? "They move to the Delivered tab." : undefined,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: delivered ? "Mark delivered" : "Move back",
          onPress: () =>
            deliver.mutate({ ids, delivered }, { onError: (err) => Alert.alert("Couldn't update", errText(err)) }),
        },
      ],
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.body}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} tintColor={colors.gold} />}
    >
      {offer ? (
        <Card>
          <Tap
            style={styles.settingsHead}
            onPress={() => setSettingsOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityState={{ expanded: settingsOpen }}
            accessibilityLabel="Order form settings"
          >
            <View style={styles.flex}>
              <Text style={styles.offerTitle}>Order form settings</Text>
              {!settingsOpen ? <Text style={styles.muted}>Socks, shells, colours and prices</Text> : null}
            </View>
            <Ionicons name={settingsOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.gold} />
          </Tap>
          {settingsOpen ? (
            <>
          <Text style={styles.muted}>Jersey, number, name and shoulder patch are always on it. Turn the extras on when you're ordering them.</Text>
          {(["socks", "socks_black", "socks_gold", "shells"] as const).map((k) => (
            <View key={k} style={[styles.offerRow, (k === "socks_black" || k === "socks_gold") && styles.offerSub]}>
              <Text style={styles.offerLabel}>{OFFER_LABELS[k]}</Text>
              <Switch
                value={!!offer[k]}
                disabled={offerMut.isPending}
                onValueChange={(v) =>
                  offerMut.mutate({ [k]: v }, { onError: (err) => Alert.alert("Couldn't save", errText(err)) })
                }
                trackColor={{ true: colors.gold, false: colors.border }}
                thumbColor="#fff"
                accessibilityLabel={`Offer ${OFFER_LABELS[k].toLowerCase()} on the order form`}
              />
            </View>
          ))}
          {prices ? (
            <>
              <Text style={[styles.offerTitle, styles.pricesTitle]}>Prices</Text>
              <Text style={styles.muted}>
                For the cost estimate players see. Leave one blank if you don't know it yet. Socks are per pair.
              </Text>
              {(["jersey", "socks", "shells", "shipping"] as const).map((k) => (
                <View key={k} style={styles.offerRow}>
                  <Text style={styles.offerLabel}>{PRICE_LABELS[k]}</Text>
                  <View style={styles.priceBox}>
                    <Text style={styles.offerLabel}>$</Text>
                    <TextInput
                      style={styles.priceInput}
                      value={draft[k]}
                      onChangeText={(t) => setPriceDraft({ ...draft, [k]: t.replace(/[^0-9.]/g, "") })}
                      placeholder="0.00"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                      accessibilityLabel={`${k} price`}
                    />
                  </View>
                </View>
              ))}
              {priceChanged ? (
                <View style={styles.offerRow}>
                  <Button label={offerMut.isPending ? "Saving…" : "Save prices"} onPress={savePrices} disabled={offerMut.isPending} />
                </View>
              ) : null}
            </>
          ) : null}
            </>
          ) : null}
        </Card>
      ) : null}

      {blocked ? (
        // Numbers that aren't allowed, with their pop-up (owner 2026-12-11).
        <Card>
          <Tap
            style={styles.settingsHead}
            onPress={() => setBlockedOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityState={{ expanded: blockedOpen }}
            accessibilityLabel="Numbers that aren't allowed"
          >
            <View style={styles.flex}>
              <Text style={styles.offerTitle}>Numbers that aren't allowed</Text>
              {!blockedOpen ? (
                <Text style={styles.muted}>{blocked.length ? blocked.map((b) => `#${b.number}`).join(", ") : "None"}</Text>
              ) : null}
            </View>
            <Ionicons name={blockedOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.gold} />
          </Tap>
          {blockedOpen ? (
            <>
              <Text style={styles.muted}>Players who type one of these get its pop-up and pick another number.</Text>
              {blocked.map((b) => (
                <View key={b.number} style={styles.blockedRow}>
                  <Text style={styles.blockedNumber}>#{b.number}</Text>
                  <Text style={[styles.flex, styles.blockedMessage]}>{b.message}</Text>
                  <Tap onPress={() => removeBlocked(b.number)} accessibilityRole="button" accessibilityLabel={`Remove #${b.number}`}>
                    <Text style={styles.blockedRemove}>Remove</Text>
                  </Tap>
                </View>
              ))}
              <View style={styles.blockedAdd}>
                <TextInput
                  style={[styles.priceInput, styles.blockedNumberInput]}
                  value={newNumber}
                  onChangeText={(t) => setNewNumber(t.replace(/\D/g, "").slice(0, 2))}
                  placeholder="0–99"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  maxLength={2}
                  accessibilityLabel="Number that isn't allowed"
                />
                <TextInput
                  style={[styles.priceInput, styles.blockedMessageInput]}
                  value={newMessage}
                  onChangeText={setNewMessage}
                  placeholder="Pop-up message"
                  placeholderTextColor={colors.textMuted}
                  maxLength={200}
                  accessibilityLabel="Pop-up message"
                />
              </View>
              <Text style={styles.muted}>Leave the message blank for "That number isn't available. Pick another number." Adding a number that's already here changes its message.</Text>
              <View style={styles.offerRow}>
                <Button
                  label={blockMut.isPending ? "Saving…" : "Add"}
                  onPress={addBlocked}
                  disabled={!newNumber || blockMut.isPending}
                />
              </View>
            </>
          ) : null}
        </Card>
      ) : null}

      <View style={styles.chips}>
        {TABS.map((t) => {
          const on = status === t.key;
          const n =
            t.key === "open" ? counts.open : t.key === "ordered" ? counts.ordered : t.key === "delivered" ? (counts.delivered ?? 0) : null;
          return (
            <Tap key={t.key} style={[styles.chip, on && styles.chipOn]} onPress={() => setStatus(t.key)}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{n == null ? t.label : `${t.label} (${n})`}</Text>
            </Tap>
          );
        })}
      </View>

      {rows.length === 0 ? (
        <Card>
          <Text style={styles.muted}>
            {status === "open"
              ? "No open orders."
              : status === "ordered"
                ? "Nothing waiting for delivery."
                : status === "delivered"
                  ? "Nothing delivered yet."
                  : "No jersey orders yet."}
          </Text>
        </Card>
      ) : (
        <>
          <Button
            label={sharing ? "Getting the sheet…" : `Download Excel (${rows.length})`}
            onPress={download}
            disabled={sharing}
          />
          <Card>
            {rows.map((r, i) => {
              const on = picked.has(r.id);
              return (
                <Tap
                  key={r.id}
                  feedback="row"
                  style={[styles.row, i > 0 && styles.rowBorder]}
                  onPress={() => toggle(r.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                >
                  <Ionicons name={on ? "checkbox" : "square-outline"} size={22} color={on ? colors.gold : colors.textMuted} />
                  <View style={styles.rowText}>
                    <Text style={styles.name}>{r.name}</Text>
                    <Text style={styles.title}>{jerseyTitle(r)}</Text>
                    {jerseyExtras(r) ? <Text style={styles.muted}>{jerseyExtras(r)}</Text> : null}
                    <View style={styles.captainRow}>
                      {/* No jersey, no captain letter (server 0.44.1). */}
                      {r.jersey_size ? <Text style={styles.muted}>Captain</Text> : null}
                      {(r.jersey_size ? letters : []).map((l) => {
                        const sel = r.captain_letter === l;
                        return (
                          <Tap
                            key={l || "none"}
                            style={[styles.letter, sel && styles.chipOn]}
                            onPress={() => (sel ? undefined : assign(r.id, l))}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: sel }}
                            accessibilityLabel={`${r.name}: ${l ? `captain letter ${l}` : "no captain letter"}`}
                          >
                            <Text style={[styles.chipText, sel && styles.chipTextOn]}>{l || "–"}</Text>
                          </Tap>
                        );
                      })}
                      <View style={styles.flex} />
                      {/* Only while Submitted (owner 2026-12-10). */}
                      {r.can_edit ? (
                        <Tap onPress={() => confirmDelete(r.id, r.name, r.number)} accessibilityRole="button" accessibilityLabel={`Delete ${r.name}'s order`}>
                          <Text style={styles.delete}>Delete</Text>
                        </Tap>
                      ) : null}
                    </View>
                  </View>
                  {status === "all" ? (
                    <Badge
                      text={r.is_delivered ? "DELIVERED" : r.is_ordered ? "ORDERED" : "SUBMITTED"}
                      tone={r.is_delivered ? "good" : r.is_ordered ? "caution" : "white"}
                    />
                  ) : null}
                </Tap>
              );
            })}
          </Card>
          <View style={styles.actions}>
            {status === "open" || status === "all" ? (
              <Button label={`Mark ticked as ordered (${ids.length})`} variant="secondary" onPress={() => setOrdered(true)} disabled={!ids.length || mark.isPending} />
            ) : null}
            {status === "ordered" || status === "all" ? (
              <Button
                label={`Mark ticked as delivered (${ids.length})`}
                variant="secondary"
                onPress={() => setDelivered(true)}
                disabled={!ids.length || deliver.isPending}
              />
            ) : null}
            {status === "delivered" ? (
              <Button
                label={`Move ticked back to ordered (${ids.length})`}
                variant="secondary"
                onPress={() => setDelivered(false)}
                disabled={!ids.length || deliver.isPending}
              />
            ) : null}
            {status !== "open" ? (
              <Button label={`Move ticked back to open (${ids.length})`} variant="secondary" onPress={() => setOrdered(false)} disabled={!ids.length || mark.isPending} />
            ) : null}
          </View>
          <Text style={styles.muted}>Tap C or A to give a player a captain letter. Download the sheet and send it to the vendor, then mark those requests ordered so the next sheet only has new ones. When a jersey is handed out, mark it delivered to move it off the Ordered list.</Text>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  offerTitle: { color: colors.text, fontSize: font.md, fontWeight: "700", marginBottom: spacing.xs },
  offerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.sm },
  offerLabel: { color: colors.text, fontSize: font.base },
  offerSub: { paddingLeft: spacing.lg },
  settingsHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  blockedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  blockedNumber: { color: colors.text, fontSize: font.base, fontWeight: "800", minWidth: 36 },
  blockedMessage: { color: colors.textMuted, fontSize: font.sm },
  blockedRemove: { color: colors.gold, fontSize: font.sm, fontWeight: "700", paddingVertical: spacing.xs },
  blockedAdd: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.xs },
  blockedNumberInput: { minWidth: 64, textAlign: "center" },
  blockedMessageInput: { flex: 1, textAlign: "left" },
  pricesTitle: { marginTop: spacing.lg },
  priceBox: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  priceInput: {
    minWidth: 90,
    color: colors.text,
    fontSize: font.base,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    textAlign: "right",
  },
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.md, gap: spacing.md },
  muted: { color: colors.textMuted, fontSize: font.xs },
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
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, paddingVertical: spacing.sm },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowText: { flex: 1, gap: 2 },
  name: { color: colors.text, fontSize: font.sm, fontWeight: "700" },
  title: { color: colors.text, fontSize: font.sm },
  actions: { gap: spacing.sm },
  flex: { flex: 1 },
  delete: { color: colors.textMuted, fontSize: font.sm, paddingHorizontal: spacing.xs },
  captainRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginTop: spacing.xs },
  letter: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    minWidth: 34,
    alignItems: "center",
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
});
