// The slate tools, the rate limit, and the MCP server as a real MCP client reaches it over HTTP.

import assert from 'node:assert/strict';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { allowRequest, resetRateLimit } from './rateLimit.mjs';
import { startServer } from './server.mjs';
import { getProject, PROJECTS, searchSlate } from './slate.mjs';

test('the slate holds the 16 projects of gfilmx.com: 10 features and 6 series', () => {
  assert.equal(PROJECTS.length, 16);
  assert.equal(searchSlate({ format: 'feature' }).projects.length, 10);
  assert.equal(searchSlate({ format: 'series' }).projects.length, 6);
  assert.equal(searchSlate({}).projects.length, 16);
});

test('a genre word finds the projects of that genre, in any case', () => {
  const titles = searchSlate({ genre: 'HORROR' }).projects.map((project) => project.title);
  assert.deepEqual(titles, ['AtmosFear']);
  assert.ok(searchSlate({ genre: 'thriller', format: 'series' }).projects.length >= 3);
});

test('a query word searches the title and the logline', () => {
  const titles = searchSlate({ query: 'berlin' }).projects.map((project) => project.title);
  assert.deepEqual(titles, ['Berlin PM', 'AtmosFear']);
});

test('a bad argument is an error the model reads, not a search', () => {
  assert.match(searchSlate({ format: 'short' }).error, /format must be one of/);
  assert.match(searchSlate({ genre: 42 }).error, /genre must be a text/);
  assert.match(searchSlate({ query: 'x'.repeat(101) }).error, /query must be a text/);
});

test('get_project finds a title in any case, and names the tool to list them otherwise', () => {
  assert.equal(getProject({ title: ' neuland ' }).project.page, 'https://gfilmx.com/neuland');
  assert.match(getProject({ title: 'Jaws' }).error, /search_slate/);
  assert.match(getProject({}).error, /title is required/);
});

test('the rate limit allows 60 requests a minute per address', () => {
  resetRateLimit();
  for (let index = 0; index < 60; index += 1) {
    assert.equal(allowRequest('203.0.113.1', 1000), true);
  }
  assert.equal(allowRequest('203.0.113.1', 1000), false);
  assert.equal(allowRequest('203.0.113.2', 1000), true);
  assert.equal(allowRequest('203.0.113.1', 61_000), true);
  resetRateLimit();
});

test('an MCP client lists the tools and calls them over HTTP', async (context) => {
  const server = startServer(0);
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/api/mcp`)));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name), ['search_slate', 'get_project']);
  const found = await client.callTool({ name: 'get_project', arguments: { title: 'KINSKY' } });
  assert.equal(JSON.parse(found.content[0].text).project.format, 'pilot');
  const refused = await client.callTool({ name: 'get_project', arguments: { title: 'Jaws' } });
  assert.equal(refused.isError, true);
  await client.close();

  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await fetch(`${base}/secret`)).status, 404);
  const foreign = await fetch(`${base}/api/mcp`, { method: 'POST', headers: { origin: 'https://evil.example' } });
  assert.equal(foreign.status, 403);
});
