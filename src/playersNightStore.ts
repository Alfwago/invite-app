import * as SecureStore from "expo-secure-store";

import { PLAYERS_NIGHT_KEY, parsePlayersNight, serializePlayersNight } from "@/src/playersNight";

// In memory for this run (instant on Back / re-open), saved on the device so
// it survives a restart. undefined = not loaded yet.
let current: number | null | undefined;

export function rememberedPlayersNight(): number | null | undefined {
  return current;
}

export async function loadPlayersNight(): Promise<number | null> {
  if (current !== undefined) return current;
  try {
    current = parsePlayersNight(await SecureStore.getItemAsync(PLAYERS_NIGHT_KEY));
  } catch {
    current = null; // no secure store (web) — start on All
  }
  return current;
}

export async function savePlayersNight(night: number | null) {
  current = night;
  try {
    await SecureStore.setItemAsync(PLAYERS_NIGHT_KEY, serializePlayersNight(night));
  } catch {
    // ignore — still remembered for this run
  }
}
