/**
 * Plow Weather: the crew's list. This script belongs to this Google Sheet and works with no other file.
 * The app on each phone sends what was checked off and gets back what changed on the other phones.
 * You can edit the Properties and Log tabs by hand, sort them and add columns of your own. Keep the titles in row 1.
 * To lock out old phones, change the crew code in the Settings tab. Type the new code in your own app, then share the new crew link from there.
 * @OnlyCurrentDoc
 */
const VERSION = 1, DAYS = 400;   // DAYS: how far back the phones keep the log. The sheet keeps all of it.
const MARKS = ["ID", "Updated", "Change"];
const TABS = {
  places: { tab: "Properties", head: ["Property", "Address", "Notes", "Latitude", "Longitude", "Added"].concat(MARKS), hide: 4, wide: [220, 280, 280],
    row: r => ({ Property: text(r.name), Address: text(r.address), Notes: text(r.notes), Latitude: number(r.lat), Longitude: number(r.lon), Added: new Date(Number(r.made) || Date.now()) }),
    read: v => (v.Property || v.Address) && { name: String(v.Property), address: String(v.Address), notes: String(v.Notes), lat: number(v.Latitude), lon: number(v.Longitude), made: time(v.Added) || Number(v.Updated) } },
  visits: { tab: "Log", head: ["When", "Property", "Work", "By", "Address", "Property ID"].concat(MARKS), hide: 4, wide: [190, 220, 90, 130, 280],
    row: r => ({ When: new Date(Number(r.at) || Date.now()), Property: text(r.name), Work: r.what === "salt" ? "Salted" : "Plowed", By: text(r.by), Address: text(r.address), "Property ID": text(r.place) }),
    read: v => time(v.When) && { at: time(v.When), name: String(v.Property), what: /salt/i.test(v.Work) ? "salt" : "plow", by: String(v.By), place: String(v["Property ID"]) } },
  shared: { tab: "Settings", head: ["Setting", "Value"].concat(MARKS), hide: 3, wide: [220, 420],
    row: r => ({ Setting: { towns: "Weather locations", round: "This round started" }[r.id] || r.id, Value: text(r.value) }),
    read: v => ({ value: String(v.Value) }) },
  gone: { tab: "Removed", head: ["What", "Name"].concat(MARKS), hide: 3, wide: [120, 280],
    row: r => ({ What: r.kind, Name: text(r.name) }), read: v => ({ kind: String(v.What), gone: true }) },
};

function doGet() { return ContentService.createTextOutput("Plow Weather: the crew list is running. Paste this page's address in the app."); }

function doPost(e) {
  let ask;
  try { ask = JSON.parse(e.postData.contents); } catch (x) { return answer({ error: "request" }); }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return answer({ error: "busy" });
  try { return answer(work(ask)); }
  catch (x) { return answer({ error: "script", detail: String(x) }); }
  finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}
const answer = reply => ContentService.createTextOutput(JSON.stringify(reply)).setMimeType(ContentService.MimeType.JSON);

function work(ask) {
  const settings = open("shared"), code = setting(settings, "code");
  if (!code) { if (!ask.setup || String(ask.code || "").length < 6) return { error: "setup" }; keep(settings, "code", "Crew code", ask.code); }
  else if (code !== String(ask.code || "").trim()) return { error: "code" };
  let change = Number(setting(settings, "change")) || 0;
  const send = ask.send || {}, back = {};
  if (["places", "visits", "shared"].some(kind => (send[kind] || []).length)) {
    change++; keep(settings, "change", "Changes so far", change);
    ["places", "visits", "shared"].forEach(kind => { back[kind] = (send[kind] || []).length ? save(kind, send[kind], change) : []; });
  }
  const reply = { ok: true, version: VERSION, change: change, full: Boolean(ask.full), places: [], visits: [], shared: [] }, since = ask.full ? 0 : Number(ask.since) || 0;
  if (ask.setup) {   // make every tab now, and take away the empty one that a new sheet starts with
    const book = SpreadsheetApp.getActiveSpreadsheet(); ["gone", "visits", "places"].forEach(open);
    const blank = book.getSheetByName("Sheet1"); if (blank && !blank.getLastRow()) book.deleteSheet(blank);
    reply.sheet = book.getUrl();
  }
  if (since < change) {
    const old = Date.now() - DAYS * 864e5;
    ["places", "visits", "shared"].forEach(kind => { reply[kind] = changed(kind, since, back[kind] || []).filter(r => kind !== "visits" || r.at > old); });
    if (!ask.full) changed("gone", since, [].concat(back.places || [], back.visits || [])).forEach(r => { if (reply[r.kind]) reply[r.kind].push({ id: r.id, gone: true, updated: r.updated }); });
  }
  return reply;
}

