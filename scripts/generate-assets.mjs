// Reads OPENAI_API_KEY from the environment or from .env in the project root.
// The key is never printed and never written into the game files.
//
//   npm run assets
//   npm run assets -- --force
//   npm run assets -- --only=screw,coin

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

loadEnvFile(join(root, ".env"));

const key = process.env.OPENAI_API_KEY?.trim();
const model = process.env.IMAGE_MODEL?.trim() || "gpt-image-2.5-flare";
const quality = process.env.IMAGE_QUALITY?.trim() || "low";
const force = process.argv.includes("--force");
const onlyArg = process.argv.find((arg) => arg.startsWith("--only="));
const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",").map((id) => id.trim()).filter(Boolean)) : null;

if (!key) {
  console.error("Missing OPENAI_API_KEY.");
  console.error("Put it in .env as OPENAI_API_KEY=... (that file is gitignored).");
  console.error("Do not paste the key into chat.");
  process.exit(1);
}

const style = [
  "Premium casual mobile-game object, chunky rounded 3D,",
  "soft matte plastic and metal, warm studio light, saturated warm colors,",
  "centered, filling most of the frame, no text, no logo, no scenery, no extra objects.",
].join(" ");

const jobs = [
  { id: "screw", group: "items", background: "transparent", prompt: "one chunky silver wood screw tilted slightly, isolated" },
  { id: "button", group: "items", background: "transparent", prompt: "one big round red sewing button with four holes, isolated" },
  { id: "coin", group: "items", background: "transparent", prompt: "one thick gold coin standing slightly angled, isolated" },
  { id: "key", group: "items", background: "transparent", prompt: "one chunky brass house key, isolated" },
  { id: "battery", group: "items", background: "transparent", prompt: "one cute AA battery, white body with a green charge band, isolated" },
  { id: "clip", group: "items", background: "transparent", prompt: "one oversized silver paperclip, isolated" },
  { id: "marble", group: "items", background: "transparent", prompt: "one glassy blue toy marble with a soft highlight, isolated" },
  { id: "cap", group: "items", background: "transparent", prompt: "one green metal bottle cap, isolated" },
  { id: "die", group: "items", background: "transparent", prompt: "one chunky white six-sided die showing three pips, isolated" },
  { id: "ring", group: "items", background: "transparent", prompt: "one gold ring with a small round blue stone, isolated" },
  { id: "lamp", group: "decor", background: "transparent", prompt: "one small cozy desk lamp, cream shade, wood base, isolated" },
  { id: "rug", group: "decor", background: "transparent", prompt: "one small oval rag rug, coral and cream stripes, seen from above, isolated" },
  { id: "plant", group: "decor", background: "transparent", prompt: "one small leafy plant in a rounded terracotta pot, isolated" },
  { id: "frame", group: "decor", background: "transparent", prompt: "one small wood picture frame with a simple warm abstract picture, isolated" },
  { id: "icon", group: "ui", background: "opaque", prompt: "app icon of a wooden junk drawer seen from above, a few chunky colorful objects inside, warm light, rounded composition, no text" },
];

const selected = jobs.filter((job) => !only || only.has(job.id));
const pending = selected.filter((job) => force || !existsSync(pathFor(job)));

console.log(`Model ${model}, quality ${quality}.`);
console.log(`${pending.length} image(s) to generate, ${selected.length - pending.length} already on disk.`);

const manifest = { items: {}, decor: {}, icon: null };

for (const job of selected) {
  const rel = relative(root, pathFor(job));
  if (pending.includes(job)) {
    process.stdout.write(`Generating ${job.id}... `);
    await generate(job);
    console.log("ok");
  }
  if (job.group === "items") manifest.items[job.id] = rel;
  else if (job.group === "decor") manifest.decor[job.id] = rel;
  else manifest.icon = rel;
}

// Keep earlier files in the manifest when this run only refreshed some of them.
for (const job of jobs) {
  if (!existsSync(pathFor(job))) continue;
  const rel = relative(root, pathFor(job));
  if (job.group === "items") manifest.items[job.id] = rel;
  else if (job.group === "decor") manifest.decor[job.id] = rel;
  else manifest.icon = rel;
}

const manifestPath = join(root, "assets", "manifest.json");
mkdirSync(dirname(manifestPath), { recursive: true });
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${relative(root, manifestPath)}`);

function pathFor(job) {
  return join(root, "assets", job.group, `${job.id}.png`);
}

async function generate(job) {
  const body = {
    model,
    prompt: `${style} ${job.prompt}. ${job.background === "transparent" ? "Isolated subject on a transparent background." : "Full-bleed background, no border, no text."}`,
    size: "1024x1024",
    quality,
    background: job.background,
    output_format: "png",
    n: 1,
  };

  let lastError = "unknown error";
  for (let attempt = 1; attempt <= 3; attempt++) {
    const response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (response.status === 429 && attempt < 3) {
      const wait = Number(response.headers.get("retry-after")) || 3 * attempt;
      console.log(`\nRate limited. Waiting ${wait}s.`);
      await sleep(wait * 1000);
      continue;
    }

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 500);
      lastError = `${response.status} ${detail}`;
      if (attempt < 3 && response.status >= 500) {
        await sleep(1000 * attempt);
        continue;
      }
      throw new Error(`${job.id} failed: ${lastError}`);
    }

    const payload = await response.json();
    const image = payload.data?.[0];
    let bytes = null;
    if (image?.b64_json) bytes = Buffer.from(image.b64_json, "base64");
    else if (image?.url) bytes = Buffer.from(await (await fetch(image.url)).arrayBuffer());
    if (!bytes?.length) throw new Error(`${job.id} came back without image data`);

    const out = pathFor(job);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, bytes);
    return;
  }

  throw new Error(`${job.id} failed: ${lastError}`);
}

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8");
  for (const raw of text.split("\n")) {
    let line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("export ")) line = line.slice(7).trim();
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const name = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (value && process.env[name] === undefined) process.env[name] = value;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
