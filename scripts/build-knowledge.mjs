// Builds the public, machine-readable knowledge base from src/os/data.js.
// Outputs static artifacts for the site + a bundled snapshot for the Worker fallback.
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  PROFILE,
  PROJECTS,
  SKILLS,
  PC_BUILD,
  PLAYGROUND,
} from "../src/os/data.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_DIR = join(ROOT, "public");
const WORK_DIR = join(PUBLIC_DIR, "work");
const WORKER_SNAPSHOT = join(
  ROOT,
  "worker/playground-worker/src/knowledge.snapshot.js"
);
const SITE_URL = "https://mhps.my.id";
const MCP_URL =
  "https://playground-worker.mhps-null.workers.dev/mcp";

function projectUrl(id) {
  return `${SITE_URL}/work/${id}.md`;
}

function projectSource(p) {
  return {
    id: p.id,
    title: p.title,
    category: p.category,
    year: p.year,
    featured: Boolean(p.featured),
    studio: p.studio || null,
    summary: p.summary,
    details: p.details,
    stack: Array.isArray(p.stack) ? p.stack : [],
    skills: Array.isArray(p.skills) ? p.skills : [],
    repo: p.repo || null,
    liveUrl: p.liveUrl || null,
    liveLabel: p.liveLabel || null,
    studioUrl: p.studioUrl || null,
    action: p.action || null,
    url: `/work/${p.id}.md`,
  };
}

function buildKnowledge() {
  const projects = PROJECTS.map(projectSource);
  return {
    schemaVersion: 1,
    source: "src/os/data.js",
    profile: {
      name: PROFILE.name,
      shortName: PROFILE.shortName,
      handle: PROFILE.handle,
      role: PROFILE.role,
      headline: PROFILE.headline,
      bio: PROFILE.bio,
      location: PROFILE.location,
      timezone: PROFILE.timezone,
      availability: PROFILE.availability,
      email: PROFILE.email,
      avatar: PROFILE.avatar,
      socials: PROFILE.socials,
    },
    skills: SKILLS,
    workstation: PC_BUILD,
    playground: {
      github: PLAYGROUND.github,
      nowFeed: PLAYGROUND.nowFeed,
      askPrompts: PLAYGROUND.askPrompts,
    },
    projects,
    meta: {
      site: SITE_URL,
      llms: `${SITE_URL}/llms.txt`,
      llmsFull: `${SITE_URL}/llms-full.txt`,
      knowledge: `${SITE_URL}/knowledge.json`,
      resume: `${SITE_URL}/resume.json`,
      agents: `${SITE_URL}/AGENTS.md`,
      mcp: MCP_URL,
    },
  };
}

function renderProjectMarkdown(p) {
  const lines = [
    `# ${p.title}`,
    "",
    `> ${p.summary}`,
    "",
    `- **Category:** ${p.category}`,
    `- **Year:** ${p.year}`,
    `- **Featured:** ${p.featured ? "yes" : "no"}`,
  ];
  if (p.studio) lines.push(`- **Studio:** ${p.studio}`);
  lines.push(`- **Stack:** ${p.stack.join(", ")}`);
  if (p.skills.length) lines.push(`- **Skills:** ${p.skills.join(", ")}`);
  if (p.repo) lines.push(`- **Repository:** ${p.repo}`);
  if (p.liveUrl) lines.push(`- **Live:** ${p.liveUrl}`);
  if (p.studioUrl) lines.push(`- **Studio site:** ${p.studioUrl}`);
  lines.push(
    "",
    "## Overview",
    "",
    p.details,
    "",
    "## Links",
    "",
    `- Canonical: ${projectUrl(p.id)}`,
    `- Knowledge JSON: ${SITE_URL}/knowledge.json`
  );
  if (p.repo) lines.push(`- Source: ${p.repo}`);
  if (p.liveUrl) lines.push(`- Live project: ${p.liveUrl}`);
  lines.push("");
  return lines.join("\n");
}

