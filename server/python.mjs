// Runs the designer's Python in a Google Cloud Run sandbox: no internet, no keys, and one folder it can write to.
// Without that sandbox, for example on a laptop, Python never runs.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, lstat, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const sandbox = "/usr/local/gcp/bin/sandbox";
export let canRunPython = existsSync(sandbox);

const endings = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg", "image/avif": "avif" };
const isPng = (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
const isJpg = (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export async function runPython({ code, files }) {
  if (!canRunPython) throw new Error("Python is not available here.");
  const folder = await mkdtemp(path.join(tmpdir(), "python-"));
  try {
    await mkdir(path.join(folder, "in"));
    await mkdir(path.join(folder, "out"));
    await writeFile(path.join(folder, "main.py"), code);
    for (const file of files) if (endings[file.type]) await writeFile(path.join(folder, "in", `${path.basename(file.name)}.${endings[file.type]}`), Buffer.from(file.data, "base64"));
    // The sandbox can only mount onto a folder that is in the image already, and /mnt is.
    // The sandbox has its own user, so the folder must be open to it.
    await chmod(folder, 0o777);
    await chmod(path.join(folder, "out"), 0o777);
    const run = await new Promise((resolve) => {
      const child = spawn(
        sandbox,
        ["do", "--mount", `type=bind,source=${folder},destination=/mnt`, "--workdir", "/mnt", "--env", "HOME=/tmp", "--", "/usr/bin/timeout", "30", "/usr/bin/python3", "/mnt/main.py"],
        { env: { PATH: "/usr/bin:/bin" }, stdio: ["ignore", "pipe", "pipe"], timeout: 45_000, killSignal: "SIGKILL" },
      );
      let output = "";
      const add = (chunk) => (output = (output + chunk).slice(-4_000));
      child.stdout.on("data", add);
      child.stderr.on("data", add);
      child.on("error", (error) => resolve({ ok: false, output: error.message }));
      child.on("close", (exit) => resolve({ ok: exit === 0, output: exit === 124 ? `${output}\nStopped after 30 seconds.` : output }));
    });
    const made = [];
    for (const name of (await readdir(path.join(folder, "out"))).sort()) {
      const where = path.join(folder, "out", name);
      const info = await lstat(where);
      // A link could point at a file outside the folder.
      if (!info.isFile() || info.size > 3_000_000 || made.length >= 4) continue;
      const data = await readFile(where);
      const type = isPng(data) ? "image/png" : isJpg(data) ? "image/jpeg" : undefined;
      if (type) made.push({ name: name.slice(0, 80), type, data: data.toString("base64") });
    }
    console.log(`[python] ${run.ok ? "ran" : "failed"}, ${made.length} pictures${run.ok ? "" : `: ${run.output.slice(-400)}`}`);
    return { ...run, files: made };
  } finally {
    await rm(folder, { recursive: true, force: true }).catch(() => {});
  }
}

// Tries it once at the start. If the sandbox is broken, the designer is not offered Python at all.
if (canRunPython) {
  const test = await runPython({ code: 'from PIL import Image\nimport numpy\nImage.new("RGB", (8, 8)).save("out/test.png")', files: [] }).catch((error) => ({ ok: false, output: String(error), files: [] }));
  canRunPython = test.ok && test.files.length === 1;
}
