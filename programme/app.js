const $ = (s) => document.querySelector(s),
  out = $("#results"),
  modal = $("dialog");
const params = new URLSearchParams(location.search),
  display = params.get("view") === "display";
if (display) document.body.className = "display";
const embedded = !display && params.get("embed") === "1";
if (embedded) {
  document.querySelector("header").remove();
  document.body.classList.add("embedded");
  if (window.parent !== window) {
    let host;
    window.addEventListener("message", (event) => {
      if (event.source !== window.parent || event.data?.type !== "wsw:viewport")
        return;
      const { top, height } = event.data;
      if (!Number.isFinite(top) || !Number.isFinite(height) || height <= 0)
        return;
      if (!host) {
        host = event.origin === "null" ? "*" : event.origin;
        new ResizeObserver(() => {
          window.parent.postMessage(
            {
              type: "wsw:height",
              height: document.body.getBoundingClientRect().height,
            },
            host,
          );
        }).observe(document.body);
      }
      document.body.style.setProperty("--host-top", Math.max(0, top) + "px");
      document.body.style.setProperty("--host-height", height + "px");
    });
  }
}
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const dayLabel = (d) =>
  d
    ? new Date(d + "T12:00Z").toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "Europe/Helsinki",
      })
    : "Date TBC";
const range = (t) => time(t.start) + (t.end != null ? "–" + time(t.end) : "");
const hallName = (h) =>
  order.includes(h)
    ? h === "EXPO" || h === "POP"
      ? halls[h]
      : "Hall " + h
    : h || "Hall TBC";
const hall = (h) =>
  h
    ? '<button class="hall" data-hall="' +
      esc(h) +
      '">⌖ ' +
      esc(hallName(h)) +
      "</button>"
    : "Hall TBC";
const topics = {
  "Earth observation":
    /\bEO\b|SAR |GeoAI|Copernicus|climate|carbon|monitoring/i,
  Education: /student|edu|talent|curriculum/i,
  "Space science":
    /solar|magneto|lunar|planet|stellar|science|ionosphere|weather/i,
  "Security & policy": /defen|security|military|policy|resilien|regulation/i,
  Navigation: /GNSS|PNT/,
};
function read(key) {
  try {
    return JSON.parse(localStorage.getItem("wsw27." + key));
  } catch {
    return null;
  }
}
function write(key, v) {
  try {
    localStorage.setItem("wsw27." + key, JSON.stringify(v));
  } catch {
    $("#status").textContent = "Local storage unavailable";
  }
}
let saved = new Set(read("saved") || []),
  data,
  view = embedded ? 4 : 0,
  day = "",
  slot = "",
  room = "",
  topic = "",
  query = "",
  busy = false;
const star = (t) =>
  '<button class="star" data-save="' +
  esc(t.key) +
  '" aria-label="Save ' +
  esc(t.title) +
  '" aria-pressed="' +
  saved.has(t.key) +
  '">' +
  (saved.has(t.key) ? "★" : "☆") +
  "</button>";
const link = (t) =>
  '<a href="#' + encodeURIComponent(t.key) + '">' + esc(t.title) + "</a>";
const pdf = (t) =>
  t.pdf
    ? '<a class="pdf" target="_blank" rel="noopener noreferrer" href="' +
      esc(t.pdf) +
      '">PDF ↗</a>'
    : "";
