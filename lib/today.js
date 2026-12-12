import "server-only";
import { headers } from "next/headers";
import { todayISO } from "./dates.js";

// Today's date where the visitor is. Hosted servers run on UTC, which is already
// "tomorrow" during a US evening, so use the time zone Vercel detects for the
// visitor. Running locally there is no such header and the computer's own zone is used.
export async function viewerToday() {
  const timeZone = (await headers()).get("x-vercel-ip-timezone") || undefined;
  return todayISO(new Date(), timeZone);
}
