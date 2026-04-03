import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { truncateHead, DEFAULT_MAX_BYTES, DEFAULT_MAX_LINES, formatSize } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";

const TOOL_NAMESPACE = "Laravel\\Boost\\Mcp\\Tools\\";

interface BoostToolResult {
  isError: boolean;
  content: Array<{ type: string; text: string }>;
}

async function callBoostTool(
  pi: ExtensionAPI,
  toolClass: string,
  args: Record<string, unknown>,
  signal?: AbortSignal
): Promise<{ text: string; isError: boolean }> {
  const encoded = Buffer.from(JSON.stringify(args)).toString("base64");
  const result = await pi.exec(
    "php",
    ["artisan", "boost:execute-tool", `${TOOL_NAMESPACE}${toolClass}`, encoded],
    { signal, timeout: 180_000 }
  );

  if (result.code !== 0) {
    return { text: result.stderr || result.stdout || "Command failed", isError: true };
  }

  try {
    const parsed: BoostToolResult = JSON.parse(result.stdout);
    const text = parsed.content?.map((c) => c.text).join("\n") ?? "";
    return { text, isError: parsed.isError };
  } catch {
    return { text: result.stdout, isError: false };
  }
}

function truncateOutput(text: string): string {
  const truncation = truncateHead(text, {
    maxLines: DEFAULT_MAX_LINES,
    maxBytes: DEFAULT_MAX_BYTES,
  });

  if (truncation.truncated) {
    return (
      truncation.content +
      `\n\n[Output truncated: ${truncation.outputLines} of ${truncation.totalLines} lines` +
      ` (${formatSize(truncation.outputBytes)} of ${formatSize(truncation.totalBytes)})]`
    );
  }

  return truncation.content;
}

