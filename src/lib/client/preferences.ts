"use client";
import { api } from "./api";

/** Save the student's typing language (preferred layout); every page then opens in it. */
export async function savePreferredLayout(code: string): Promise<void> {
  await api("/api/me/preferences", { method: "PATCH", json: { preferred_layout: code } });
}