/* ---------- Tabs: found by their name, columns by the title in row 1 ---------- */
function open(kind) {
  const plan = TABS[kind], book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(plan.tab);
  if (!sheet) {
    sheet = book.insertSheet(plan.tab, kind === "places" ? 0 : kind === "visits" && book.getSheetByName(TABS.places.tab) ? 1 : kind === "visits" ? 0 : book.getNumSheets());
    sheet.getRange(1, 1, 1, plan.head.length).setValues([plan.head]).setFontWeight("bold");
    sheet.setFrozenRows(1);
    plan.head.forEach((name, n) => sheet.getRange(2, n + 1, sheet.getMaxRows() - 1, 1).setNumberFormat({ When: "ddd m/d/yyyy h:mm am/pm", Added: "m/d/yyyy", Latitude: "0.00000", Longitude: "0.00000", Updated: "0", Change: "0" }[name] || "@"));   // @: plain text, so that a name such as 1-2 doesn't turn into a date
    plan.wide.forEach((w, n) => sheet.setColumnWidth(n + 1, w));
    sheet.hideColumns(plan.head.length - plan.hide + 1, plan.hide);
    if (kind === "gone") sheet.hideSheet();
  }
  const width = sheet.getLastColumn(), head = width ? sheet.getRange(1, 1, 1, width).getValues()[0].map(String) : [], at = {};
  plan.head.forEach(name => { if (head.indexOf(name) < 0) { head.push(name); sheet.getRange(1, head.length).setValue(name); } at[name] = head.indexOf(name); });
  return { kind: kind, plan: plan, sheet: sheet, at: at, width: head.length };
}
const size = t => Math.max(0, t.sheet.getLastRow() - 1);
function block(t, first, rows, names) {   // these columns of these rows, as a list of { title: value }
  if (rows < 1) return [];
  const places = names.map(n => t.at[n]), left = Math.min.apply(null, places), right = Math.max.apply(null, places);
  return t.sheet.getRange(first + 2, left + 1, rows, right - left + 1).getValues().map(line => { const v = {}; names.forEach(n => { v[n] = line[t.at[n] - left]; }); return v; });
}
function write(t, row, list) {   // list: { title: value } for each row, all with the same titles. Your own columns stay as they are.
  const names = Object.keys(list[0]).sort((a, b) => t.at[a] - t.at[b]);
  for (let n = 0; n < names.length;) {
    let to = n + 1; while (to < names.length && t.at[names[to]] === t.at[names[to - 1]] + 1) to++;
    const run = names.slice(n, to);
    t.sheet.getRange(row + 2, t.at[run[0]] + 1, list.length, run.length).setValues(list.map(v => run.map(name => v[name])));
    n = to;
  }
}
function append(t, list) {
  if (!list.length) return;
  const last = size(t), more = last + 1 + list.length - t.sheet.getMaxRows();
  if (more > 0) t.sheet.insertRowsAfter(t.sheet.getMaxRows(), more + 200);
  write(t, last, list);
}

/* ---------- Settings ---------- */
function setting(t, id) { const found = block(t, 0, size(t), ["Value", "ID"]).filter(v => v.ID === id)[0]; return found ? String(found.Value).trim() : ""; }
function keep(t, id, name, value) {
  const n = block(t, 0, size(t), ["ID"]).findIndex(v => v.ID === id), line = { Setting: name, Value: String(value), ID: id };
  if (n < 0) append(t, [Object.assign(line, { Updated: "", Change: "" })]); else write(t, n, [line]);
}