const unique = (a) => [...new Set(a)];
function row(t, compact = false, conflict = false) {
  return (
    '<article><div class="when">' +
    (compact ? "" : dayLabel(t.day) + "<br>") +
    time(t.start) +
    "</div><div>" +
    link(t) +
    " " +
    pdf(t) +
    "<small>" +
    esc(t.person || "Presenter TBC") +
    "</small>" +
    (compact
      ? ""
      : "<small>" + hall(t.hall) + " · " + link(t.session) + "</small>") +
    (conflict ? "<mark>Overlap</mark>" : "") +
    "</div>" +
    star(t) +
    "</article>"
  );
}
function card(
  s,
  conflict = false,
  expanded = true,
  showDate = view === 2 || view === 3,
) {
  return (
    '<section class="card"><div class="cap">' +
    star(s) +
    (s.isBreak && !s.hall ? esc(s.eventType) : hall(s.hall)) +
    " · " +
    (showDate
      ? '<strong class="eventDate">' + dayLabel(s.day) + "</strong> · "
      : "") +
    range(s) +
    "<h3>" +
    link(s) +
    "</h3>" +
    (conflict ? "<mark>Overlap</mark>" : "") +
    "</div>" +
    (expanded ? s.talks.map((t) => row(t, true)).join("") : "") +
    (expanded && s.posters.length
      ? "<details><summary>Related posters (" +
        s.posters.length +
        ")</summary>" +
        s.posters.map((t) => row(t)).join("") +
        "</details>"
      : "") +
    "</section>"
  );
}
function select(id, label, values, current, format = (x) => x) {
  return (
    "<label>" +
    label +
    '<select id="' +
    id +
    '">' +
    values
      .map(
        (x) =>
          '<option value="' +
          esc(x) +
          '" ' +
          (current === x ? "selected" : "") +
          ">" +
          esc(format(x)) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function dayButtonLabel(d) {
  if (!d) return "All days";
  const date = new Date(d + "T12:00Z");
  const format = (options) =>
    date.toLocaleDateString("en-GB", {
      timeZone: "Europe/Helsinki",
      ...options,
    });
  return (
    "<strong>" +
    format({ weekday: "long" }) +
    "</strong><span>" +
    format({ day: "numeric", month: "short" }) +
    "</span>"
  );
}
function dayButtons(days, current, all = false) {
  return (
    '<div class="days" role="group" aria-label="Conference day">' +
    (all ? ["", ...days] : days)
      .map(
        (d) =>
          '<button data-day="' +
          d +
          '" aria-pressed="' +
          (current === d) +
          '">' +
          dayButtonLabel(d) +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function compactSession(s) {
  return (
    '<div class="compact">' +
    (s.isBreak && !s.hall ? esc(s.eventType) : hall(s.hall)) +
    link(s) +
    star(s) +
    "</div>"
  );
}
// Group for browsing only. The session objects retain their precise intervals.
function programmeRows(today) {
  const rows = [];
  const add = (s, social = false) => {
    const row = { start: s.start, end: s.end, social, items: [s] };
    rows.push(row);
    return row;
  };
  function join(row, s) {
    row.items.push(s);
    row.start = Math.min(row.start, s.start);
    row.end = Math.max(row.end || 0, s.end || 0) || null;
  }
  const timed = today.filter((s) => s.start != null);
  const lunch = (s) => /lunch/i.test(s.title);
  for (const s of timed.filter((s) => s.isBreak || lunch(s))) {
    const row = rows.find(
      (r) =>
        r.social &&
        lunch(r.items[0]) === lunch(s) &&
        (s.start < r.end || s.start - r.start <= 15),
    );
    if (row) join(row, s);
    else add(s, true);
  }
  for (const row of rows) row.breakEnd = row.end;
  const regular = [];
  for (const s of timed.filter((s) => !s.isBreak && !lunch(s))) {
    const during = rows.find(
      (r) =>
        s.start >= r.start &&
        s.start < r.breakEnd &&
        ((s.end != null && s.end <= r.breakEnd) ||
          s.hall === "POP" ||
          /side event|pop.up/i.test(s.eventType)),
    );
    if (during) join(during, s);
    else regular.push(s);
  }
  // Start with the busiest times so staggered starts on either side stay together.
  const starts = unique(regular.map((s) => s.start));
  const count = (t) => regular.filter((s) => s.start === t).length;
  const anchors = [];
  for (const t of starts.sort((a, b) => count(b) - count(a)))
    if (!anchors.some((a) => Math.abs(a - t) <= 15)) anchors.push(t);
  const groups = new Map();
  for (const s of regular) {
    const nearest = anchors.reduce((a, b) =>
      Math.abs(a - s.start) <= Math.abs(b - s.start) ? a : b,
    );
    if (groups.has(nearest)) join(groups.get(nearest), s);
    else groups.set(nearest, add(s));
  }
  // A standalone pop-up can start midway through an existing hall block.
  for (const row of groups.values()) {
    if (!row.items.every((s) => s.hall === "POP")) continue;
    const host = [...groups.values()]
      .filter((r) =>
        r.items.some(
          (s) => s.hall !== "POP" && s.start <= row.start && row.start < s.end,
        ),
      )
      .at(-1);
    if (host) {
      row.items.forEach((s) => join(host, s));
      rows.splice(rows.indexOf(row), 1);
    }
  }
  const pending = today.filter((s) => s.start == null);
  if (pending.length) rows.push({ start: null, end: null, items: pending });
  rows.sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity));
  for (const row of rows) {
    if (!row.social)
      row.items.sort((a, b) => order.indexOf(a.hall) - order.indexOf(b.hall));
    row.label = time(row.start);
    row.key = row.label + (row.social ? "-social" : "");
    row.kind = row.social
      ? row.items.some(lunch)
        ? "Lunch"
        : "Social & breaks"
      : "";
  }
  return rows;
}
function programme(today) {
  const now = helsinki(),
    rows = programmeRows(today),
    times = rows.map((r) => r.key);
  if (slot !== null && !times.includes(slot)) {
    const current =
      day === now.day &&
      rows
        .filter((r) =>
          r.items.some(
            (s) =>
              s.start != null && s.start <= now.minute && s.end > now.minute,
          ),
        )
        .at(-1);
    const next =
      day === now.day &&
      rows.find((r) => r.start != null && r.start > now.minute);
    const lastBlock =
      day === now.day && rows.filter((r) => r.start != null).at(-1);
    slot = (current || next || lastBlock || rows[0]).key;
  }
  const offsets = new Map(
    [...out.querySelectorAll(".track")].map((el) => [
      el.dataset.row,
      el.scrollLeft,
    ]),
  );
  const date = new Date(day + "T12:00Z");
  const weekday = date.toLocaleDateString("en-GB", {
    weekday: "long",
    timeZone: "Europe/Helsinki",
  });
  const calendar = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Helsinki",
  });
  const barOffset = $(".slots")?.scrollLeft || 0;
  const bar =
    '<div class="timebar"><strong>' +
    dayLabel(day) +
    '</strong><div class="slots" role="group" aria-label="Session start time">' +
    times
      .map(
        (t, i) =>
          '<button data-time="' +
          t +
          '" aria-controls="group' +
          i +
          '" aria-pressed="' +
          (slot === t) +
          '">' +
          rows[i].label +
          (rows[i].social ? " · " + rows[i].kind : "") +
          "</button>",
      )
      .join("") +
    "</div></div>";
  out.innerHTML =
    bar +
    times
      .map((t, i) => {
        const { items: group, end, label, kind } = rows[i],
          open = t === slot;
        return (
          '<section class="block"><div class="browse"><button class="toggle" data-slot="' +
          t +
          '" aria-expanded="' +
          open +
          '" aria-controls="group' +
          i +
          '">' +
          (open ? "▾ " : "▸ ") +
          weekday +
          " " +
          label +
          (end ? "–" + time(end) : "") +
          " <span>" +
          calendar +
          " · " +
          (kind ||
            group.length + " session" + (group.length === 1 ? "" : "s")) +
          "</span></button>" +
          (group.length > 1 ? arrows() : "") +
          '</div><div id="group' +
          i +
          '" class="track ' +
          (open ? "expanded" : "closed") +
          '" data-row="' +
          day +
          "-" +
          t +
          '" tabindex="0" role="region" aria-label="Programme block at ' +
          label +
          '">' +
          group.map((s) => card(s, false, open)).join("") +
          "</div></section>"
        );
      })
      .join("");
  for (const track of out.querySelectorAll(".track"))
    track.scrollLeft = offsets.get(track.dataset.row) || 0;
  const barEl = $(".slots"),
    active = barEl.querySelector("[aria-pressed=true]");
  barEl.scrollLeft = barOffset;
  if (
    active &&
    (active.offsetLeft < barEl.scrollLeft ||
      active.offsetLeft + active.offsetWidth >
        barEl.scrollLeft + barEl.clientWidth)
  )
    barEl.scrollLeft =
      active.offsetLeft - (barEl.clientWidth - active.offsetWidth) / 2;
}
function arrows() {
  return '<button aria-label="Previous hall" data-step="-1">←</button><button aria-label="Next hall" data-step="1">→</button>';
}
function conflicts(today) {
  return today.flatMap((a, i) =>
    today
      .slice(i + 1)
      .filter((b) => a.hall && a.hall === b.hall && overlap(a, b))
      .map((b) => ({
        a,
        b,
        start: Math.max(a.start, b.start),
        end: Math.min(a.end, b.end),
      })),
  );
}
function overview(today, clashes) {
  const old = $(".matrix"),
    x = old?.scrollLeft || 0,
    y = old?.scrollTop || 0;
  const timed = today.filter((s) => s.start != null && s.end > s.start);
  const pending = today.filter((s) => !timed.includes(s));
  const rooms = unique([...order, ...today.map((s) => s.hall)]).filter((h) =>
    today.some((s) => !s.isBreak && s.hall === h),
  );
  const first = Math.floor(Math.min(...timed.map((s) => s.start)) / 30) * 30;
  const last = Math.ceil(Math.max(...timed.map((s) => s.end)) / 30) * 30;
  const scale = 1.2; // pixels per scheduled minute
  let axis = "";
  for (let m = first; m < last; m += 30)
    axis += '<div class="tick">' + time(m) + "</div>";
  const bands = timed
    .filter((s) => s.isBreak)
    .map(
      (s, i, all) =>
        '<div class="breakBand" style="top:' +
        ((s.start - first) * scale + 46) +
        "px;height:" +
        (s.end - s.start) * scale +
        'px"><div style="transform:translateY(' +
        (all.filter((a) => a.start < s.end && a.end > s.start).indexOf(s) -
          (all.filter((a) => a.start < s.end && a.end > s.start).length - 1) /
            2) *
          32 +
        'px)">' +
        link(s) +
        " <span>" +
        range(s) +
        "</span>" +
        star(s) +
        "</div></div>",
    )
    .join("");
  const columns = rooms
    .map((h, i) => {
      const cells = timed.filter((s) => !s.isBreak && s.hall === h);
      const stripes = clashes
        .filter((c) => c.a.hall === h)
        .map(
          (c) =>
            '<div class="stripe" style="top:' +
            ((c.start - first) * scale + 46) +
            "px;height:" +
            (c.end - c.start) * scale +
            'px"></div>',
        )
        .join("");
      return (
        '<div class="lane"><div class="roomHead">' +
        hall(h) +
        "</div>" +
        cells
          .map(
            (s) =>
              '<div class="event tint' +
              (i % 4) +
              (s.end - s.start <= 25 ? " brief" : "") +
              (clashes.some((c) => c.a === s || c.b === s)
                ? " collision"
                : "") +
              '" style="top:' +
              ((s.start - first) * scale + 46) +
              "px;height:" +
              ((s.end - s.start) * scale - 2) +
              'px">' +
              star(s) +
              '<a href="#' +
              encodeURIComponent(s.key) +
              '"><small>' +
              range(s) +
              "</small>" +
              esc(s.title) +
              "</a></div>",
          )
          .join("") +
        stripes +
        "</div>"
      );
    })
    .join("");
  out.innerHTML =
    (timed.length
      ? '<div class="browse"><strong>' +
        today.length +
        " sessions · Helsinki time</strong>" +
        (rooms.length > 1 ? arrows() : "") +
        '</div><div class="matrix" tabindex="0" role="region" aria-label="Sessions by hall and time"><div class="timeline" style="--half-hour:' +
        scale * 30 +
        'px"><div class="axis"><div class="roomHead">Time</div>' +
        axis +
        "</div>" +
        bands +
        columns +
        '<div id="now" hidden data-first="' +
        first +
        '" data-last="' +
        last +
        '" data-scale="' +
        scale +
        '"></div></div></div>'
      : "") +
    (pending.length
      ? "<h3>Timing to be confirmed</h3>" +
        pending
          .map((s) => "<div>" + range(s) + compactSession(s) + "</div>")
          .join("")
      : "");
  if ($(".matrix")) {
    $(".matrix").scrollTo(x, y);
    updateLine();
  }
}
function updateLine() {
  const line = $("#now");
  if (!line) return;
  const now = helsinki(),
    { first, last, scale } = line.dataset;
  line.hidden = day !== now.day || now.minute < first || now.minute >= last;
  line.style.top = 46 + (now.minute - first) * scale + "px";
}
setInterval(updateLine, 15000);
// Only extract the marked sponsor section. The organisers reuse its HTML ID.
async function expo() {
  if (out.querySelector(".expo")) return;
  const panel = document.createElement("section");
  panel.className = "expo";
  panel.textContent = "Loading partners…";
  out.replaceChildren(panel);
  try {
    const response = await fetch("../index.html", {
      cache: "no-cache",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error(response.status);
    const source = await response.text();
    const section = source.match(
      /<!--\s*SPONSOR section start\s*-->([\s\S]*?)<!--\s*SPONSOR section end\s*-->/i,
    );
    if (!section) throw Error("Sponsor section missing");
    const template = document.createElement("template");
    template.innerHTML = section[1];
    const groups = document.createDocumentFragment();
    for (const row of template.content.querySelectorAll("#expologos > .row")) {
      const group = document.createElement("section");
      const title = document.createElement("h2");
      title.textContent =
        row.querySelector("span")?.textContent.trim().replace(/:$/, "") ||
        "Partners";
      group.append(title);
      for (const logo of row.querySelectorAll("img[src]")) {
        const src = new URL(logo.getAttribute("src"), response.url);
        if (!/^https?:$/.test(src.protocol)) continue;
        const href = logo.closest("a")?.getAttribute("href");
        const url = href ? new URL(href, response.url) : null;
        const linked = url && /^https?:$/.test(url.protocol);
        const box = document.createElement(linked ? "a" : "span");
        if (linked) {
          box.href = url.href;
          box.target = "_blank";
          box.rel = "noopener noreferrer";
        }
        const img = new Image();
        img.alt =
          logo.alt && logo.alt !== "..."
            ? logo.alt
            : linked
              ? url.hostname.replace(/^www\./, "")
              : src.pathname.split("/").pop().split(".")[0];
        img.src = src.href;
        box.append(img);
        group.append(box);
      }
      if (group.childElementCount > 1) groups.append(group);
    }
    if (!groups.childElementCount) throw Error("No partners found");
    panel.replaceChildren(groups);
  } catch (error) {
    console.warn(error);
    panel.innerHTML =
      'Partner logos unavailable. <a target="_blank" rel="noopener noreferrer" href="../index.html#sponsorlogos">View partners on the workshop website</a>';
  }
}
let category = "everything",
  listDay = "";
const categories = {
  everything: ["Everything", (t) => !t.talks || !t.talks.length],
  sessions: ["All sessions", (t) => !!t.talks],
  talks: ["All talks", (t) => !t.talks && !t.poster],
  posters: ["All posters", (t) => t.poster],
  social: ["Social events", (t) => t.isBreak],
  side: ["Side events", (t) => /^side event$/i.test(t.eventType)],
};
function searchControls(days) {
  const buttons = Object.entries(categories)
    .map(
      ([key, [name]]) =>
        '<button data-category="' +
        key +
        '" aria-pressed="' +
        (key === category) +
        '">' +
        name +
        "</button>",
    )
    .join("");
  return (
    '<div class="searchPanel"><label>Search the programme<input type="search" id="query" placeholder="Title, presenter or session" value="' +
    esc(query) +
    '"></label>' +
    select(
      "topic",
      "Topic",
      ["", ...Object.keys(topics)],
      topic,
      (x) => x || "All topics",
    ) +
    select("listDay", "Day", ["", ...days], listDay, (d) =>
      d ? dayLabel(d) : "All days",
    ) +
    select(
      "room",
      "Hall",
      [
        "",
        ...unique([
          ...order,
          ...data.sessions.map((s) => s.hall).filter(Boolean),
        ]),
      ],
      room,
      (x) => (x ? hallName(x) : "All halls"),
    ) +
    '<div class="categories" role="group" aria-label="Programme category">' +
    buttons +
    "</div></div>"
  );
}
function searchProgramme(sessions, items) {
  const related = new Map();
  for (const s of sessions)
    for (const p of s.posters) {
      if (!related.has(p.id)) related.set(p.id, []);
      related.get(p.id).push(s.title);
    }
  const term = query.trim().toLowerCase();
  const hits = [...sessions, ...items]
    .filter(categories[category][1])
    .filter((t) => {
      if ((room && room !== t.hall) || (listDay && listDay !== t.day))
        return false;
      const names = [
        (t.session || t).title,
        ...(t.poster ? related.get(t.id) || [] : []),
      ];
      if (topic && !names.some((name) => topics[topic].test(name)))
        return false;
      const fields = [t.title, t.person, t.abstract, ...names];
      if (term && t.talks)
        for (const talk of t.talks)
          fields.push(talk.title, talk.person, talk.abstract);
      return fields.join(" ").toLowerCase().includes(term);
    })
    .sort(compare);
  out.innerHTML =
    '<div class="resultCount" role="status">' +
    hits.length +
    " result" +
    (hits.length === 1 ? "" : "s") +
    "</div>" +
    (hits
      .map((t) => (t.talks ? card(t, false, false, true) : row(t)))
      .join("") || "No matches. Try another category or clear a filter.");
}
function render(reset = false) {
  if (!data) return;
  if (display) return screenView();
  const { sessions, items } = data,
    days = unique(sessions.map((s) => s.day));
  if (!day || !days.includes(day))
    day = days.includes(helsinki().day) ? helsinki().day : days[0];
  const activeDay = view === 0 || view === 4 ? day : view === 2 ? listDay : "";
  document.body.dataset.weekday = activeDay
    ? new Date(activeDay + "T12:00Z").getUTCDay()
    : "";
  const selected = sessions.filter((s) => saved.has(s.key));
  const picks = [
    ...selected,
    ...items.filter((t) => saved.has(t.key) && !selected.includes(t.session)),
  ].sort(compare);
  $("nav").innerHTML = [
    "Programme",
    "Overview",
    "Search & Explore",
    "EXPO",
    "★ My programme (" + picks.length + ")",
  ]
    .map(
      (v, i) =>
        '<button data-view="' +
        [0, 4, 2, 5, 3][i] +
        '" aria-pressed="' +
        (view === [0, 4, 2, 5, 3][i]) +
        '">' +
        v +
        "</button>",
    )
    .join("");
  if (reset)
    $("#filters").innerHTML =
      view === 0 || view === 4
        ? dayButtons(days, day)
        : view === 2
          ? searchControls(days)
          : "";
  if (view === 5) return expo();
  if (view === 0 || view === 4) {
    const today = sessions.filter((s) => s.day === day);
    const clashes = conflicts(today);
    if (view === 0) programme(today);
    else overview(today, clashes);
    out.insertAdjacentHTML(
      "afterbegin",
      clashes
        .map(
          ({ a, b, start, end }) =>
            '<div class="warning"><strong>Double booking · ' +
            range({ start, end }) +
            "</strong> " +
            hall(a.hall) +
            "<div>" +
            range(a) +
            " · " +
            link(a) +
            "</div><div>" +
            range(b) +
            " · " +
            link(b) +
            "</div></div>",
        )
        .join(""),
    );
  } else if (view === 3) {
    out.innerHTML =
      picks
        .map((t) => {
          const clash = picks.some(
            (x) =>
              x !== t &&
              overlap(x, t) &&
              !(t.poster && x.poster && t.session === x.session),
          );
          return t.talks ? card(t, clash) : row(t, false, clash);
        })
        .join("") || "Use ☆ to save talks and sessions on this device.";
  } else {
    searchProgramme(sessions, items);
  }
}
function detail() {
  if (!data || display) return;
  if (!location.hash) {
    modal.close();
    return;
  }
  const key = location.hash.slice(1),
    found = [...data.sessions, ...data.items].filter(
      (t) => encodeURIComponent(t.key) === key,
    );
  $("#detail").innerHTML =
    '<h2 id="heading">Programme details</h2>' +
    (found
      .map((t) =>
        t.talks
          ? card(t, false, true, true)
          : row(t) +
            "<p>" +
            range(t) +
            " · Save session " +
            star(t.session) +
            "</p>" +
            (t.abstract
              ? "<details><summary>Abstract</summary>" +
                esc(t.abstract) +
                "</details>"
              : ""),
      )
      .join("") || "Item unavailable");
  modal.showModal();
}
window.onhashchange = detail;
modal.onclose = () => {
  if (location.hash)
    history.replaceState(null, "", location.pathname + location.search);
};
const mapDialog = document.createElement("dialog");
mapDialog.className = "venue";
mapDialog.setAttribute("aria-labelledby", "mapTitle");
document.body.append(mapDialog);
function showPlan(id) {
  const point = Object.hasOwn(plans, id) ? plans[id] : null;
  const [x, y, floor, note] = point || [];
  const pin = point
    ? '<span class="pin" aria-hidden="true" style="left:' +
      (100 * x) / 807 +
      "%;top:" +
      (100 * y) / 926 +
      '%"></span>'
    : "";
  mapDialog.innerHTML =
    '<form method="dialog"><button>Close ×</button></form><h2 id="mapTitle">' +
    esc(hallName(id)) +
    "</h2>" +
    "<div>Messukeskus" +
    (point ? " · Floor " + floor : " · Location not marked on this plan") +
    "</div>" +
    (note ? "<p>" + esc(note) + "</p>" : "") +
    '<div class="mapTools"><button aria-pressed="false">Zoom in</button><a href="Floor_plan_2027.png" target="_blank" rel="noopener">Full image ↗</a></div>' +
    '<div class="mapScroll" tabindex="0" aria-label="Venue floor plan"><div class="map"><img src="Floor_plan_2027.png" width="807" height="926" alt="Messukeskus floor plan. Level 2 above, level 1 below.">' +
    pin +
    "</div></div>";
  const viewport = mapDialog.querySelector(".mapScroll"),
    map = viewport.firstChild;
  function center() {
    viewport.scrollTo(
      (point ? x / 807 : 0.5) * map.offsetWidth - viewport.clientWidth / 2,
      (point ? y / 926 : 0.5) * map.offsetHeight - viewport.clientHeight / 2,
    );
  }
  mapDialog.querySelector(".mapTools button").onclick = (e) => {
    const zoom = map.classList.toggle("zoom");
    e.currentTarget.textContent = zoom ? "Fit width" : "Zoom in";
    e.currentTarget.setAttribute("aria-pressed", String(zoom));
    center();
  };
  mapDialog.showModal();
  center();
}
document.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.category) {
    category = d.category;
    document
      .querySelectorAll("[data-category]")
      .forEach((el) => el.setAttribute("aria-pressed", String(el === b)));
    render();
    return;
  }
  if (d.hall) return showPlan(d.hall);
  if (d.step)
    return (
      b.closest(".block")?.querySelector(".track") || $(".matrix")
    ).scrollBy({
      left:
        Number(d.step) *
        ($(".matrix")
          ? $(".lane").offsetWidth
          : $(".track .card").offsetWidth + 12),
      behavior: "smooth",
    });
  if (d.save) {
    saved.has(d.save) ? saved.delete(d.save) : saved.add(d.save);
    write("saved", [...saved]);
    const scope = b.closest("dialog") || out,
      pos = [...scope.querySelectorAll("[data-save]")].indexOf(b);
    render();
    if (modal.open) detail();
    scope.querySelectorAll("[data-save]")[pos]?.focus({ preventScroll: true });
  }
  if (d.time || d.slot) {
    const t = d.time || d.slot;
    slot = d.time || (slot === t ? null : t);
    render();
    const target = document.querySelector('[data-slot="' + t + '"]');
    const focus = d.time
      ? document.querySelector('[data-time="' + t + '"]')
      : target;
    focus.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  }
  if (d.day != null || d.view != null) {
    if (d.day != null) {
      if (view === 2) listDay = d.day;
      else {
        day = d.day;
        slot = "";
      }
    } else view = Number(d.view);
    render(true);
    $(
      d.day != null ? ".days [aria-pressed=true]" : "nav [aria-pressed=true]",
    ).focus({ preventScroll: true });
  }
};
$("#filters").oninput = (e) => {
  let { id, value } = e.target;

  if (id === "listDay") listDay = value;
  if (id === "room") room = value;
  if (id === "topic") topic = value;
  if (id === "query") query = value;
  render();
};
function hallUrl(h, id) {
  return (
    "?view=display&amp;hall=" +
    encodeURIComponent(h) +
    (id ? "&amp;preview=" + encodeURIComponent(id) : "")
  );
}
function hallDirectory(h, sessions) {
  const rooms = order
    .map(
      (room) =>
        '<a href="' +
        hallUrl(room) +
        '" ' +
        (room === h ? 'aria-current="page"' : "") +
        ">" +
        esc(hallName(room)) +
        "</a>",
    )
    .join("");
  let date = "";
  const links = sessions
    .map((s) => {
      const heading = date === s.day ? "" : "<h3>" + dayLabel(s.day) + "</h3>";
      date = s.day;
      return (
        heading +
        '<div class="sessionChoice"><a href="' +
        hallUrl(h, s.id) +
        '"><time>' +
        range(s) +
        "</time>" +
        esc(s.title) +
        '</a><a href="./#' +
        encodeURIComponent(s.key) +
        '" aria-label="Programme details for ' +
        esc(s.title) +
        '">Details ↗</a></div>'
      );
    })
    .join("");
  return (
    '<section class="hallDirectory"><div class="roomLinks">' +
    rooms +
    "</div><p>Select a session to preview the hall display at its scheduled start.</p>" +
    links +
    "</section>"
  );
}
function startHallHeader() {
  const header = $("header");
  header.lastElementChild.remove();
  header.insertAdjacentHTML(
    "beforeend",
    hall(params.get("hall")) +
      '<div class="liveClock"><time></time><span></span></div>',
  );
  const update = () => {
    const now = helsinki();
    $(".liveClock time").textContent =
      time(now.minute) + ":" + pad(Math.floor(now.minute * 60 + 0.001) % 60);
    $(".liveClock span").textContent = dayLabel(now.day) + " · Helsinki";
  };
  update();
  setInterval(update, 1000);
  loadPartners();
}
async function loadPartners() {
  try {
    const response = await fetch("../index.html", {
      cache: "no-cache",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error(response.status);
    const template = document.createElement("template");
    template.innerHTML = await response.text();
    const strip = document.createElement("div");
    strip.className = "partnerStrip";
    const logos = new Set();
    for (const logo of template.content.querySelectorAll(
      "section#sponsorlogos img[src]",
    )) {
      const url = new URL(logo.getAttribute("src"), response.url);
      if (!/^https?:$/.test(url.protocol) || logos.has(url.href)) continue;
      logos.add(url.href);
      const img = new Image();
      img.alt =
        logo.alt && logo.alt !== "..."
          ? logo.alt
          : url.pathname.split("/").pop().split(".")[0];
      img.src = url.href;
      strip.append(img);
    }
    if (!strip.children.length) throw Error("No logos");
    const gallery = document.createElement("aside");
    gallery.className = "partnerGallery";
    gallery.setAttribute("aria-label", "Sponsors and organisers");
    const belt = document.createElement("div");
    const copy = strip.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    belt.append(strip, copy);
    belt.style.animationDuration = logos.size * 2.6 + "s";
    gallery.append(belt);
    document.body.append(gallery);
  } catch (error) {
    console.warn(error);
    setTimeout(loadPartners, 300000);
  }
}
function scheduleTable(session, current, active, page) {
  const list = session.talks;
  if (!list.length)
    return '<p class="emptyTalks">No individual presentations listed.</p>';
  const pages = Math.ceil(list.length / 6);
  const index = pages > 1 ? page % pages : 0;
  const rows = list
    .slice(index * 6, index * 6 + 6)
    .map((t) => {
      const live = current && active(t);
      return (
        '<tr class="' +
        (live ? "onAir" : "") +
        '"><td>' +
        time(t.start) +
        "</td><td>" +
        esc(t.title) +
        "</td><td>" +
        esc(t.person || "Presenter TBC") +
        "</td></tr>"
      );
    })
    .join("");
  return (
    '<table class="hallSchedule"><thead><tr><th>Start</th><th>Topic' +
    (pages > 1 ? " · " + (index + 1) + " / " + pages : "") +
    "</th><th>Speaker</th></tr></thead><tbody>" +
    rows +
    "</tbody></table>"
  );
}

function upcomingSessions(sessions) {
  if (!sessions.length) return "";
  return (
    '<section class="upcoming"><h2>Next sessions</h2>' +
    sessions
      .map(
        (s) =>
          "<div><time>" +
          time(s.start) +
          "</time><span>" +
          esc(s.title) +
          "</span></div>",
      )
      .join("") +
    "</section>"
  );
}
let lastScreen = "";
function screenView() {
  const h = params.get("hall") || "";
  const sessions = data.sessions.filter((s) => !s.isBreak && s.hall === h);
  const preview = sessions.find((s) => s.id === params.get("preview"));
  const { day, minute } = preview
    ? { day: preview.day, minute: preview.start }
    : helsinki();
  const today = sessions.filter((s) => s.day === day && s.start != null);
  const active = (t) => t.start != null && t.start <= minute && minute < t.end;
  const current = preview || today.find(active),
    next = today.filter((s) => s.start > minute);
  const shown = current || next[0];
  const page = shown?.talks.length > 6 ? Math.floor(Date.now() / 15000) : 0;
  const signature = JSON.stringify([
    last,
    h,
    day,
    time(minute),
    preview?.id,
    page,
  ]);
  if (signature === lastScreen) return;
  lastScreen = signature;
  const state = !order.includes(h)
    ? "Unknown hall"
    : !today.length
      ? "No sessions today"
      : !next.length
        ? "End of day"
        : minute < today[0].start
          ? "Before opening"
          : "Break";
  out.innerHTML =
    (preview
      ? '<div class="previewBar">Preview · Scheduled start <a href="' +
        hallUrl(h) +
        '">Return to hall</a><a href="./#' +
        encodeURIComponent(preview.key) +
        '">Session details ↗</a></div>'
      : "") +
    '<div class="sessionMeta">' +
    dayLabel(day) +
    " · " +
    (current ? "Session" : state) +
    (shown ? " · " + (current ? "" : "Up next ") + range(shown) : "") +
    "</div>" +
    "<h1>" +
    esc(shown?.title || state) +
    "</h1>" +
    (shown ? scheduleTable(shown, current, active, page) : "") +
    upcomingSessions(next.filter((s) => s !== shown).slice(0, 2)) +
    (!preview && (!today.length || !order.includes(h))
      ? hallDirectory(h, sessions)
      : "");
}
let last;
function show(model, stamp, stale) {
  const firstLoad = !data;
  data = model;
  last = stamp;
  $("#status").textContent =
    (stale ? "Cached · checking for updates" : "Updated") +
    " · " +
    new Date(last).toLocaleString("en-GB", { timeZone: "Europe/Helsinki" }) +
    " Helsinki";
  $("#issues").innerHTML = data.issues.length
    ? "<summary>Schedule notes (" +
      data.issues.length +
      ")</summary>" +
      data.issues.map((x) => "<p>" + esc(x) + "</p>").join("")
    : "";
  render(true);
  if (!modal.open) detail();
  // Position the programme once. Refreshes must respect manual browsing.
  if (firstLoad && !display && !location.hash && view === 0) {
    const now = helsinki();
    if (
      day === now.day &&
      model.sessions.some(
        (s) =>
          s.day === day &&
          s.start != null &&
          s.start <= now.minute &&
          now.minute < s.end,
      )
    ) {
      $(".toggle[aria-expanded=true]")?.scrollIntoView({ block: "start" });
    }
  }
}
async function refresh() {
  if (busy) return;
  busy = true;
  try {
    const res = await fetch(feed, {
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) throw Error(res.status);
    const text = await res.text(),
      model = parse(text),
      stamp = Date.now();
    show(model, stamp, false);
    write("cache", { text, stamp });
  } catch (err) {
    console.warn(err);
    $("#status").textContent = last
      ? "Offline or refresh failed · Last updated " +
        new Date(last).toLocaleString("en-GB", {
          timeZone: "Europe/Helsinki",
        }) +
        " Helsinki"
      : "Programme unavailable · Retry refresh";
    if (!data) out.textContent = "Unable to load schedule.";
  } finally {
    busy = false;
  }
}
$("#refresh").onclick = refresh;
if (display) startHallHeader();
const cache = read("cache");
if (cache)
  try {
    show(parse(cache.text), cache.stamp, true);
  } catch {}
refresh();
setInterval(refresh, 300000);
if (display) setTimeout(() => location.reload(), 10 * 60 * 1000);
window.addEventListener("online", refresh);
if (display)
  setInterval(() => {
    if (data) screenView();
  }, 5000);

if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(console.warn);
