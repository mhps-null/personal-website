// Stateless, read-only MCP (Model Context Protocol) server over Streamable HTTP.
// Supports JSON-RPC 2.0: initialize, tools/list, tools/call, ping.
import {
  findProject,
  getPublicResume,
  listProjectsForTool,
  loadKnowledge,
  projectMarkdownUrl,
  skillsWithProjects,
} from "./knowledge.js";

const SERVER_INFO = {
  name: "mharisputras-portfolio",
  version: "1.0.0",
};
const DEFAULT_PROTOCOL_VERSION = "2025-03-26";
const PUBLIC_SITE_URL = "https://mhps.my.id";

const TOOLS = [
  {
    name: "get_profile",
    description:
      "Get Muhammad Haris Putra Sulastianto's public profile: name, role, headline, bio, location, timezone, availability, email, and social links.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_resume",
    description:
      "Get Haris's public resume in JSON Resume format (education, skills, and 22 projects). Public fields only.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "list_projects",
    description:
      "List Haris's public portfolio projects. Optionally filter by category, featured flag, or search query, and cap results with limit.",
    inputSchema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          description:
            "Exact category such as Systems, Games, Full-Stack, AI & Algorithms, or Hardware.",
        },
        featured: {
          type: "boolean",
          description: "If true, only featured flagship projects; if false, only archive projects.",
        },
        query: {
          type: "string",
          description: "Optional search text matched against project titles, stacks, summaries, and details.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          description: "Maximum number of projects to return (default 50).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_project",
    description: "Get full details for one portfolio project by its id or title (e.g. 'x86-os', 'OMENVEIL').",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description: "Project id/slug or title, e.g. 'x86-os', 'omenveil', 'custom-pc'.",
        },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "get_skills",
    description:
      "Get Haris's skill tracks (Software Engineering, Game Development, PC Builder & Systems, Image & Video Editing) with items and evidence projects.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_workstation",
    description:
      "Get details of Haris's custom AM5 workstation: assembled date, platform, components, notes, and peripherals.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_availability",
    description:
      "Get public availability status, location, timezone, meeting hours, and links for booking or contacting Haris.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_contact",
    description: "Get Haris's public contact email and social links.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
];

function textResult(text, isError = false) {
  const result = { content: [{ type: "text", text }] };
  if (isError) result.isError = true;
  return result;
}

function jsonTextResult(value, isError = false) {
  return textResult(JSON.stringify(value, null, 2), isError);
}

async function callTool(knowledge, name, args = {}) {
  switch (name) {
    case "get_profile": {
      const { profile, meta } = knowledge;
      return jsonTextResult({
        profile,
        canonical: meta?.knowledge || `${PUBLIC_SITE_URL}/knowledge.json`,
      });
    }
    case "get_resume":
      return jsonTextResult(getPublicResume(knowledge));
    case "list_projects": {
      const projects = listProjectsForTool(knowledge, args || {});
      return jsonTextResult({
        count: projects.length,
        projects,
      });
    }
    case "get_project": {
      const query = typeof args?.id === "string" ? args.id : "";
      if (!query.trim()) {
        return textResult("Missing required argument: id", true);
      }
      const project = findProject(knowledge, query);
      if (!project) {
        return textResult(
          `Project not found: "${query}". Use list_projects to discover valid project ids.`,
          true
        );
      }
      return jsonTextResult({
        ...project,
        markdownUrl: projectMarkdownUrl(project.id),
      });
    }
    case "get_skills":
      return jsonTextResult({ skills: skillsWithProjects(knowledge) });
    case "get_workstation":
      return jsonTextResult({
        workstation: knowledge.workstation,
        source: `${PUBLIC_SITE_URL}/knowledge.json`,
      });
    case "get_availability": {
      const p = knowledge.profile || {};
      return jsonTextResult({
        availability: p.availability,
        location: p.location,
        timezone: p.timezone,
        meetingHours: "07:00–21:00 WIB (Asia/Jakarta, GMT+7)",
        scheduleUrl: `${PUBLIC_SITE_URL}/#schedule`,
        contactEmail: p.email,
        note: "This is the public availability summary. Live free/busy slots are shown on the website scheduler.",
      });
    }
    case "get_contact": {
      const p = knowledge.profile || {};
      return jsonTextResult({
        email: p.email,
        location: p.location,
        timezone: p.timezone,
        socials: p.socials || [],
        scheduleUrl: `${PUBLIC_SITE_URL}/#schedule`,
      });
    }
    default:
      return textResult(`Unknown tool: ${name}`, true);
  }
}

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

