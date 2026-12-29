const feed =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vRG0J9eihOMwss0yZQtdrMxMq30YyHD1d02Ud3IFnNSw5gZz3FFiZguBH5gpHvHRkxd1Ara12CntWJ9/pub?gid=183378699&single=true&output=csv";
const halls = {
  "101AB": "1. HALL (101AB)",
  "101D": "2. HALL(101D)",
  "103B": "3. HALL(103B)",
  "103A": "4. HALL(103A)",
  102: "5. HALL(102)",
  215: "6. HALL(215)",
  216: "7. HALL(216)",
  EXPO: "EXPO Hall",
  POP: "POP-UP STAGE",
};
const order = [
  "101AB",
  "101D",
  "103B",
  "103A",
  "102",
  "215",
  "216",
  "EXPO",
  "POP",
];
// Label centres in the original 807 × 926 image.
const plans = {
  "101AB": [524,750,1,"The plan labels 101A. The full 101AB area is not marked."],
  "101D": [401,776,1],
  "103B": [482,626,1],
  "103A": [529,612,1],
  "102": [611,722,1],
  "215": [325,366,2],
  "216": [488,382,2],
  EXPO: [429,678,1],
  POP: [362,822,1,"Marker shows POP-UP. The plan also labels a separate Stage near 101A."]
};
function csv(text) {
  let rows = [],
    row = [],
    field = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n")) {
      row.push(field.trim());
      field = "";
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else field += c;
  }
  if (quoted) throw Error("Incomplete CSV");
  if (field || row.length) rows.push([...row, field.trim()]);
  return rows;
}
const pad = (n) => String(n).padStart(2, "0");
function date(s) {
  if (!/^\d\d?\/\d\d?\/\d{4}$/.test(s)) return "";
  let [d, m, y] = s.split("/").map(Number),
    iso = y + "-" + pad(m) + "-" + pad(d);
  return new Date(Date.UTC(y, m - 1, d)).toISOString().startsWith(iso)
    ? iso
    : "";
}
function minutes(s, duration = false) {
  if (!/^\d{1,2}:[0-5]\d(:[0-5]\d)?$/.test(s)) return null;
  let [h, m, v = 0] = s.split(":").map(Number);
  return duration || h < 24 ? h * 60 + m + v / 60 : null;
}
const time = (n) =>
  n == null
    ? "Time TBC"
    : pad(Math.floor(n / 60)) + ":" + pad(Math.floor(n % 60));
const compare = (a, b) =>
  a.day.localeCompare(b.day) ||
  (a.start ?? Infinity) - (b.start ?? Infinity) ||
  order.indexOf(a.hall) - order.indexOf(b.hall);
function parse(text) {
  const [head, ...rows] = csv(text),
    sessions = [],
    issues = [],
    items = [],
    related = [];
  if (head[0] !== "Session ID" || head[19] !== "inprogram")
    throw Error("Unexpected columns");
  let missing = 0,
    session;
  for (const [index, r] of rows.entries()) {
    const [
      id,
      ordinal,
      name,
      ,
      room,
      day,
      at,
      length,
      ref,
      ,
      title,
      person,
      pdf,
      n,
      poster,
      ,
      pt,
      pp,
      url,
      include,
    ] = r;
    const warn = (m) => issues.push("Row " + (index + 2) + " · " + m);
    const start = minutes(at),
      duration = minutes(length, true);
    let end = start != null && duration ? start + duration : null;
    // Column B also contains coordinator notes on presentation rows.
    if (include || (/^\d+$/.test(ordinal) && minutes(ref) != null)) {
      session = null;
      if (include !== "TRUE") continue;
      const hall = order.find((k) => halls[k] === room);
      if (!id || !date(day)) {
        warn("Missing session ID or invalid date");
        continue;
      }
      const eventType=r[9]||"Session", isBreak=/^(break|lunch|social)$/i.test(eventType);
      if (!hall && !isBreak) warn("Unknown or missing hall " + room);
      if (start == null || !duration || minutes(ref) !== end)
        warn(
          name +
            " — check start, duration and end (" +
            at +
            ", " +
            length +
            ", " +
            ref +
            ")",
        );
      if (minutes(ref) > start && start != null) end = minutes(ref);
      session = {
        key: "s" + id,eventType,isBreak,
        id,
        title: name || "Session " + id,
        hall: hall || room || "",
        day: date(day),
        start,
        end,
        talks: [],
        posters: [],
      };
      sessions.push(session);
      continue;
    }
    if (!ref && title) warn("No abstract ID for " + title);
    if (!session || (!ref && !poster)) continue;
    if (!id) {
      if (
        name !== session.title ||
        date(day) !== session.day ||
        room !== (halls[session.hall] || session.hall)
      ) {
        warn("Unmatched row");
        continue;
      }
      missing++;
    }
    if (id && id !== session.id) {
      warn("Session ID mismatch");
      continue;
    }
    function entry(code, label, speaker, link, side) {
      if (!code || code === "2") return;
      if (!/^\d+$/.test(code)) {
        warn("Invalid abstract ID " + code);
        return;
      }
      if (!label || !speaker) warn("Incomplete details for abstract " + code);
      if (link && !/^https?:\/\/[^/\s]+/i.test(link)) {
        warn("Invalid PDF link");
        link = "";
      }
      const item = {
        key: "a" + code,
        id: code,
        title: label || "Abstract " + code,
        person: speaker,
        pdf: link,
        abstract: r[head.indexOf(side ? "Poster abstract" : "Abstract")],
        session,
        hall: side ? "" : session.hall,
        day: date(side ? n : day),
        start: side ? null : start,
        end: side ? null : end,
        poster: side || session.hall === "EXPO",
      };
      if (!item.day || (!side && (start == null || !duration)))
        warn("Check timing for abstract " + code);
      if (side) {
        related.push(item);
        session.posters.push(item);
      } else {
        if (session.talks.some((t) => t.id === code && t.start === start)) {
          warn("Repeated abstract " + code + " in session " + session.id);
          return;
        }
        item.key += "-s" + session.id;
        if (session.talks.some((t) => t.id === code)) item.key += "-" + start;
        items.push(item);
        session.talks.push(item);
      }
    }
    entry(ref, title, person, pdf, false);
    entry(poster, pt, pp, url, true);
  }
  if (!sessions.length || !items.length) throw Error("Empty programme");
  const scheduled = new Map(
    items.filter((t) => t.poster).map((t) => [t.id, t]),
  );
  for (const p of related) {
    const t = scheduled.get(p.id);
    if (t && t.day !== p.day)
      issues.push(
        "Poster " +
          p.id +
          " — related date " +
          p.day +
          " differs from Expo date " +
          t.day,
      );
    if (t) p.key = t.key;
    else if (!items.some((x) => x.key === p.key)) items.push(p);
  }
  if (missing)
    issues.push(
      missing +
        " rows without session IDs matched by session name, date and hall.",
    );
  return {
    sessions: sessions.sort(compare),
    items: items.sort(compare),
    issues,
  };
}
function helsinki(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Helsinki",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return {
    day: parts.year + "-" + parts.month + "-" + parts.day,
    minute: +parts.hour * 60 + +parts.minute + parts.second / 60,
  };
}
const overlap = (a, b) =>
  !a.isBreak && !b.isBreak && a.day === b.day &&
  a.start != null &&
  b.start != null &&
  a.end != null &&
  b.end != null &&
  a.start < b.end &&
  b.start < a.end;
