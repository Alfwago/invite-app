import { useEffect, useState } from "react";
import { AppState, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Stack, useRootNavigationState, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";

import { boardPushRoute } from "@/src/boardPush";
import { retryDelay, shouldRetry } from "@/src/api/retryPolicy";
import { allowedWhilePending, pendingReason } from "@/src/pendingAccount";
import { AuthProvider, useAuth } from "@/src/auth/AuthContext";
import { BottomBar } from "@/src/components/BottomBar";
import { NavHeader } from "@/src/components/NavHeader";
import { ToastHost, ToastProvider, useToast } from "@/src/components/Toast";
import { Loading } from "@/src/components/ui";
import { keys, useAppVersion } from "@/src/hooks/queries";
import { useSkateCard } from "@/src/hooks/useSkateCard";
import { useWatchConnectivity } from "@/src/hooks/useWatchConnectivity";
import { loadHapticsPref } from "@/src/hapticsSetting";
import { handlePromotionResponse } from "@/src/promotion";
import { clearHandledResponse, promotionDeps, registerPromotionCategory } from "@/src/promotionNative";
import { configureAndroidChannels, pushSupported } from "@/src/push";
import { colors } from "@/src/theme";

// No retries on 401/403/404 and other 4xx (a 401 signs the app out — see
// AuthContext); network errors and 5xx retry twice with backoff. See
// src/api/retryPolicy.ts.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry, retryDelay: (n) => retryDelay(n), staleTime: 15_000, refetchOnWindowFocus: true },
  },
});

// React Query's built-in focus tracking only understands the web's
// visibility/focus events, so `refetchOnWindowFocus` never fires in a native
// app on its own. Wire it to React Native's AppState so stale queries refetch
// whenever the app comes back to the foreground.
focusManager.setEventListener((handleFocus) => {
  const sub = AppState.addEventListener("change", (state) => {
    handleFocus(state === "active");
  });
  return () => sub.remove();
});

// "Vibration on tap" is a per-device setting; read it before the first tap.
void loadHapticsPref();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SafeAreaProvider>
            <ToastProvider>
              <StatusBar style="light" />
              <RootNavigator />
            </ToastProvider>
          </SafeAreaProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

type PushData = {
  eventId?: number | string;
  kind?: string;
  type?: string;
  action?: string;
  pollId?: number | string;
  from?: number | string;
  entryId?: number | string;
  reportId?: number | string;
  to?: string;
  board?: number | string | null;
} | null;

type PushResponse = {
  actionIdentifier: string;
  notification: { request: { identifier: string; content: { data: unknown } } };
};

/** Where a tapped push leads, or null for a push with nowhere to go. */
function pushRoute(data: unknown): string | null {
  const d = data as PushData;
  if (d?.type === "poll" && d.pollId != null) return `/polls/${d.pollId}`;
  if (d?.type === "shame_box") return d.entryId != null ? `/shame-box/${d.entryId}` : "/shame-box";
  // Bender Reports (server 0.43.0): a new one for the director, or a
  // rejected one back to the reporter.
  if (d?.type === "bender_report") return d.to === "reporter" ? "/shame-box/report" : "/shame-box/approvals";
  // A jersey request moved to Ordered / Delivered (server 0.44.3).
  if (d?.type === "jersey") return "/jerseys";
  if (d?.kind === "board") return boardPushRoute(d.board);
  if (d?.kind === "dm") return d.from != null ? `/inbox/${d.from}` : "/inbox";
  if (d?.eventId != null) return `/event/${d.eventId}`;
  return null;
}

/**
 * Tapping a push opens what it's about; a push that lands while the app is
 * open refreshes the caches it touches so the UI updates without a manual pull.
 *
 * The screen it opens waits until sign-in has loaded and the Stack is
 * mounted. A tap that launches the app arrives while RootNavigator still
 * shows "Starting up…"; pushing then made React Navigation loop ("Maximum
 * update depth exceeded") and expo-updates crashed the app (1.8.0 build 35,
 * 2026-11-02).
 */
function useNotificationHandling() {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { ready, token } = useAuth();
  const navKey = useRootNavigationState()?.key;
  const navReady = ready && token != null && navKey != null;
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    if (!navReady || pending == null) return;
    setPending(null);
    router.push(pending as never);
  }, [navReady, pending, router]);

  useEffect(() => {
    // expo-notifications isn't available on web or in Expo Go (SDK 53+).
    if (!pushSupported) return;
    const Notifications = require("expo-notifications");

    // Make sure the Android channels exist before any notification lands,
    // and the promotion push's Confirm / Can't make it buttons (1.7.1).
    configureAndroidChannels();
    void registerPromotionCategory();

    function open(data: unknown) {
      const route = pushRoute(data);
      if (route != null) setPending(route);
    }

    /** Refresh the queries a foreground push affects. */
    function refresh(data: unknown) {
      const d = data as PushData;
      qc.invalidateQueries({ queryKey: keys.home });
      if (d?.kind === "dm") {
        qc.invalidateQueries({ queryKey: keys.inbox });
        if (d.from != null) qc.invalidateQueries({ queryKey: keys.dmThread(Number(d.from)) });
      }
      if (d?.kind === "board") {
        qc.invalidateQueries({ queryKey: keys.boards });
        // Every board's posts ("messages" prefix): the open one reloads now.
        qc.invalidateQueries({ queryKey: ["messages"] });
      }
      if (d?.type === "shame_box") qc.invalidateQueries({ queryKey: keys.shameBox });
      if (d?.type === "bender_report") qc.invalidateQueries({ queryKey: ["shame-box", "reports"] });
      if (d?.type === "jersey") qc.invalidateQueries({ queryKey: keys.jerseys });
      if (d?.eventId != null) {
        qc.invalidateQueries({ queryKey: keys.event(d.eventId) });
        qc.invalidateQueries({ queryKey: ["events"] });
      }
    }

    /** A tap on a notification or one of its buttons. A waitlist promotion's
     *  "Confirm" confirms with the saved login (src/promotion.ts); anything
     *  else just opens what the push is about. */
    async function respond(r: PushResponse) {
      const data = r.notification.request.content.data;
      const outcome = await handlePromotionResponse(
        {
          actionIdentifier: r.actionIdentifier,
          notificationId: r.notification.request.identifier,
          data: data as PushData,
        },
        promotionDeps,
      );
      if (outcome === "ignored") {
        open(data);
        return;
      }
      if (outcome === "duplicate") return;
      void clearHandledResponse();
      if (outcome === "confirmed") toast.show("You're confirmed. See you there!", "success");
      refresh(data);
      open(data); // the skate — its card shows what's left to answer, if anything
    }

    Notifications.getLastNotificationResponseAsync().then((response: unknown) => {
      const r = response as PushResponse | null;
      if (r) void respond(r);
    });

    const tapSub = Notifications.addNotificationResponseReceivedListener((response: PushResponse) => {
      void respond(response);
    });
    const recvSub = Notifications.addNotificationReceivedListener(
      (notification: { request: { content: { data: unknown } } }) => {
        refresh(notification.request.content.data);
      },
    );
    return () => {
      tapSub.remove();
      recvSub.remove();
    };
  }, [qc, toast]);
}

