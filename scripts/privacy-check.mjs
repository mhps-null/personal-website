// Privacy gate for public knowledge artifacts.
// Fails the build if generated public files look like they contain sensitive data.
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const RULES = [
  {
    id: "nik-16-digit",
    label: "16-digit number (possible NIK/KTP/account number)",
    pattern: /(?<!\d)\d{16}(?!\d)/g,
  },
  {
    id: "id-phone",
    label: "Indonesian phone number",
    pattern: /(?<!\d)(?:\+62|62|0)8[1-9][0-9]{6,11}(?!\d)/g,
  },
  {
    id: "secret-aws-key",
    label: "AWS access key",
    pattern: /AKIA[0-9A-Z]{16}/g,
  },
  {
    id: "secret-github-token",
    label: "GitHub token",
    pattern: /gh[pousr]_[A-Za-z0-9]{30,}/g,
  },
  {
    id: "secret-api-key",
    label: "API secret key",
    pattern: /sk-[A-Za-z0-9_-]{20,}/g,
  },
  {
    id: "secret-private-key",
    label: "Private key block",
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
  },
  {
    id: "jwt",
    label: "JWT-like token",
    pattern: /eyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{8,}/g,
  },
  {
    id: "sensitive-term",
    label: "Sensitive/private keyword",
    pattern:
      /\b(NIK|KTP|NPWP|passport|nomor hp|no\.?\s*hp|phone number|home address|alamat rumah|nomor rekening|bank account|password|passphrase|IPK|GPA|transkrip|transcript|confidential|private key|api[_-]?key)\b/gi,
  },
];

async function pathExists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function collectFiles(rootDir) {
  const out = [];
  if (!(await pathExists(rootDir))) return out;
  const entries = await readdir(rootDir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(rootDir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await collectFiles(full)));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

async function main() {
  const isDist = process.argv.includes("--dist");
  const targetRoot = isDist ? join(ROOT, "dist") : join(ROOT, "public");
  const files = [];

  if (!isDist && (await pathExists(join(targetRoot, "private")))) {
    console.error(
      "[privacy] public/private exists — private documents must never be placed under public/."
    );
    process.exit(1);
  }

  const names = [
    "knowledge.json",
    "llms.txt",
    "llms-full.txt",
    "resume.json",
    "AGENTS.md",
  ];
  for (const name of names) {
    const p = join(targetRoot, name);
    if (await pathExists(p)) files.push(p);
  }
  files.push(...(await collectFiles(join(targetRoot, "work"))));

  if (!isDist) {
    const snapshot = join(
      ROOT,
      "worker/playground-worker/src/knowledge.snapshot.js"
    );
    if (await pathExists(snapshot)) files.push(snapshot);
  }

  if (files.length === 0) {
    console.error(
      `[privacy] no generated knowledge artifacts found in ${targetRoot}. Run scripts/build-knowledge.mjs first.`
    );
    process.exit(1);
  }

  const findings = [];
  for (const file of files) {
    const content = await readFile(file, "utf8");
    for (const rule of RULES) {
      rule.pattern.lastIndex = 0;
      let match;
      while ((match = rule.pattern.exec(content)) !== null) {
        const line = content.slice(0, match.index).split("\n").length;
        findings.push({
          file: relative(ROOT, file),
          line,
          rule: rule.id,
          label: rule.label,
        });
        if (findings.length >= 25) break;
      }
      if (findings.length >= 25) break;
    }
    if (findings.length >= 25) break;
  }

  if (findings.length > 0) {
    console.error("[privacy] FAILED — potential sensitive data in public artifacts:");
    for (const f of findings) {
      console.error(`  - ${f.file}:${f.line} [${f.rule}] ${f.label}`);
    }
    console.error("[privacy] Remove/redact the data or move it outside public artifacts.");
    process.exit(1);
  }

  console.log(
    `[privacy] OK — scanned ${files.length} public knowledge artifact${files.length === 1 ? "" : "s"} (${isDist ? "dist" : "public + worker snapshot"})`
  );
}

main().catch((err) => {
  console.error("[privacy] check crashed:", err);
  process.exit(1);
});
