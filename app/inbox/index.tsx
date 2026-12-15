import { useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Swipeable } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";

import { ApiError } from "@/src/api/client";
import * as api from "@/src/api/endpoints";
import { Tap } from "@/src/components/Tap";
import { ErrorState, Loading } from "@/src/components/ui";
import { formatDateTime } from "@/src/format";
import { useDeleteDmThread, useHome, useInbox } from "@/src/hooks/queries";
import { colors, font, radius, spacing } from "@/src/theme";
import { NameBadge } from "@/src/components/NameBadge";

export default function InboxScreen() {
  const router = useRouter();
  const query = useInbox();
  const home = useHome();
  const del = useDeleteDmThread();
  const [compose, setCompose] = useState(false);
  const convos = query.data?.conversations ?? [];
  const nights = home.data?.nights ?? [];

  function contactDirectors() {
    if (nights.length === 1) {
      router.push(`/inbox/directors/${nights[0].id}` as never);
      return;
    }
    Alert.alert("Contact directors", "Which skate?", [
      ...nights.map((n) => ({
        text: n.name,
        onPress: () => router.push(`/inbox/directors/${n.id}` as never),
      })),
      { text: "Cancel", style: "cancel" as const },
    ]);
  }

  function confirmDelete(who: number | "system", name: string) {
    Alert.alert(
      who === "system" ? "Clear all notifications?" : "Delete conversation?",
      who === "system"
        ? "This clears the OBH notifications from your inbox."
        : `Removes this conversation from your view only — ${name} keeps their copy.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => del.mutate(who) },
      ],
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: "Inbox",
          headerRight: () => (
            <Tap
              onPress={() => setCompose(true)}
              hitSlop={8}
              style={({ pressed }) => [styles.newBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="add" size={16} color={colors.goldText} />
              <Text style={styles.newBtnText}>New</Text>
            </Tap>
          ),
        }}
      />

      <View style={styles.screen}>
        {nights.length > 0 ? (
          <View style={styles.dirRow}>
            <Tap style={styles.dirBtn} onPress={contactDirectors}>
              <Ionicons name="mail" size={32} color={colors.goldText} />
              <Text style={styles.dirBtnText}>Contact Directors</Text>
            </Tap>
            <Text style={styles.dirHint}>
              Reach whoever runs your skate — a private message, not the skate thread.
            </Text>
          </View>
        ) : null}

        {query.isLoading ? (
          <Loading label="Loading…" />
        ) : query.isError ? (
          <ErrorState
            message={query.error instanceof ApiError ? query.error.detail : "Couldn't load."}
            onRetry={() => query.refetch()}
          />
        ) : convos.length === 0 ? (
          <Text style={styles.empty}>No messages yet. Tap “+ New” to start one.</Text>
        ) : (
          <FlatList
            data={convos}
            keyExtractor={(c) => String(c.user_id ?? "system")}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <Swipeable
                overshootRight={false}
                renderRightActions={() => (
                  <Tap
                    feedback="row"
                    style={styles.swipeDelete}
                    onPress={() => confirmDelete(item.user_id ?? "system", item.name)}
                  >
                    <Ionicons name="trash-outline" size={18} color="#fff" />
                    <Text style={styles.swipeDeleteText}>Delete</Text>
                  </Tap>
                )}
              >
              <Tap
                feedback="row"
                style={styles.row}
                onPress={() =>
                  router.push(`/inbox/${item.user_id ?? "system"}` as never)
                }
                onLongPress={() =>
                  confirmDelete(item.user_id ?? "system", item.name)
                }
                delayLongPress={300}
              >
                <View style={styles.avatar}>
                  <Ionicons
                    name={item.is_system ? "notifications" : "person"}
                    size={18}
                    color={colors.textMuted}
                  />
                </View>
                <View style={styles.rowMain}>
                  <View style={styles.nameLine}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <NameBadge userId={item.user_id} small />
                  </View>
                  <Text style={styles.preview} numberOfLines={1}>
                    {item.last_body}
                  </Text>
                </View>
                <View style={styles.rowRight}>
                  <Text style={styles.when}>{formatDateTime(item.last_at)}</Text>
                  {item.unread > 0 ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{item.unread}</Text>
                    </View>
                  ) : null}
                </View>
              </Tap>
              </Swipeable>
            )}
          />
        )}
      </View>

      <ComposeModal
        visible={compose}
        onClose={() => setCompose(false)}
        onPick={(id) => {
          setCompose(false);
          router.push(`/inbox/${id}` as never);
        }}
      />
    </>
  );
}

function ComposeModal({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (id: number) => void;
}) {
  const [q, setQ] = useState("");
  const recipients = useQuery({
    queryKey: ["dm-recipients", q.trim()],
    queryFn: ({ signal }) => api.fetchDmRecipients(q, signal),
    enabled: visible,
    placeholderData: (prev) => prev,
  });

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.modalRoot}>
        <View style={styles.modalHead}>
          <Text style={styles.sheetTitle}>New message</Text>
          <Tap feedback="icon" onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={colors.textMuted} />
          </Tap>
        </View>
        <View style={styles.searchRow}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            style={styles.search}
            placeholder="Search players by name"
            placeholderTextColor={colors.textMuted}
            value={q}
            onChangeText={setQ}
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
          />
        </View>
        <FlatList
          data={recipients.data?.players ?? []}
          keyExtractor={(p) => String(p.id)}
          style={styles.recipientList}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Tap feedback="row" style={styles.recipientRow} onPress={() => onPick(item.id)}>
              <Text style={styles.recipientName}>{item.name}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </Tap>
          )}
          ListEmptyComponent={
            recipients.isLoading ? (
              <Text style={styles.empty}>Loading…</Text>
            ) : (
              <Text style={styles.empty}>No players match “{q.trim()}”.</Text>
            )
          }
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  nameLine: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  screen: { flex: 1, backgroundColor: colors.bg },
  empty: { color: colors.textMuted, textAlign: "center", padding: spacing.xl },
  list: { padding: spacing.md },
  dirRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dirBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xs,
    backgroundColor: colors.gold,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  dirBtnText: { color: colors.goldText, fontSize: font.sm, fontWeight: "700" },
  dirHint: { color: colors.textMuted, fontSize: font.xs },
  swipeDelete: {
    backgroundColor: colors.red,
    justifyContent: "center",
    alignItems: "center",
    width: 88,
    gap: 2,
  },
  swipeDeleteText: { color: "#fff", fontSize: font.xs, fontWeight: "700" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  rowMain: { flex: 1, gap: 2 },
  name: { color: colors.text, fontSize: font.base, fontWeight: "700" },
  preview: { color: colors.textMuted, fontSize: font.sm },
  rowRight: { alignItems: "flex-end", gap: 4 },
  when: { color: colors.textMuted, fontSize: font.xs },
  badge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.red,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },

  newBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    height: 32,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 16,
    backgroundColor: colors.gold,
  },
  newBtnText: { color: colors.goldText, fontSize: 15, fontWeight: "700" },

  modalRoot: { flex: 1, backgroundColor: colors.bg },
  modalHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sheetTitle: { color: colors.text, fontSize: font.md, fontWeight: "800" },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    margin: spacing.lg,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.cardRaised,
  },
  search: { flex: 1, color: colors.text, paddingVertical: spacing.md, fontSize: 15 },
  recipientList: { flex: 1 },
  recipientRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  recipientName: { color: colors.text, fontSize: font.base },
});