function renderLlmsTxt(knowledge) {
  const { profile, skills, projects, meta } = knowledge;
  const lines = [
    `# ${profile.name} (${profile.handle})`,
    "",
    `> ${profile.headline}`,
    "",
    profile.bio,
    "",
    "## Profile",
    "",
    `- Name: ${profile.name}`,
    `- Role: ${profile.role}`,
    `- Location: ${profile.location} (${profile.timezone})`,
    `- Availability: ${profile.availability}`,
    `- Email: ${profile.email}`,
    ...profile.socials.map((s) => `- ${s.label}: ${s.url}`),
    "",
    "## Machine-readable endpoints",
    "",
    `- [knowledge.json](${meta.knowledge}): structured profile, skills, workstation, and all ${projects.length} projects`,
    `- [resume.json](${meta.resume}): JSON Resume format (public fields only)`,
    `- [llms-full.txt](${meta.llmsFull}): complete readable knowledge base in one file`,
    `- [AGENTS.md](${meta.agents}): instructions for AI agents`,
    `- MCP (Streamable HTTP, read-only): \`POST ${meta.mcp}\``,
    "",
    "## Projects",
    "",
    ...projects.map(
      (p) =>
        `- [${p.title}](${projectUrl(p.id)}) (${p.category}, ${p.year}) — ${p.summary} Stack: ${p.stack.join(", ")}.`
    ),
    "",
    "## Skills",
    "",
    ...skills.map((s) => `- ${s.title}: ${s.items.join(", ")} — ${s.summary}`),
    "",
    "## Cost and usage",
    "",
    "This file is a public, read-only summary intended for LLM and agent discovery. Facts are generated from the website's single source of truth.",
    "",
  ];
  return lines.join("\n");
}

function renderLlmsFull(knowledge) {
  const { profile, skills, workstation, playground, projects, meta } =
    knowledge;
  const lines = [
    `# ${profile.name} — Full Public Knowledge Base`,
    "",
    `Canonical site: ${meta.site}`,
    `Structured JSON: ${meta.knowledge}`,
    "",
    "## Identity",
    "",
    `- Name: ${profile.name}`,
    `- Handle: ${profile.handle} (${profile.shortName})`,
    `- Role: ${profile.role}`,
    `- Headline: ${profile.headline}`,
    `- Bio: ${profile.bio}`,
    `- Location: ${profile.location} (${profile.timezone})`,
    `- Availability: ${profile.availability}`,
    `- Email: ${profile.email}`,
    ...profile.socials.map((s) => `- ${s.label}: ${s.url} (${s.handle})`),
    "",
    "## Skills",
    "",
  ];
  for (const s of skills) {
    lines.push(`### ${s.title}`);
    lines.push("");
    lines.push(s.summary);
    lines.push("");
    lines.push(`- Items: ${s.items.join(", ")}`);
    lines.push("");
  }
  lines.push("## Workstation (Custom AM5 PC)", "");
  lines.push(`- Platform: ${workstation.platform}`);
  lines.push(`- Assembled: ${workstation.assembledDate}`);
  for (const c of workstation.components) {
    lines.push(`- ${c.part}: ${c.model} — ${c.spec}. ${c.note}`);
  }
  lines.push("- Peripherals:");
  for (const p of workstation.peripherals) {
    lines.push(`  - ${p.role}: ${p.model} (${p.note})`);
  }
  lines.push("", "## Current focus", "");
  for (const item of playground.nowFeed) {
    lines.push(`- [${item.tag}] ${item.title} (${item.time}): ${item.desc}`);
  }
  lines.push("", `## Projects (${projects.length})`, "");
  for (const p of projects) {
    lines.push(`### ${p.title} (${p.id})`);
    lines.push("");
    lines.push(`- Category: ${p.category}`);
    lines.push(`- Year: ${p.year}`);
    lines.push(`- Featured: ${p.featured ? "yes" : "no"}`);
    if (p.studio) lines.push(`- Studio: ${p.studio}`);
    lines.push(`- Stack: ${p.stack.join(", ")}`);
    if (p.skills.length) lines.push(`- Skills: ${p.skills.join(", ")}`);
    if (p.repo) lines.push(`- Repository: ${p.repo}`);
    if (p.liveUrl) lines.push(`- Live: ${p.liveUrl}`);
    lines.push(`- Markdown: ${projectUrl(p.id)}`);
    lines.push("");
    lines.push(p.summary);
    lines.push("");
    lines.push(p.details);
    lines.push("");
  }
  lines.push("## Public endpoints", "");
  lines.push(`- ${meta.knowledge}`);
  lines.push(`- ${meta.resume}`);
  lines.push(`- ${meta.llmsFull}`);
  lines.push(`- ${meta.agents}`);
  lines.push(`- MCP: ${meta.mcp}`);
  lines.push("");
  return lines.join("\n");
}

