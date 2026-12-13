# GfilmX Slate Assistant

A chat about the screenplays and series of Henry Holiday Quinones on the [GfilmX](https://gfilmx.com) slate, built with [AI Connect](https://github.com/tensorpass/aiconnect).

The chat answers on each visitor's own AI account (ChatGPT, Claude, Gemini and others) through [AI Wallet](https://tensorpass.app/wallet), or a sign in to OpenRouter. The site holds no provider key and pays nothing per answer.

## How it works

1. `index.html` loads `<aiconnect-chat>` from jsDelivr, one script tag.
2. `server.mjs` serves the page and an MCP server at `/api/mcp`, stateless over Streamable HTTP.
3. The MCP server has two read-only tools, from `slate.mjs`:
   - `search_slate`: find projects by format (`feature` or `series`), genre word or any word of the title or logline.
   - `get_project`: get one project by its title, with its page on gfilmx.com.
4. The visitor's model calls the tools from the page and answers from what they return.

The slate data is the project list on gfilmx.com, with each logline word for word.

## Run it

You need Node.js 22 or later.

```bash
npm install
npm start
```

Open http://localhost:7107. To answer, the browser needs AI Wallet with one connected account, or a sign in to OpenRouter from the chat.

## Test it

```bash
npm test
```

The tests check the tools, the rate limit and the MCP server through a real MCP client over HTTP.

## Security

- The MCP server accepts requests from its own page only. Set `ALLOWED_ORIGIN` to a comma-separated list to allow other sites. A request from any other origin gets `403`.
- Each visitor address gets 60 MCP requests a minute. More get `429`.
- Request bodies over 16 KB get `413`. Tool arguments are validated, and a text argument is 100 characters at most.
- Every answer carries `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` and `Strict-Transport-Security`.
- The server holds no secret and no provider key.

## Licence

Apache License 2.0. `cors.mjs` comes from the AI Connect web-components example, under the same licence.
