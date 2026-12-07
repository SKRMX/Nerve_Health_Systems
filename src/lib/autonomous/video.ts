import "server-only";
import { randomBytes } from "node:crypto";

/**
 * Preserves the existing video-conference URL flow but deliberately excludes
 * doctor/patient names and appointment identifiers from the room name.
 * Configure NERVE_VIDEO_BASE_URL to a reviewed HTTPS video provider.
 * Production clinical use requires a privacy, access-control and retention
 * review of that provider. This function only provisions a random URL.
 */
export function createVideoRoom(): string {
  const base = process.env.NERVE_VIDEO_BASE_URL;
  if (!base) throw new Error("NERVE_VIDEO_BASE_URL is not configured");
  const url = new URL(base);
  if (url.protocol !== "https:" || url.username || url.password || url.search) {
    throw new Error("Video call provider must be an HTTPS origin");
  }
  const room = "NERVE-" + randomBytes(24).toString("hex");
  url.pathname = url.pathname.replace(/\/$/, "") + "/" + room;
  return url.toString();
}
