// Reading a video file of the person's own: how long it is and whether it has
// sound, with ffprobe, which comes with ffmpeg. Nothing is sent anywhere.

import { execFile } from "node:child_process";
import { access } from "node:fs/promises";
import { promisify } from "node:util";
import { EditError } from "./edit.ts";

const NEEDS_FFMPEG =
  "Adding footage needs ffmpeg to read the file. Install it (on a Mac: brew install ffmpeg), then add it again.";

/** The length and sound of the video at `file`. `shown` is how to name it in a sentence. */
export async function probeFootage(
  file: string,
  shown = file,
): Promise<{ duration: number; audio: boolean }> {
  try {
    await access(file);
  } catch {
    throw new EditError(`There is no file at "${shown}".`);
  }
  let report: { streams?: { codec_type?: string }[]; format?: { duration?: string } };
  try {
    const { stdout } = await promisify(execFile)(process.env.DIFFREEL_FFPROBE ?? "ffprobe", [
      ...["-v", "error", "-show_entries", "stream=codec_type:format=duration"],
      ...["-of", "json", file],
    ]);
    report = JSON.parse(stdout);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new EditError(NEEDS_FFMPEG);
    throw new EditError(`"${shown}" could not be read as a video.`);
  }
  const kinds = (report.streams ?? []).map((stream) => stream.codec_type);
  // Never round up: a clip can't play past the end of its file.
  const duration = Math.floor(Number(report.format?.duration) * 10) / 10;
  if (!kinds.includes("video") || !(duration > 0)) {
    throw new EditError(`"${shown}" could not be read as a video.`);
  }
  return { duration, audio: kinds.includes("audio") };
}