/* ---------- Rows: the newest change wins ---------- */
function save(kind, list, change) {   // gives back the ids where the sheet already has something newer
  const t = open(kind), rows = {}, back = [], add = [], cut = [], tombs = [], marks = block(t, 0, size(t), MARKS);
  marks.forEach((m, n) => { if (m.ID) rows[m.ID] = n; });
  let gone = null;
  const buried = id => { if (!gone) { gone = {}; const g = open("gone"); block(g, 0, size(g), MARKS).forEach(m => { gone[m.ID] = Math.max(gone[m.ID] || 0, Number(m.Updated)); }); } return gone[id] || 0; };
  list.forEach(r => {
    const id = String(r.id || ""), n = rows[id], updated = Number(r.updated) || 0;
    if (!/^[a-z0-9][\w-]{2,39}$/i.test(id)) return;
    if (n !== undefined && Number(marks[n].Updated) >= updated || n === undefined && buried(id) >= updated) { back.push(id); return; }
    if (r.gone) { if (n !== undefined) cut.push(n); tombs.push({ What: kind, Name: text(r.name), ID: id, Updated: updated, Change: change }); return; }
    const line = Object.assign(t.plan.row(r), { ID: id, Updated: updated, Change: change });
    if (n === undefined) add.push(line); else write(t, n, [line]);
  });
  append(t, add);
  cut.sort((a, b) => b - a).forEach(n => t.sheet.deleteRow(n + 2));
  if (tombs.length) append(open("gone"), tombs);
  return back;
}
function changed(kind, since, also) {
  const t = open(kind), marks = block(t, 0, size(t), MARKS), hits = [];
  marks.forEach((m, n) => { if (m.ID && (Number(m.Change) > since || also.indexOf(m.ID) >= 0)) hits.push(n); });
  if (!hits.length) return [];
  const first = hits[0], rows = block(t, first, hits[hits.length - 1] - first + 1, t.plan.head);
  return hits.map(n => { const v = rows[n - first], r = t.plan.read(v); return r && Object.assign(r, { id: String(v.ID), updated: Number(v.Updated) }); }).filter(Boolean);
}

/* ---------- Edits by hand reach the phones, too ---------- */
function onEdit(e) {
  const kind = ["places", "visits"].filter(k => TABS[k].tab === e.range.getSheet().getName())[0];
  if (!kind) return;
  const first = Math.max(2, e.range.getRow()), rows = Math.min(e.range.getLastRow(), first + 1999) - first + 1;
  if (rows < 1) return;
  const lock = LockService.getScriptLock(); lock.tryLock(20000);
  try {
    const t = open(kind), settings = open("shared"), change = (Number(setting(settings, "change")) || 0) + 1, now = Date.now(), list = block(t, first - 2, rows, t.plan.head);
    const byName = {}; if (kind === "visits") { const p = open("places"); block(p, 0, size(p), ["Property", "ID"]).forEach(v => { byName[String(v.Property).trim().toLowerCase()] = v.ID; }); }
    list.forEach((v, n) => {
      if (!t.plan.read(v)) return;
      const line = { ID: v.ID || (kind === "places" ? "p" : "v") + Utilities.getUuid().replace(/-/g, "").slice(0, 11), Updated: Math.max(now, (Number(v.Updated) || 0) + 1), Change: change };
      if (kind === "visits") line["Property ID"] = byName[String(v.Property).trim().toLowerCase()] || v["Property ID"];
      write(t, first - 2 + n, [line]);
    });
    keep(settings, "change", "Changes so far", change);
  } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

/* ---------- Values ---------- */
function text(v) { v = String(v === null || v === undefined ? "" : v).slice(0, 4000); return /^[=+\-@']/.test(v) ? "'" + v : v; }   // the ' keeps a name such as =A1 from turning into a formula
function number(v) { return v === null || v === undefined || v === "" || isNaN(Number(v)) ? "" : Number(v); }
function time(v) { const ms = v instanceof Date ? v.getTime() : v ? Date.parse(v) : NaN; return isNaN(ms) ? 0 : ms; }
