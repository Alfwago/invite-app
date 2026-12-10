import { Alert, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import { ApiError } from "@/src/api/client";
import type { JerseyRequest } from "@/src/api/types";
import { KeyboardAwareScrollView } from "@/src/components/KeyboardAwareScrollView";
import { Tap } from "@/src/components/Tap";
import { Badge, Button, Card, ErrorState, Loading } from "@/src/components/ui";
import { useJerseyActions, useJerseys } from "@/src/hooks/queries";
import { jerseyExtras, jerseyTitle } from "@/src/jerseys";
import { colors, font, spacing } from "@/src/theme";

function errText(err: unknown): string {
  return err instanceof ApiError ? err.detail : String((err as Error)?.message ?? err);
}

/** Jerseys (1.9.0 build 44, Amy 2026-12-10): Request a Jersey, the
 *  Equipment Manager's page (managers only), and your requests with their
 *  status. The form is its own screen (app/jerseys/new.tsx). */
export default function JerseysScreen() {
  const router = useRouter();
  const q = useJerseys();
  const { remove } = useJerseyActions();

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <ErrorState message="Couldn't load your jersey requests." onRetry={() => q.refetch()} />;
  const { requests, can_manage } = q.data;

  function confirmDelete(r: JerseyRequest) {
    Alert.alert("Delete this request?", jerseyTitle(r), [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => remove.mutate(r.id, { onError: (err) => Alert.alert("Couldn't delete", errText(err)) }),
      },
    ]);
  }

  return (
    <KeyboardAwareScrollView style={styles.screen} contentContainerStyle={styles.body}>
      <Text style={styles.intro}>
        Request a jersey and it goes to the Equipment Manager for the next order. Your requests and where they're at
        are below.
      </Text>
      <Button label="Request a Jersey" onPress={() => router.push("/jerseys/new" as never)} />
      {can_manage ? (
        <Button label="Equipment Manager" variant="secondary" onPress={() => router.push("/jerseys/manage" as never)} />
      ) : null}

      <Card>
        <Text style={styles.title}>Your requests</Text>
        {requests.length === 0 ? (
          <Text style={styles.muted}>
            You haven't requested a jersey yet. Tap Request a Jersey to pick your size, number and name. You can change
            it until it's ordered.
          </Text>
        ) : null}
        {requests.map((r, i) => (
          <View key={r.id} style={[styles.row, i > 0 && styles.rowBorder]}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{jerseyTitle(r)}</Text>
              {jerseyExtras(r) ? <Text style={styles.muted}>{jerseyExtras(r)}</Text> : null}
              {r.estimate ? <Text style={styles.muted}>Estimated cost: ${r.estimate}</Text> : null}
              <View style={styles.badge}>
                <Badge
                  text={r.is_delivered ? "DELIVERED" : r.is_ordered ? "ORDERED" : "SUBMITTED"}
                  tone={r.is_delivered ? "good" : r.is_ordered ? "caution" : "white"}
                />
              </View>
              {!r.can_edit ? (
                <Text style={styles.muted}>Ordered. Contact the Equipment Manager to change it.</Text>
              ) : null}
            </View>
            {r.can_edit ? (
              <View style={styles.rowActions}>
                <Tap
                  onPress={() => router.push(`/jerseys/new?id=${r.id}` as never)}
                  accessibilityLabel="Change this request"
                >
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
  intro: { color: colors.textMuted, fontSize: font.sm },
  title: { color: colors.text, fontSize: font.base, fontWeight: "800", marginBottom: spacing.xs },
  muted: { color: colors.textMuted, fontSize: font.xs },
  row: { flexDirection: "row", gap: spacing.sm, paddingVertical: spacing.sm },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { color: colors.text, fontSize: font.sm, fontWeight: "700" },
  badge: { flexDirection: "row", marginTop: spacing.xs },
  rowActions: { gap: spacing.sm, alignItems: "flex-end" },
  link: { color: colors.gold, fontSize: font.sm, fontWeight: "700" },
  delete: { color: colors.textMuted, fontSize: font.sm },
});