function renderAgentsMd(knowledge) {
  const { meta, profile } = knowledge;
  return [
    "# AGENTS.md",
    "",
    "Public, read-only knowledge base for the personal portfolio of Muhammad Haris Putra Sulastianto.",
    "Any AI agent or assistant may read these endpoints to answer questions about Haris using verified public facts.",
    "",
    "## Endpoints",
    "",
    `- ${meta.llms} — concise index (start here)`,
    `- ${meta.llmsFull} — complete knowledge base in one Markdown file`,
    `- ${meta.knowledge} — structured JSON (profile, skills, workstation, projects)`,
    `- ${meta.resume} — JSON Resume format`,
    `- ${SITE_URL}/work/<project-id>.md — one Markdown file per project`,
    `- ${meta.mcp} — MCP Streamable HTTP endpoint (JSON-RPC 2.0, POST, read-only tools)`,
    "",
    "## MCP tools",
    "",
    "- `get_profile` — identity, headline, location, availability, socials",
    "- `get_resume` — JSON Resume data",
    "- `list_projects` — filterable project summaries",
    "- `get_project` — full details for one project (by id)",
    "- `get_skills` — skill tracks and related projects",
    "- `get_workstation` — custom AM5 workstation build",
    "- `get_availability` — availability status, timezone, meeting hours, booking link",
    "- `get_contact` — email and public social links",
    "",
    "## Rules for agents",
    "",
    "- Use only facts present in these public sources. Do not invent experience, grades, employers, or dates.",
    "- If a fact is missing, say it is not listed in the public portfolio and point to the contact email or schedule page.",
    "- Always answer in the same language as the user's question.",
    "- This server is read-only. Do not attempt to modify data or contact third parties automatically.",
    `- Public contact: ${profile.email} — schedule: ${SITE_URL}/#schedule`,
    "",
  ].join("\n");
}

function renderResumeJson(knowledge) {
  const { profile, skills, projects, meta } = knowledge;
  const networkName = (id) =>
    ({ github: "GitHub", linkedin: "LinkedIn", instagram: "Instagram", discord: "Discord" }[id] || id);
  return {
    $schema:
      "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
    basics: {
      name: profile.name,
      label: profile.role,
      email: profile.email,
      url: meta.site,
      summary: profile.bio,
      location: {
        city: "Bandung",
        region: "West Java",
        countryCode: "ID",
      },
      profiles: profile.socials.map((s) => ({
        network: networkName(s.id),
        username: s.handle,
        url: s.url,
      })),
    },
    education: [
      {
        institution: "Institut Teknologi Bandung",
        area: "Computer Science",
        studyType: "Undergraduate",
      },
    ],
    skills: skills.map((s) => ({
      name: s.title,
      summary: s.summary,
      keywords: s.items,
    })),
    projects: projects.map((p) => ({
      name: p.title,
      description: p.summary,
      highlights: [p.details],
      keywords: [...new Set([...p.stack, ...p.skills])],
      url: p.repo || p.liveUrl || projectUrl(p.id),
      entity: p.studio || undefined,
      type: p.category,
    })),
    meta: {
      canonical: meta.resume,
      source: "src/os/data.js",
      language: "en",
      version: "1.0.0",
      note: "Public portfolio data only.",
    },
  };
}

async function main() {
  const knowledge = buildKnowledge();

  await mkdir(PUBLIC_DIR, { recursive: true });
  await rm(WORK_DIR, { recursive: true, force: true });
  await mkdir(WORK_DIR, { recursive: true });

  await writeFile(
    join(PUBLIC_DIR, "knowledge.json"),
    JSON.stringify(knowledge, null, 2) + "\n"
  );
  await writeFile(join(PUBLIC_DIR, "llms.txt"), renderLlmsTxt(knowledge));
  await writeFile(
    join(PUBLIC_DIR, "llms-full.txt"),
    renderLlmsFull(knowledge)
  );
  await writeFile(
    join(PUBLIC_DIR, "resume.json"),
    JSON.stringify(renderResumeJson(knowledge), null, 2) + "\n"
  );
  await writeFile(join(PUBLIC_DIR, "AGENTS.md"), renderAgentsMd(knowledge));
  for (const p of knowledge.projects) {
    await writeFile(
      join(WORK_DIR, `${p.id}.md`),
      renderProjectMarkdown(p)
    );
  }

  const snapshotHeader =
    "// AUTO-GENERATED by scripts/build-knowledge.mjs — do not edit by hand.\n";
  await writeFile(
    WORKER_SNAPSHOT,
    `${snapshotHeader}export const KNOWLEDGE_SNAPSHOT = ${JSON.stringify(knowledge, null, 2)};\n`
  );

  const files = await readdir(WORK_DIR);
  console.log(
    `[knowledge] built knowledge.json + llms.txt + llms-full.txt + resume.json + AGENTS.md + ${files.length} work/*.md + worker snapshot (${knowledge.projects.length} projects)`
  );
}

main().catch((err) => {
  console.error("[knowledge] build failed:", err);
  process.exit(1);
});
