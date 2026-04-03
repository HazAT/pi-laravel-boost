# pi-laravel-boost

[Laravel Boost](https://github.com/laravel/boost) tools as native [pi](https://github.com/badlogic/pi-mono) tools — no MCP server required.

Exposes all Boost MCP tools directly as pi tools by calling `php artisan boost:execute-tool` under the hood. Same functionality, zero MCP overhead.

## Install

```bash
pi install git:github.com/HazAT/pi-laravel-boost
```

## Requirements

- A Laravel project with `laravel/boost` installed
- `php artisan boost:execute-tool` must be available (Boost v2+)

## Tools

| Tool | Description |
|------|-------------|
| `search_docs` | Search version-specific Laravel ecosystem documentation |
| `database_query` | Execute read-only SQL queries (SELECT, SHOW, EXPLAIN, DESCRIBE) |
| `database_schema` | Inspect tables, columns, indexes, and foreign keys |
| `database_connections` | List configured database connections |
| `get_absolute_url` | Resolve absolute URLs for paths or named routes |
| `browser_logs` | Read browser/JS log entries for frontend debugging |
| `last_error` | Get the last backend error/exception |
| `read_log_entries` | Read application log entries (PSR-3 and JSON) |
| `application_info` | Get PHP/Laravel versions, installed packages, Eloquent models |

## How it works

Instead of running Boost as an MCP server (`php artisan boost:mcp`), this extension calls each tool directly via `php artisan boost:execute-tool` — the same subprocess mechanism Boost uses internally. Results are parsed and returned as native pi tool responses with proper truncation.

## License

MIT
