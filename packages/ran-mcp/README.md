# `@alixex/ran-mcp`

Zero-dependency Model Context Protocol (MCP) server for **ran**, backed directly by `ranui`'s `COMPONENTS.json` and `custom-elements.json`.

## Tools

| Tool                  | Purpose                                                                                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ran_lookup`          | Look up any `<r-*>` component by tag or keyword and return its exact attributes, properties, events, slots, CSS parts, and import path (saves 90%+ context tokens vs reading full docs). |
| `ran_validate`        | Validate `<r-*>` tags and attribute names in HTML, JSX, TSX, Vue, or Svelte snippets against the installed `ranui` manifest with zero hallucination.                                     |
| `ran_list_components` | List all 43 `<r-*>` components with import paths and attributes.                                                                                                                         |

## Usage

```json
{
  "mcpServers": {
    "ran": {
      "command": "node",
      "args": ["packages/ran-mcp/src/cli.ts"]
    }
  }
}
```