export default function (pi: ExtensionAPI) {
  // search-docs
  pi.registerTool({
    name: "search_docs",
    label: "Search Docs",
    description:
      "Search for up-to-date version-specific documentation related to this project and its packages. Searches Laravel hosted documentation based on installed packages. Laravel, Inertia, Pest, Livewire, Filament, Nova, Tailwind, and more. You must use this tool to search for Laravel-ecosystem docs before using other approaches.",
    promptSnippet: "Search Laravel ecosystem documentation (version-specific, based on installed packages)",
    promptGuidelines: [
      "Always use search_docs before making code changes to check version-specific documentation.",
      "Pass a `packages` array to scope results when you know which packages are relevant.",
      "Use multiple broad, topic-based queries. Do not add package names to queries.",
    ],
    parameters: Type.Object({
      queries: Type.Array(Type.String({ description: "Search query" }), {
        description: "List of queries to perform, pass multiple if you aren't sure of the exact term",
      }),
      packages: Type.Optional(
        Type.Array(Type.String({ description: "Composer package name (e.g., 'laravel/framework')" }), {
          description: "Package names to limit searching to. e.g. laravel/framework, inertiajs/inertia-laravel, @inertiajs/react",
        })
      ),
      token_limit: Type.Optional(
        Type.Integer({
          description: "Maximum tokens to return. Defaults to 3000, max 1000000. Increase if results are truncated.",
        })
      ),
    }),
    async execute(_toolCallId, params, signal) {
      const args: Record<string, unknown> = { queries: params.queries };
      if (params.packages) args.packages = params.packages;
      if (params.token_limit) args.token_limit = params.token_limit;

      const result = await callBoostTool(pi, "SearchDocs", args, signal);
      if (result.isError) throw new Error(result.text);
      return { content: [{ type: "text" as const, text: truncateOutput(result.text) }] };
    },
  });

  // database-query
  pi.registerTool({
    name: "database_query",
    label: "Database Query",
    description: "Execute a read-only SQL query against the configured database. Only SELECT, SHOW, EXPLAIN, DESCRIBE queries are allowed.",
    promptSnippet: "Run read-only SQL queries against the application database",
    promptGuidelines: ["Use database_query instead of writing raw SQL in tinker."],
    parameters: Type.Object({
      query: Type.String({
        description: "The SQL query to execute. Only read-only queries (SELECT, SHOW, EXPLAIN, DESCRIBE).",
      }),
      database: Type.Optional(
        Type.String({ description: "Optional database connection name. Defaults to the app's default connection." })
      ),
    }),
    async execute(_toolCallId, params, signal) {
      const args: Record<string, unknown> = { query: params.query };
      if (params.database) args.database = params.database;

      const result = await callBoostTool(pi, "DatabaseQuery", args, signal);
      if (result.isError) throw new Error(result.text);
      return { content: [{ type: "text" as const, text: truncateOutput(result.text) }] };
    },
  });

  // database-schema
  pi.registerTool({
    name: "database_schema",
    label: "Database Schema",
    description:
      'Read the database schema. Returns table names, columns, indexes, and foreign keys. Use "summary" mode first for an overview, then call again with a "filter" for specific tables.',
    promptSnippet: "Inspect database schema (tables, columns, indexes, foreign keys)",
    promptGuidelines: ["Use database_schema to inspect table structure before writing migrations or models."],
    parameters: Type.Object({
      summary: Type.Optional(
        Type.Boolean({
          description: "Return only table names and column types. Use this first, then filter for details. Defaults to false.",
        })
      ),
      database: Type.Optional(Type.String({ description: "Database connection name." })),
      filter: Type.Optional(Type.String({ description: "Filter tables by name (substring match)." })),
      include_views: Type.Optional(Type.Boolean({ description: "Include database views. Defaults to false." })),
      include_routines: Type.Optional(
        Type.Boolean({ description: "Include stored procedures, functions, sequences. Defaults to false." })
      ),
      include_column_details: Type.Optional(
        Type.Boolean({
          description: "Include full column metadata (nullable, default, auto_increment, comments). Defaults to false.",
        })
      ),
    }),
    async execute(_toolCallId, params, signal) {
      const args: Record<string, unknown> = {};
      if (params.summary !== undefined) args.summary = params.summary;
      if (params.database) args.database = params.database;
      if (params.filter) args.filter = params.filter;
      if (params.include_views !== undefined) args.include_views = params.include_views;
      if (params.include_routines !== undefined) args.include_routines = params.include_routines;
      if (params.include_column_details !== undefined) args.include_column_details = params.include_column_details;

      const result = await callBoostTool(pi, "DatabaseSchema", args, signal);
      if (result.isError) throw new Error(result.text);
      return { content: [{ type: "text" as const, text: truncateOutput(result.text) }] };
    },
  });

  // database-connections
  pi.registerTool({
    name: "database_connections",
    label: "Database Connections",
    description: "List the configured database connection names for this application.",
    promptSnippet: "List configured database connections",
    parameters: Type.Object({}),
    async execute(_toolCallId, _params, signal) {
      const result = await callBoostTool(pi, "DatabaseConnections", {}, signal);
      if (result.isError) throw new Error(result.text);
      return { content: [{ type: "text" as const, text: result.text }] };
    },
  });

  // get-absolute-url
  pi.registerTool({
    name: "get_absolute_url",
    label: "Get Absolute URL",
    description: 'Get the absolute URL for a given relative path or named route. If no arguments are provided, returns the absolute URL for "/".',
    promptSnippet: "Resolve absolute URLs for paths or named routes",
    promptGuidelines: ["Use get_absolute_url to resolve the correct scheme, domain, and port for project URLs before sharing with the user."],
    parameters: Type.Object({
      path: Type.Optional(Type.String({ description: 'Relative URL/path (e.g. "/dashboard") to convert.' })),
      route: Type.Optional(Type.String({ description: 'Named route to generate a URL for (e.g. "home").' })),
    }),
    async execute(_toolCallId, params, signal) {
      const args: Record<string, unknown> = {};
      if (params.path) args.path = params.path;
      if (params.route) args.route = params.route;

      const result = await callBoostTool(pi, "GetAbsoluteUrl", args, signal);
      if (result.isError) throw new Error(result.text);
      return { content: [{ type: "text" as const, text: result.text }] };
    },
  });

  // browser-logs
  pi.registerTool({
    name: "browser_logs",
    label: "Browser Logs",
    description: "Read the last N log entries from the browser log. Helpful for debugging frontend and JavaScript issues.",
    promptSnippet: "Read browser/JS log entries for frontend debugging",
    promptGuidelines: ["Use browser_logs to read browser logs, errors, and exceptions. Only recent logs are useful."],
    parameters: Type.Object({
      entries: Type.Integer({ description: "Number of log entries to return." }),
    }),
    async execute(_toolCallId, params, signal) {
      const result = await callBoostTool(pi, "BrowserLogs", { entries: params.entries }, signal);
      if (result.isError) throw new Error(result.text);
      return { content: [{ type: "text" as const, text: truncateOutput(result.text) }] };
    },
  });

  // last-error
  pi.registerTool({
    name: "last_error",
    label: "Last Error",
    description: "Get details of the last error/exception in the application backend. Use browser_logs for browser errors.",
    promptSnippet: "Get the last backend error/exception",
    parameters: Type.Object({}),
    async execute(_toolCallId, _params, signal) {
      const result = await callBoostTool(pi, "LastError", {}, signal);
      if (result.isError) throw new Error(result.text);
      return { content: [{ type: "text" as const, text: result.text }] };
    },
  });

  // read-log-entries
  pi.registerTool({
    name: "read_log_entries",
    label: "Read Log Entries",
    description: "Read the last N log entries from the application log. Handles multi-line PSR-3 and JSON formatted logs.",
    promptSnippet: "Read application log entries",
    parameters: Type.Object({
      entries: Type.Integer({ description: "Number of log entries to return." }),
    }),
    async execute(_toolCallId, params, signal) {
      const result = await callBoostTool(pi, "ReadLogEntries", { entries: params.entries }, signal);
      if (result.isError) throw new Error(result.text);
      return { content: [{ type: "text" as const, text: truncateOutput(result.text) }] };
    },
  });

  // application-info
  pi.registerTool({
    name: "application_info",
    label: "Application Info",
    description:
      "Get comprehensive application information including PHP version, Laravel version, database engine, all installed packages with versions, and all Eloquent models. Use at the start of each chat to write version-specific code.",
    promptSnippet: "Get app info: PHP/Laravel versions, installed packages, Eloquent models",
    parameters: Type.Object({}),
    async execute(_toolCallId, _params, signal) {
      const result = await callBoostTool(pi, "ApplicationInfo", {}, signal);
      if (result.isError) throw new Error(result.text);
      return { content: [{ type: "text" as const, text: truncateOutput(result.text) }] };
    },
  });
}