async function handleSingleMessage(message, knowledge) {
  if (!message || typeof message !== "object" || Array.isArray(message)) {
    return jsonRpcError(null, -32600, "Invalid Request");
  }
  const hasId = Object.prototype.hasOwnProperty.call(message, "id");
  const id = hasId ? message.id : null;
  const method = message.method;
  const params = message.params || {};

  if (typeof method !== "string" || !method) {
    if (!hasId) return null;
    return jsonRpcError(id, -32600, "Invalid Request");
  }

  // JSON-RPC notifications (no id) get accepted with no response body.
  if (!hasId && method.startsWith("notifications/")) {
    return null;
  }

  if (method === "initialize") {
    const requested =
      typeof params?.protocolVersion === "string" && params.protocolVersion
        ? params.protocolVersion
        : DEFAULT_PROTOCOL_VERSION;
    return jsonRpcResult(id, {
      protocolVersion: requested,
      capabilities: {
        tools: { listChanged: false },
      },
      serverInfo: SERVER_INFO,
      instructions:
        "Read-only public portfolio knowledge for Muhammad Haris Putra Sulastianto (mharisputras). Use get_profile, get_resume, list_projects, get_project, get_skills, get_workstation, get_availability, and get_contact. Facts come from https://mhps.my.id/knowledge.json — do not invent facts beyond these tools.",
    });
  }

  if (method === "ping") {
    return jsonRpcResult(id, {});
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, { tools: TOOLS });
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    if (typeof toolName !== "string" || !toolName) {
      return jsonRpcError(id, -32602, "Invalid params: tool name is required");
    }
    try {
      const toolResult = await callTool(knowledge, toolName, params?.arguments || {});
      return jsonRpcResult(id, toolResult);
    } catch (err) {
      console.error(
        JSON.stringify({
          event: "mcp_tool_error",
          tool: toolName,
          error: err instanceof Error ? err.message : String(err),
        })
      );
      return jsonRpcResult(
        id,
        textResult("Internal error while running tool.", true)
      );
    }
  }

  if (!hasId) return null;
  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}

export async function handleMcpRequest(request, env, corsHeaders) {
  if (request.method === "GET") {
    return new Response(
      JSON.stringify({
        service: SERVER_INFO.name,
        transport: "MCP Streamable HTTP (stateless, POST JSON-RPC 2.0)",
        endpoint: "/mcp",
        tools: TOOLS.map((t) => t.name),
      }),
      {
        status: 405,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Allow: "POST, OPTIONS",
          ...corsHeaders,
        },
      }
    );
  }
  if (request.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method Not Allowed. Use POST JSON-RPC 2.0." }),
      {
        status: 405,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Allow: "POST, OPTIONS",
          ...corsHeaders,
        },
      }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify(jsonRpcError(null, -32700, "Parse error")),
      {
        status: 400,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          ...corsHeaders,
        },
      }
    );
  }

  const knowledge = await loadKnowledge(env);
  if (Array.isArray(body)) {
    if (body.length === 0) {
      return new Response(
        JSON.stringify(jsonRpcError(null, -32600, "Invalid Request")),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            ...corsHeaders,
          },
        }
      );
    }
    const responses = [];
    for (const message of body) {
      const res = await handleSingleMessage(message, knowledge);
      if (res) responses.push(res);
    }
    if (responses.length === 0) {
      return new Response(null, { status: 202, headers: corsHeaders });
    }
    return new Response(JSON.stringify(responses), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...corsHeaders,
      },
    });
  }

  const response = await handleSingleMessage(body, knowledge);
  if (!response) {
    return new Response(null, { status: 202, headers: corsHeaders });
  }
  return new Response(JSON.stringify(response), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders,
    },
  });
}
