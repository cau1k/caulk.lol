import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { readPublishedLinks, serializeLinks } from "../src/lib/links/data.ts";

test("cold documents read only public display fields from the nearest D1 replica, newest first", async () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`create table good_links(id, url, title, reason, created_at, status);
    insert into good_links values ('a','https://a.test','A','older','2026-01-01','published'),
      ('b','https://b.test','B','newer','2026-02-01','published'),
      ('c','https://c.test','C','private','2026-03-01','draft'),
      ('d','https://d.test','D','removed','2026-03-01','archived')`);
  const db = {
    withSession(constraint) {
      assert.equal(constraint, "first-unconstrained");
      return { prepare: (sql) => ({ all: () => ({ results: sqlite.prepare(sql).all() }) }) };
    },
  };
  const links = await readPublishedLinks(db);
  assert.deepEqual(
    links.map((row) => row.id),
    ["b", "a"],
  );
  assert.deepEqual(Object.keys(links[0]).sort(), ["createdAt", "id", "reason", "title", "url"]);
  sqlite.close();
});

test("document data survives script terminators in reader-visible text", () => {
  const data = { items: [{ title: '</script><h1> & " \\u003c' }] };
  const serialized = serializeLinks(data);
  assert.ok(!serialized.includes("<"));
  assert.deepEqual(JSON.parse(serialized), data);
});

test("row markup escapes user content, disables script URLs and groups dates in New York", async () => {
  const { linksMarkup } = await import("../src/lib/links/list.ts");
  const first = {
    id: 'a"b',
    title: "<example>",
    url: "https://www.example.com/?x=1&y=2",
    reason: "<b>why</b>",
    createdAt: "2026-11-01T05:10:00Z",
  };
  const rows = linksMarkup([
    first,
    { ...first, id: "b", url: "javascript:void(0)", createdAt: "2026-11-01T03:59:00Z" },
  ]);
  assert.match(rows, /data-link-id="a&quot;b"/);
  assert.match(rows, /href="https:\/\/www.example.com\/\?x=1&amp;y=2"/);
  assert.match(rows, /\[example\.com\]/);
  assert.match(rows, /&lt;example&gt;/);
  assert.match(rows, /&lt;b&gt;why&lt;\/b&gt;/);
  assert.doesNotMatch(rows, /href="javascript:/);
  assert.match(rows, /Nov 1, 2026/);
  assert.match(rows, /Oct 31, 2026/);
  assert.match(rows, /start="2"/);
});

test("the compiled document retains Start's scripts and both empty states", async () => {
  const { compileLinksTemplate } = await import("../plugins/links.ts");
  const before = "<html><body><main>";
  const after = "</main><script>hydrate()</script></body></html>";
  const slots =
    '<template id="links-empty"><h2>Empty</h2></template><template id="links-unavailable"><h2>Error</h2></template>';
  assert.deepEqual(compileLinksTemplate(before + slots + after), {
    before,
    after,
    empty: "<h2>Empty</h2>",
    unavailable: "<h2>Error</h2>",
  });
  assert.throws(() => compileLinksTemplate(before + after), /Missing links document slots/);
});
