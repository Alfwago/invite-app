import { useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { pickQuality } from "@/src/imageUpload";
import { Ionicons } from "@expo/vector-icons";
import { useHeaderHeight } from "@react-navigation/elements";

import { ApiError } from "@/src/api/client";
import * as api from "@/src/api/endpoints";
import type { BoardId, ChatMessage, EmojiGroup, ReplyQuote } from "@/src/api/types";
import { BenderMark } from "@/src/components/Bender";
import { Tap } from "@/src/components/Tap";
import { ErrorState, Loading } from "@/src/components/ui";
import { LinkText } from "@/src/components/LinkText";
import { ImageViewer } from "@/src/components/chat/ImageViewer";
import { WhoReacted, type WhoReactedFor } from "@/src/components/chat/WhoReacted";
import { colors, font, radius, spacing } from "@/src/theme";
import { NameBadge } from "@/src/components/NameBadge";

const MENTION_TRIGGER = /(?:^|\s)@([\p{L}\p{N}'’.\- ]{0,40})$/u;

const GAP_MS = 60 * 60 * 1000; // show a time header when the break is > 1h

function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}
function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (sameDay(d, today)) return "Today";
  if (sameDay(d, y)) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

export interface ChatThreadProps {
  messages: ChatMessage[];
  reactionChoices: string[];
  emojiGroups: EmojiGroup[];
  loading?: boolean;
  error?: boolean;
  errorMessage?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
  onRetry?: () => void;
  sending?: boolean;
  emptyLabel?: string;
  placeholder?: string;
  /** Rendered just above the composer row (e.g. an "email the group" toggle). */
  accessory?: ReactNode;
  /** Board id (or null for the main board) to enable @mentions. Omit to disable
   *  (e.g. per-event threads). */
  mentionBoard?: BoardId;
  /** Offer Reply in the message menu (boards on server 0.41.0+). The reply's
   *  target id is passed to onSend. */
  canReply?: boolean;
  onSend: (
    body: string,
    imageUri?: string,
    mentionIds?: number[],
    replyTo?: number,
  ) => Promise<unknown>;
  onEdit: (id: number, body: string, imageUri?: string, mentionIds?: number[]) => Promise<unknown>;
  onDelete: (id: number) => void;
  onReact: (id: number, emoji: string) => void;
}

export function ChatThread({
  messages,
  reactionChoices,
  emojiGroups,
  loading,
  error,
  errorMessage,
  refreshing,
  onRefresh,
  onRetry,
  sending,
  emptyLabel = "No messages",
  placeholder = "Message…",
  accessory,
  mentionBoard,
  canReply,
  onSend,
  onEdit,
  onDelete,
  onReact,
}: ChatThreadProps) {
  const [draft, setDraft] = useState("");
  const [imageUri, setImageUri] = useState<string | undefined>();
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [sheetFor, setSheetFor] = useState<ChatMessage | null>(null);
  // Replies (1.8.2 / server 0.41.0, owner 2026-11-17: "like iOS text
  // messages"): the post being answered, shown above the composer.
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  // A quote tapped: its original briefly outlined after the scroll.
  const [flashId, setFlashId] = useState<number | null>(null);
  const inputRef = useRef<TextInput>(null);
  // The photo open full screen (1.8.1). Its viewer stays mounted beside the
  // message menu and only toggles visible, like the menu: a viewer mounted
  // on tap (in the row, or here) never appeared.
  const [viewing, setViewing] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Who reacted (owner 2026-12-12): a held reaction pill.
  const [whoFor, setWhoFor] = useState<WhoReactedFor>(null);
  const [picks, setPicks] = useState<{ id: number; name: string }[]>([]);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const headerHeight = useHeaderHeight();

  const mentionsOn = mentionBoard !== undefined;
  const mentionTerm =
    mentionsOn ? (draft.match(MENTION_TRIGGER)?.[1] ?? null) : null;
  const suggestQuery = useQuery({
    queryKey: ["mentionable", mentionBoard ?? "main", mentionTerm ?? ""],
    queryFn: ({ signal }) =>
      api.fetchMentionable(mentionBoard ?? null, mentionTerm ?? "", signal),
    enabled: mentionsOn && mentionTerm !== null,
  });
  const suggestions = mentionTerm !== null ? suggestQuery.data?.players ?? [] : [];

  function applyMention(p: { id: number; name: string }) {
    setDraft((d) => d.replace(MENTION_TRIGGER, (whole) => {
      const lead = whole.startsWith("@") ? "" : whole[0];
      return `${lead}@${p.name} `;
    }));
    setPicks((prev) => (prev.some((x) => x.id === p.id) ? prev : [...prev, p]));
  }

  function currentMentionIds(text: string): number[] {
    return picks.filter((p) => text.includes(`@${p.name}`)).map((p) => p.id);
  }

  async function pickImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow photo access to attach a picture.");
      return;
    }
    // Full quality: the original file, so a GIF stays animated (src/imageUpload.ts).
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: pickQuality(Platform.OS) });
    if (!res.canceled) setImageUri(res.assets[0].uri);
  }

  function resetComposer() {
    setDraft("");
    setImageUri(undefined);
    setEditing(null);
    setReplyingTo(null);
  }

  async function send() {
    const text = draft.trim();
    if (!text && !imageUri) return;
    const mentionIds = mentionsOn ? currentMentionIds(text) : undefined;
    try {
      if (editing) {
        await onEdit(editing.id, text, imageUri, mentionIds);
      } else {
        await onSend(text, imageUri, mentionIds, replyingTo?.id);
        listRef.current?.scrollToOffset({ offset: 0, animated: true });
      }
      resetComposer();
      setPicks([]);
    } catch (e) {
      Alert.alert("Couldn't send", e instanceof ApiError ? e.detail : "Try again.");
    }
  }

  function closeSheet() {
    setSheetFor(null);
    setPickerOpen(false);
  }
  function startReply(msg: ChatMessage) {
    if (editing) resetComposer(); // the edit's text isn't a reply
    setReplyingTo(msg);
    closeSheet();
    // After the menu's fade-out, or the focus is lost with the modal.
    setTimeout(() => inputRef.current?.focus(), 350);
  }
  function jumpTo(id: number) {
    const index = messages.findIndex((m) => m.id === id);
    if (index < 0) return; // older than what's loaded
    listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
    setFlashId(id);
    setTimeout(() => setFlashId((cur) => (cur === id ? null : cur)), 1500);
  }
  function startEdit(msg: ChatMessage) {
    setReplyingTo(null);
    setEditing(msg);
    setDraft(msg.body);
    setImageUri(undefined);
    setPicks(msg.mentions ?? []);
    closeSheet();
  }
  function confirmDelete(msg: ChatMessage) {
    closeSheet();
    Alert.alert("Delete message?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => onDelete(msg.id) },
    ]);
  }

  const disabled = (!draft.trim() && !imageUri) || sending;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={headerHeight}
    >
      {loading ? (
        <Loading label="Loading messages…" />
      ) : error ? (
        <ErrorState message={errorMessage ?? "Couldn't load messages."} onRetry={onRetry} />
      ) : messages.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>{emptyLabel}</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          data={messages}
          inverted
          keyExtractor={(m) => String(m.id)}
          keyboardShouldPersistTaps="handled"
          onScrollToIndexFailed={(info) => {
            // Rows have different heights: get near it, then try again.
            listRef.current?.scrollToOffset({
              offset: info.averageItemLength * info.index,
              animated: true,
            });
            setTimeout(
              () =>
                listRef.current?.scrollToIndex({
                  index: info.index,
                  animated: true,
                  viewPosition: 0.5,
                }),
              250,
            );
          }}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={!!refreshing}
                onRefresh={onRefresh}
                tintColor={colors.gold}
              />
            ) : undefined
          }
          renderItem={({ item, index }) => {
            const older = messages[index + 1]; // inverted: next index is older
            const showAuthor = !item.mine && older?.author_id !== item.author_id;
            const showTimeHeader =
              !older ||
              new Date(item.created_at).getTime() - new Date(older.created_at).getTime() > GAP_MS;
            return (
              <View>
                {showTimeHeader ? (
                  <Text style={styles.timeHeader}>
                    {dayLabel(item.created_at)} · {clockTime(item.created_at)}
                  </Text>
                ) : null}
                <MessageRow
                  msg={item}
                  showAuthor={showAuthor}
                  onLongPress={() => setSheetFor(item)}
                  onOpenImage={setViewing}
                  onToggleReaction={(emoji) => onReact(item.id, emoji)}
                  onWhoReacted={(emoji) => setWhoFor({ reactions: item.reactions, emoji })}
                  onQuotePress={jumpTo}
                  flash={flashId === item.id}
                />
              </View>
            );
          }}
        />
      )}

      {editing ? (
        <View style={styles.editBanner}>
          <Ionicons name="pencil" size={14} color={colors.gold} />
          <Text style={styles.editBannerText}>Editing message</Text>
          <Tap feedback="icon" onPress={resetComposer} hitSlop={8}>
            <Text style={styles.editCancel}>Cancel</Text>
          </Tap>
        </View>
      ) : null}

      {replyingTo && !editing ? (
        <View style={styles.replyBanner}>
          <Ionicons name="arrow-undo" size={14} color={colors.gold} />
          <View style={styles.replyBannerText}>
            <Text style={styles.replyBannerLabel} numberOfLines={1}>
              Replying to <Text style={styles.replyBannerName}>{replyingTo.author_name}</Text>
            </Text>
            <Text style={styles.replyBannerBody} numberOfLines={1}>
              {replyingTo.body || "📷 Photo"}
            </Text>
          </View>
          <Tap
            feedback="icon"
            onPress={() => setReplyingTo(null)}
            hitSlop={8}
            accessibilityLabel="Cancel reply"
          >
            <Ionicons name="close" size={18} color={colors.textMuted} />
          </Tap>
        </View>
      ) : null}

      {imageUri ? (
        <View style={styles.previewRow}>
          <Image source={{ uri: imageUri }} style={styles.preview} />
          <Tap feedback="icon" onPress={() => setImageUri(undefined)} hitSlop={8}>
            <Text style={styles.removePhoto}>Remove</Text>
          </Tap>
        </View>
      ) : null}

      {!editing ? accessory : null}

      {mentionTerm !== null && suggestions.length > 0 ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={styles.mentionBar}
          contentContainerStyle={styles.mentionBarInner}
        >
          {suggestions.map((p) => (
            <Tap feedback="row" key={p.id} style={styles.mentionOpt} onPress={() => applyMention(p)}>
              <Text style={styles.mentionOptText}>{p.name}</Text>
            </Tap>
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.composer}>
        <Tap onPress={pickImage} style={styles.iconBtn} hitSlop={6}>
          <Ionicons name="image-outline" size={24} color={colors.textMuted} />
        </Tap>
        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholder={editing ? "Edit message…" : placeholder}
          placeholderTextColor={colors.textMuted}
          value={draft}
          onChangeText={setDraft}
          multiline
        />
        <Tap
          onPress={send}
          disabled={disabled}
          style={[styles.sendBtn, disabled && styles.sendBtnOff]}
        >
          <Ionicons name={editing ? "checkmark" : "arrow-up"} size={20} color={colors.goldText} />
        </Tap>
      </View>

      <Modal visible={!!sheetFor} transparent animationType="fade" onRequestClose={closeSheet}>
        <Tap feedback="none" style={styles.sheetBackdrop} onPress={closeSheet}>
          <Tap feedback="none" style={styles.sheet} onPress={() => {}}>
            {pickerOpen ? (
              <>
                <View style={styles.pickerHead}>
                  <Tap feedback="icon" onPress={() => setPickerOpen(false)} hitSlop={8}>
                    <Ionicons name="chevron-back" size={22} color={colors.text} />
                  </Tap>
                  <Text style={styles.pickerTitle}>Pick a reaction</Text>
                  <View style={{ width: 22 }} />
                </View>
                <ScrollView style={styles.pickerScroll}>
                  {emojiGroups.map((g) => (
                    <View key={g.title}>
                      <Text style={styles.pickerGroup}>{g.title}</Text>
                      <View style={styles.pickerGrid}>
                        {g.emoji.map((emoji) => (
                          <Tap
                            key={emoji}
                            onPress={() => {
                              if (sheetFor) onReact(sheetFor.id, emoji);
                              closeSheet();
                            }}
                            style={styles.pickerCell}
                          >
                            <Text style={styles.pickerEmoji}>{emoji}</Text>
                          </Tap>
                        ))}
                      </View>
                    </View>
                  ))}
                </ScrollView>
              </>
            ) : (
              <>
                <View style={styles.reactRow}>
                  {reactionChoices.map((emoji) => {
                    const on = sheetFor?.reactions.some((r) => r.emoji === emoji && r.mine);
                    return (
                      <Tap
                        key={emoji}
                        onPress={() => {
                          if (sheetFor) onReact(sheetFor.id, emoji);
                          closeSheet();
                        }}
                        style={[styles.reactBig, on && styles.reactBigOn]}
                      >
                        <Text style={styles.reactBigText}>{emoji}</Text>
                      </Tap>
                    );
                  })}
                  <Tap
                    onPress={() => setPickerOpen(true)}
                    style={[styles.reactBig, styles.reactPlus]}
                  >
                    <Ionicons name="add" size={24} color={colors.text} />
                  </Tap>
                </View>
                {canReply && sheetFor ? (
                  <SheetButton icon="arrow-undo" label="Reply" onPress={() => startReply(sheetFor)} />
                ) : null}
                {sheetFor?.can_edit ? (
                  <SheetButton icon="pencil" label="Edit" onPress={() => sheetFor && startEdit(sheetFor)} />
                ) : null}
                {sheetFor?.body ? (
                  <SheetButton icon="copy-outline" label="Copy text" onPress={closeSheet} />
                ) : null}
                {sheetFor?.can_delete ? (
                  <SheetButton
                    icon="trash-outline"
                    label="Delete"
                    danger
                    onPress={() => sheetFor && confirmDelete(sheetFor)}
                  />
                ) : null}
              </>
            )}
          </Tap>
        </Tap>
      </Modal>
      <ImageViewer uri={viewing} onClose={() => setViewing(null)} />
      <WhoReacted value={whoFor} onClose={() => setWhoFor(null)} />
    </KeyboardAvoidingView>
  );
}

function MessageRow({
  msg,
  showAuthor,
  onLongPress,
  onOpenImage,
  onToggleReaction,
  onWhoReacted,
  onQuotePress,
  flash,
}: {
  msg: ChatMessage;
  showAuthor: boolean;
  onLongPress: () => void;
  onOpenImage: (uri: string) => void;
  onToggleReaction: (emoji: string) => void;
  onWhoReacted: (emoji: string) => void;
  onQuotePress: (id: number) => void;
  flash: boolean;
}) {
  const mine = msg.mine;
  return (
    <View style={[styles.row, mine ? styles.rowMine : styles.rowTheirs]}>
      <View style={styles.rowInner}>
        {showAuthor ? (
          <View style={styles.authorLine}>
            <Text style={styles.author}>{msg.author_name}</Text>
            <NameBadge userId={msg.author_id} small />
            <BenderMark color={msg.author_bender_color} small />
            {msg.author_is_director ? (
              <Ionicons name="star" size={11} color={colors.gold} />
            ) : null}
          </View>
        ) : null}

        <Tap
          feedback="row"
          onLongPress={onLongPress}
          delayLongPress={250}
          style={[
            styles.bubble,
            mine ? styles.bubbleMine : styles.bubbleTheirs,
            flash && styles.bubbleFlash,
          ]}
        >
          {msg.reply_to ? (
            <Quote
              quote={msg.reply_to}
              mine={mine}
              onPress={onQuotePress}
              onLongPress={onLongPress}
            />
          ) : null}
          {msg.image_url ? (
            // Tap the photo to see it full screen; a long press still opens
            // the message's menu (1.8.1).
            <Tap
              feedback="none"
              onPress={() => msg.image_url && onOpenImage(msg.image_url)}
              onLongPress={onLongPress}
              delayLongPress={250}
              accessibilityRole="imagebutton"
              accessibilityLabel="Photo. Tap to view full screen"
            >
              <Image source={{ uri: msg.image_url }} style={styles.image} resizeMode="cover" />
            </Tap>
          ) : null}
          {msg.body ? (
            <LinkText
              style={[styles.body, mine && styles.bodyMine]}
              linkStyle={mine ? styles.linkMine : undefined}
              mentions={(msg.mentions ?? []).map((x) => x.name)}
            >
              {msg.body}
            </LinkText>
          ) : null}
        </Tap>

        {msg.reactions.length > 0 ? (
          <View style={[styles.reactions, mine && styles.reactionsMine]}>
            {msg.reactions.map((r) => (
              <Tap
                key={r.emoji}
                onPress={() => onToggleReaction(r.emoji)}
                onLongPress={() => onWhoReacted(r.emoji)}
                delayLongPress={300}
                accessibilityLabel={`${r.emoji} ${r.count}`}
                accessibilityHint="Tap to react. Touch and hold to see who reacted."
                style={[styles.reactPill, r.mine && styles.reactPillOn]}
              >
                <Text style={styles.reactPillText}>
                  {r.emoji} {r.count}
                </Text>
              </Tap>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The post a reply answers, inside the reply's bubble. Tap to scroll to it. */
function Quote({
  quote,
  mine,
  onPress,
  onLongPress,
}: {
  quote: ReplyQuote;
  mine: boolean;
  onPress: (id: number) => void;
  onLongPress: () => void;
}) {
  if (quote.deleted || quote.id == null) {
    return (
      <View style={[styles.quote, mine && styles.quoteMine]}>
        <Text style={[styles.quoteGone, mine && styles.quoteTextMine]}>Original message deleted</Text>
      </View>
    );
  }
  const id = quote.id;
  return (
    <Tap
      feedback="none"
      onPress={() => onPress(id)}
      onLongPress={onLongPress}
      delayLongPress={250}
      style={[styles.quote, mine && styles.quoteMine]}
      accessibilityLabel={`Reply to ${quote.author_name}. Tap to see the message`}
    >
      <Text style={[styles.quoteAuthor, mine && styles.quoteTextMine]} numberOfLines={1}>
        {quote.author_name}
      </Text>
      <Text style={[styles.quoteBody, mine && styles.quoteTextMine]} numberOfLines={2}>
        {quote.body || (quote.has_image ? "📷 Photo" : "")}
      </Text>
    </Tap>
  );
}

function SheetButton({
  icon,
  label,
  danger,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Tap onPress={onPress} style={styles.sheetBtn}>
      <Ionicons name={icon} size={18} color={danger ? colors.red : colors.text} />
      <Text style={[styles.sheetBtnText, danger && { color: colors.red }]}>{label}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: {
    color: colors.textMuted,
    fontSize: font.base,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: spacing.xl,
  },

  list: { flex: 1 },
  listContent: { padding: spacing.md, gap: 2 },
  timeHeader: {
    alignSelf: "center",
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "600",
    marginVertical: spacing.md,
  },

  row: { flexDirection: "row", marginVertical: 1 },
  rowMine: { justifyContent: "flex-end" },
  rowTheirs: { justifyContent: "flex-start" },
  rowInner: { maxWidth: "82%" },
  authorLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginLeft: spacing.md,
    marginBottom: 2,
    marginTop: spacing.xs,
  },
  author: { color: colors.textMuted, fontSize: font.xs, fontWeight: "700" },

  bubble: {
    borderRadius: 18,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    overflow: "hidden",
  },
  bubbleTheirs: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderTopLeftRadius: 6,
  },
  bubbleMine: { backgroundColor: colors.gold, borderTopRightRadius: 6 },
  bubbleFlash: { borderColor: colors.text, borderWidth: 2 },
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: colors.gold,
    backgroundColor: colors.cardRaised,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginBottom: 6,
  },
  quoteMine: { borderLeftColor: colors.goldText, backgroundColor: "rgba(0,0,0,0.12)" },
  quoteAuthor: { color: colors.text, fontSize: 12, fontWeight: "700" },
  quoteBody: { color: colors.textMuted, fontSize: 13, lineHeight: 17 },
  quoteGone: { color: colors.textMuted, fontSize: 12, fontStyle: "italic" },
  quoteTextMine: { color: colors.goldText },
  body: { color: colors.text, fontSize: 15, lineHeight: 20 },
  bodyMine: { color: colors.goldText },
  linkMine: { color: colors.goldText, textDecorationLine: "underline", fontWeight: "700" },
  image: {
    width: 220,
    height: 220,
    borderRadius: 12,
    marginBottom: 4,
    backgroundColor: colors.cardRaised,
  },

  reactions: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 3, marginLeft: spacing.sm },
  reactionsMine: { justifyContent: "flex-end", marginRight: spacing.sm, marginLeft: 0 },
  reactPill: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingVertical: 2,
    paddingHorizontal: 7,
  },
  reactPillOn: { borderColor: colors.gold, backgroundColor: colors.goldDim },
  reactPillText: { color: colors.text, fontSize: 12, fontWeight: "600" },

  editBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopColor: colors.border,
    borderTopWidth: 1,
  },
  editBannerText: { color: colors.textMuted, fontSize: 13, flex: 1 },
  editCancel: { color: colors.gold, fontWeight: "700", fontSize: 13 },
  replyBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopColor: colors.border,
    borderTopWidth: 1,
  },
  replyBannerText: { flex: 1, borderLeftWidth: 3, borderLeftColor: colors.gold, paddingLeft: spacing.sm },
  replyBannerLabel: { color: colors.textMuted, fontSize: 12 },
  replyBannerName: { color: colors.text, fontWeight: "700" },
  replyBannerBody: { color: colors.textMuted, fontSize: 13 },

  mentionBar: {
    maxHeight: 132,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  mentionBarInner: { paddingVertical: 4 },
  mentionOpt: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  mentionOptText: { color: colors.text, fontSize: font.sm },

  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  preview: { width: 52, height: 52, borderRadius: radius.sm },
  removePhoto: { color: colors.red, fontSize: 13 },

  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    padding: spacing.md,
    borderTopColor: colors.border,
    borderTopWidth: 1,
  },
  iconBtn: { paddingVertical: spacing.sm, alignItems: "center", justifyContent: "center" },
  input: {
    flex: 1,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    color: colors.text,
    maxHeight: 120,
    fontSize: 15,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnOff: { opacity: 0.4 },

  sheetBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderColor: colors.border,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  reactRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  reactBig: {
    padding: spacing.sm,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  reactBigOn: { backgroundColor: colors.goldDim },
  reactBigText: { fontSize: 26 },
  reactPlus: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardRaised,
    width: 40,
    height: 40,
  },
  pickerHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  pickerTitle: { color: colors.text, fontWeight: "800", fontSize: font.base },
  pickerScroll: { maxHeight: 320 },
  pickerGroup: {
    color: colors.textMuted,
    fontSize: font.xs,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  pickerGrid: { flexDirection: "row", flexWrap: "wrap" },
  pickerCell: { width: "12.5%", alignItems: "center", paddingVertical: 6 },
  pickerEmoji: { fontSize: 24 },
  sheetBtn: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  sheetBtnText: { color: colors.text, fontSize: 15, fontWeight: "600" },
});
