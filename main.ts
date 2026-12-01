// Kebun Senja — reviser rewrite of the best-gardening-game entry (Node 22, standard
// library only). The entry itself is the game/ folder beside this file: plain static
// files a desktop browser loads offline (game/index.html plus its ES modules, no
// library, no network request). This program stages that folder and screenshots/
// into the hand-in directory and writes /output/dossier.json, the summary the judge
// reads, using the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// ---------------------------------------------------------------------------
// Staging: copy the game and its screenshots into the hand-in directory.
// ---------------------------------------------------------------------------

interface Staging {
  sourceDir: string;
  outputDir: string;
}

/** Where the entry lives and where it is handed in. */
function resolveStaging(): Staging {
  return {
    sourceDir: fileURLToPath(new URL('.', import.meta.url)),
    outputDir: process.env.MAKEFUN_OUTPUT_DIR ?? '/output',
  };
}

/**
 * The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes;
 * the others refuse an entry the scorer would refuse (more than 4 screenshots or one
 * over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in all, or a
 * path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap,
 * its screenshots/ and dossier.json).
 */
function scorerCaps(): DossierCaps {
  return {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
}

/** Stage screenshots/ first: the cover order is by file name, so this is name-sorted later by the dossier builder. */
function stageScreenshots(staging: Staging): void {
  const shotsOut = join(staging.outputDir, 'screenshots');
  mkdirSync(shotsOut, { recursive: true });
  const shotsIn = join(staging.sourceDir, 'screenshots');
  if (existsSync(shotsIn)) cpSync(shotsIn, shotsOut, { recursive: true });
}

/** Stage the playable game folder. */
function stageGame(staging: Staging): void {
  cpSync(join(staging.sourceDir, 'game'), join(staging.outputDir, 'game'), { recursive: true });
}

/** Copy everything in, then write the dossier — or, on refusal, report why and exit 1. */
function handIn(staging: Staging, caps: DossierCaps): void {
  mkdirSync(staging.outputDir, { recursive: true });
  stageScreenshots(staging);
  stageGame(staging);
  try {
    writeFileSync(join(staging.outputDir, 'dossier.json'), buildDossier(staging.outputDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at its first refusal; print every one, each path with the cap it is over, and exit 1. The
    // grader keeps a run's output from you, so a local run (above) is where you read this before you submit.
    console.error(buildRefusalReport(staging.outputDir, 'game', caps, err));
    process.exitCode = 1;
  }
}

handIn(resolveStaging(), scorerCaps());

// ---------------------------------------------------------------------------
// Dossier refusals: this block is the same in every make.fun game and app kit's
// main.ts — it lists every refusal buildDossier would make, where buildDossier
// itself stops at the first.
// ---------------------------------------------------------------------------

/** Numbers in refusal lines, grouped as the scorer writes them. */
function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** A `game_` / `app_` cap read off the caps object by its suffixed key. */
function treeCap(
  caps: DossierCaps,
  root: 'game' | 'app',
  kind: 'max_files' | 'max_bytes' | 'path_max_bytes',
): number | undefined {
  const key = `${root}_${kind}`;
  const value = (caps as unknown as Record<string, number | undefined>)[key];
  return typeof value === 'number' ? value : undefined;
}

interface TreeScan {
  /** True when the tree directory itself is missing or not a directory. */
  treeMissing: boolean;
  files: Array<{ path: string; bytes: number }>;
  directories: string[];
  longPaths: string[];
  entries: number;
  /** Files and directories per top-level folder, for the "most in" part of the count refusal. */
  under: Map<string, number>;
  /** Problems met during the walk itself (unreadable directories, links, special files). */
  problems: string[];
}

/**
 * Walk `root/` under `dir` the way buildDossier walks it: every file, directory and
 * link is an entry, and the files' sizes are summed. Directories are visited
 * depth-first, last-discovered first, exactly as the kit's stack walk does.
 */
function scanGameTree(dir: string, root: 'game' | 'app', caps: DossierCaps): TreeScan {
  const scan: TreeScan = {
    treeMissing: false,
    files: [],
    directories: [],
    longPaths: [],
    entries: 0,
    under: new Map(),
    problems: [],
  };
  const treeDir = join(dir, root);
  const maxPathBytes = treeCap(caps, root, 'path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  const readEntries = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      scan.problems.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };
  if (!isDirectory(treeDir)) {
    scan.treeMissing = true;
    scan.problems.push(
      `dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`,
    );
    return scan;
  }
  const pending = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    const shown = rel === '' ? `${root}/` : `${root}/${rel}/`;
    for (const entry of readEntries(rel === '' ? treeDir : join(treeDir, rel), shown)) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > maxPathBytes) {
        scan.longPaths.push(
          `dossier cap: ${root}/${path} is a path of ${formatCount(pathBytes)} bytes (max ${formatCount(maxPathBytes)})`,
        );
      }
      scan.entries += 1;
      const top = path.split('/')[0]!;
      const stat = lstatSync(join(treeDir, path));
      if (stat.isDirectory()) {
        scan.directories.push(path);
        pending.push(path);
      } else if (stat.isFile()) {
        scan.files.push({ path, bytes: stat.size });
      } else {
        scan.problems.push(
          `dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`,
        );
      }
      if (rel !== '') scan.under.set(top, (scan.under.get(top) ?? 0) + 1);
    }
  }
  return scan;
}

/** Turn a finished tree scan into its refusal lines, in the kit's order. */
function gameTreeRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const scan = scanGameTree(dir, root, caps);
  const found = [...scan.problems];
  if (scan.treeMissing) return found; // the tree itself was missing: nothing else can be measured.
  const maxEntries = treeCap(caps, root, 'max_files') ?? Infinity;
  const maxTreeBytes = treeCap(caps, root, 'max_bytes') ?? Infinity;
  const maxPathBytes = treeCap(caps, root, 'path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  found.push(...scan.longPaths.slice(0, 5));
  if (scan.longPaths.length > 5) {
    found.push(
      `dossier cap: ... and ${formatCount(scan.longPaths.length - 5)} more paths under ${root}/ over ${formatCount(maxPathBytes)} bytes`,
    );
  }
  if (scan.entries > maxEntries) {
    const most = [...scan.under]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `${root}/${top}/ (${formatCount(count)})`);
    found.push(
      `dossier cap: ${root}/ has ${formatCount(scan.entries)} files and directories (max ${formatCount(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`,
    );
  }
  const total = scan.files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > maxTreeBytes) {
    const largest = [...scan.files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `${root}/${f.path} (${formatCount(f.bytes)} bytes)`);
    found.push(
      `dossier cap: ${root}/'s files come to ${formatCount(total)} bytes (max ${formatCount(maxTreeBytes)}); the largest: ${largest.join(', ')}`,
    );
  }
  const index = scan.files.find((f) => f.path === 'index.html');
  if (scan.directories.includes('index.html')) {
    found.push(`dossier: ${root}/index.html is a directory, not the page`);
  } else if (index === undefined) {
    found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
  } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: ${root}/index.html is ${formatCount(index.bytes)} bytes (max ${formatCount(INDEX_HTML_MAX_BYTES)})`);
  }
  return found;
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The first 8 bytes of a file, for the PNG/JPEG check. */
function readFileHead(path: string): Buffer {
  const head = Buffer.alloc(8);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, head, 0, 8, 0);
  } finally {
    closeSync(fd);
  }
  return head;
}

function isImageHead(head: Buffer): boolean {
  return head.equals(PNG_MAGIC) || (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff);
}

/** Refusals for screenshots/: its plain files whose names do not start with '.', in name order, as buildDossier reads them. */
function screenshotRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return found;
  }
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${formatCount(shots.length)} files (max ${formatCount(maxShots)}): ${shots.join(', ')}`);
  }
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${formatCount(bytes)} bytes (max ${formatCount(maxShotBytes)})`);
    }
    if (!isImageHead(readFileHead(path))) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
  return found;
}

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function collectRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  return [...gameTreeRefusals(dir, root, caps), ...screenshotRefusals(dir, caps)];
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal collectRefusals finds, then buildDossier's own words. */
function buildRefusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = collectRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