function RootNavigator() {
  const { ready, token, me } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useNotificationHandling();
  useWatchConnectivity();
  useSkateCard();
  // App update check on open + foreground (throttled); Home's pill shows it.
  useAppVersion();

  useEffect(() => {
    if (!ready) return;
    const inAuthScreen = segments[0] === "login" || segments[0] === "signup";
    if (!token && !inAuthScreen) {
      router.replace("/login");
    } else if (token && inAuthScreen) {
      router.replace("/");
    } else if (token && me) {
      // Pending accounts (1.8.1 / server 0.39.2): profile, resend the
      // verification email, delete the account — nothing else.
      const pending = pendingReason(me) !== null;
      if (pending && !allowedWhilePending(segments)) router.replace("/pending");
      else if (!pending && segments[0] === "pending") router.replace("/");
    }
  }, [ready, token, me, segments, router]);

  if (!ready) return <Loading label="Starting up…" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    {/* The screens plus the toast layer, so toasts sit just above the bottom bar. */}
    <View style={{ flex: 1 }}>
    <Stack
      screenOptions={{
        header: (props) => <NavHeader {...props} />,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="signup" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="event/[id]/index" options={{ title: "Event" }} />
      <Stack.Screen name="event/[id]/manage" options={{ title: "Manage event" }} />
      <Stack.Screen name="event/[id]/messages" options={{ title: "Messages" }} />
      <Stack.Screen name="notices" options={{ title: "League notices" }} />
      <Stack.Screen name="skate-groups" options={{ title: "Skate-group members" }} />
      <Stack.Screen name="night/[id]/members" options={{ title: "Members" }} />
      <Stack.Screen name="players/index" options={{ title: "Player profiles" }} />
      <Stack.Screen name="players/[id]" options={{ title: "Player" }} />
      <Stack.Screen name="teams/index" options={{ title: "Team generator" }} />
      <Stack.Screen name="teams/history" options={{ title: "Saved splits" }} />
      <Stack.Screen name="approvals" options={{ title: "Invites & approvals" }} />
      <Stack.Screen name="delete-account" options={{ title: "Delete account" }} />
      <Stack.Screen name="pending" options={{ title: "Your account", headerBackVisible: false, gestureEnabled: false }} />
      <Stack.Screen name="director" options={{ title: "Directors" }} />
      <Stack.Screen name="directors" options={{ title: "Skate Directors" }} />
      <Stack.Screen name="jerseys/index" options={{ title: "Jerseys" }} />
      <Stack.Screen name="jerseys/new" options={{ title: "New Request" }} />
      <Stack.Screen name="jerseys/manage" options={{ title: "Jersey Order" }} />
      <Stack.Screen name="shame-box/index" options={{ title: "The Bender Box" }} />
      <Stack.Screen name="shame-box/[id]" options={{ title: "The Bender Box" }} />
      <Stack.Screen name="shame-box/send" options={{ title: "Send to the Bender Box", presentation: "modal" }} />
      <Stack.Screen name="shame-box/report" options={{ title: "Bender Report" }} />
      <Stack.Screen name="shame-box/rankings" options={{ title: "Bender Rankings" }} />
      <Stack.Screen name="shame-box/approvals" options={{ title: "Bender Reports" }} />
      <Stack.Screen name="polls/index" options={{ title: "Polls" }} />
      <Stack.Screen name="polls/[id]" options={{ title: "Poll" }} />
      <Stack.Screen name="polls/results/[id]" options={{ title: "Results" }} />
      <Stack.Screen name="polls/manage" options={{ title: "Polls" }} />
      <Stack.Screen name="polls/new" options={{ title: "New poll", presentation: "modal" }} />
      <Stack.Screen name="inbox/index" options={{ title: "Inbox" }} />
      <Stack.Screen name="inbox/[id]" options={{ title: "Message" }} />
      <Stack.Screen name="inbox/directors/[nightId]" options={{ title: "Directors" }} />
      <Stack.Screen
        name="new-event"
        options={{ title: "New event", presentation: "modal" }}
      />
    </Stack>
      <ToastHost />
    </View>
      <BottomBar />
    </View>
  );
}
