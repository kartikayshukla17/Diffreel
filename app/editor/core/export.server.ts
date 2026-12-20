// Export: render a video to an MP4 on this machine with HyperFrames, which
// draws each frame in headless Chrome and encodes them with ffmpeg. Nothing
// is sent anywhere: HyperFrames' usage reporting is switched off.

import { spawn } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { composition, FONTS, footageName, type Shape } from "./composition.ts";
import type { Project } from "./types.ts";

export class ExportError extends Error {}

const HYPERFRAMES = fileURLToPath(
  new URL("bin/hyperframes.mjs", import.meta.resolve("hyperframes/package.json")),
);

const NEEDS_FFMPEG =
  "Export needs ffmpeg to make the MP4. Install it (on a Mac: brew install ffmpeg), then export again.";
const NEEDS_CHROME =
  "Export needs Chrome to draw the frames. Run npx hyperframes browser ensure to download it, then export again.";

/**
 * Render `project` to an H.264 MP4 at `out`, which is beside the video file, so footage
 * paths are read from its folder. `progress` gets 0 to 100 as it goes.
 */
export async function exportVideo(
  project: Project,
  out: string,
  progress: (percent: number) => void = () => {},
  shape?: Shape,
): Promise<void> {
  const folder = await mkdtemp(path.join(os.tmpdir(), "diffreel-export-"));
  try {
    await writeFile(path.join(folder, "index.html"), composition(project, shape));
    await copyFonts(folder);
    await copyFootage(folder, project, path.dirname(out));
    await render(folder, out, project.fps, progress);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/** Where a video file's MP4 goes, in a shape: the wide one plain, the others named for theirs. */
export function exportPath(file: string, shape: Shape = "16:9"): string {
  const base = file.replace(/(\.diffreel)?\.json$/, "");
  return shape === "16:9" ? `${base}.mp4` : `${base}-${shape.replace(":", "x")}.mp4`;
}

/** Put the composition's font files beside it, so nothing is fetched while it renders. */
export async function copyFonts(folder: string) {
  for (const [name, file] of Object.entries(FONTS)) {
    await mkdir(path.dirname(path.join(folder, name)), { recursive: true });
    await copyFile(fileURLToPath(import.meta.resolve(file)), path.join(folder, name));
  }
}

/** Put each footage file beside the composition, under the name it is drawn from. */
async function copyFootage(folder: string, project: Project, base: string) {
  for (const clip of project.clips) {
    if (!clip.footage) continue;
    const target = path.join(folder, footageName(clip.footage.file));
    await mkdir(path.dirname(target), { recursive: true });
    try {
      await copyFile(path.resolve(base, clip.footage.file), target);
    } catch {
      throw new ExportError(
        `${clip.id} plays ${clip.footage.file}, which is missing. Put it back, or remove ${clip.id}.`,
      );
    }
  }
}

function render(folder: string, out: string, fps: number, progress: (percent: number) => void) {
  // One Chrome at a time: each takes about 256 MB, and this may be a small machine.
  const args = [HYPERFRAMES, "render", folder, "-o", out, "--fps", String(fps), "--workers", "1"];
  const child = spawn(process.execPath, args, {
    env: { ...process.env, DO_NOT_TRACK: "1", HYPERFRAMES_NO_TELEMETRY: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let said = "";
  const read = (chunk: Buffer) => {
    for (const line of chunk.toString().split("\n")) {
      said += `${line}\n`;
      const report = line.match(/^@hf-progress (\{.*\})/)?.[1];
      if (!report) continue;
      const percent = Number(JSON.parse(report).pct);
      if (Number.isFinite(percent)) progress(percent);
    }
  };
  child.stdout.on("data", read);
  child.stderr.on("data", read);
  return new Promise<void>((resolve, reject) => {
    child.on("error", (error) =>
      reject(new ExportError(`Export could not start: ${error.message}`)),
    );
    child.on("close", (code) => {
      if (code === 0) return resolve();
      if (/FFmpeg not found|FFprobe not found/.test(said))
        return reject(new ExportError(NEEDS_FFMPEG));
      if (/Chrome not found|Browser not available/.test(said))
        return reject(new ExportError(NEEDS_CHROME));
      const reason = said.match(/✗\s+(.+)/)?.[1] ?? `HyperFrames stopped with code ${code}`;
      reject(new ExportError(`Export failed: ${reason}.`));
    });
  });
}
