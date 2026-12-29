# Winter Satellite Workshop 2027 programme

From the website root run `npx --yes http-server . -a localhost -p 8080 -c-1` and open http://localhost:8080/programme/. No build or credentials are required. Deploy the directory unchanged with the existing static website at https://spaceworkshop.fi/programme/. Keep HTTPS and the trailing slash for relative assets and offline support. Check the live feed after deployment.

## Source and configuration

Edit [Sessions](https://docs.google.com/spreadsheets/d/1A5nMWLjftXEoezU3Yf5zoegbYjl3H-AFXyTxJDo5F4E/edit?gid=183378699#gid=183378699) and keep its [CSV publication](https://docs.google.com/spreadsheets/d/e/2PACX-1vRG0J9eihOMwss0yZQtdrMxMq30YyHD1d02Ud3IFnNSw5gZz3FFiZguBH5gpHvHRkxd1Ara12CntWJ9/pub?gid=183378699&single=true&output=csv) enabled. Everything published there is public. The app reads it every five minutes. Browser storage holds the last usable CSV and independent favourites. The service worker caches app files on localhost and HTTPS. PDFs open at their source and may have separate access controls.

- model.js defines the feed, room labels, order and plans. Dates use day/month/year and times use Helsinki wall time. T identifies headers. Numeric B plus an ending time also marks a header. Other B values can be coordinator notes. Only TRUE sessions are included. Blank A can match the preceding session by name, date and room. ID 2 is empty.
- I–M give scheduled entries, including Expo posters. O–S give topical posters. N appears to indicate poster day but conflicts with some Expo rows. Scheduled Expo placements take precedence. An invalid session end falls back to start plus positive duration. Review Schedule notes for discrepancies, duplicates and excluded unmatched rows.
- Links use #s523 and #a585-s523 so separate appearances can be saved independently. A saved session covers its scheduled entries. Optional CSV headings Abstract and Poster abstract enable text search and expansion.
- app.js maps session names to topics by keyword, including EO/SAR, education, space science, security/policy and navigation. Unmatched sessions remain available under All topics.
- Use ?view=display&hall=103A with 101AB, 101D, 103B, 103A, 102, 215, 216, EXPO or POP. The device clock drives the display every five seconds. Concurrent presentations are shown as a count.
- Hall buttons open Floor_plan_2027.png. The plans table in model.js stores x, y, floor and an optional note. Coordinates use the original 807 × 926 pixels. Verify 101AB and POP against final venue signage. Unmapped locations open the full image without a marker.
Programme opens the current Helsinki start group on conference days, otherwise the next available group or first group. Select a heading to expand or collapse it. Overview uses a proportional time axis, keeping one column per hall. Red stripes flag double bookings. Both views list the conflicting sessions and original times. The red line shows Helsinki time during displayed hours. Sessions without a usable interval appear below the grid.
Column J on header rows gives the event class. Use Break for coffee or lunch, with a unique ID, date, start, duration, end and TRUE in T. No hall is required. Overview paints these intervals behind the hall columns. They do not occupy rooms or trigger conflicts. Stagger session starts and ends independently in the source sheet.
Programme groups sessions within 15 minutes either side of the busiest start times. Overlapping Social and Break activities share a row, with lunch and working lunches grouped separately by title. Activities contained in a break and pop-ups starting during it join that row. Standalone pop-ups during hall sessions join the ongoing block. Card times and Overview keep the exact source intervals.
EXPO reads ../index.html on each tab visit. Maintain the linked images in #expologos > .row between the SPONSOR section start/end comments. Serve the website root locally so the homepage and assets resolve.
On days without sessions, display mode lists hall links and scheduled sessions. Selecting a title adds &preview=SESSION_ID and freezes the display at that scheduled start. Details opens the usual programme session. Return to hall removes preview mode.
Hall displays use the real Helsinki clock even during preview. The table shows the active or next session. Longer lists cycle through six presentations per page every 15 seconds. The bottom strip reads unique image URLs from both homepage sponsorlogos sections.

Hall displays reload their current URL every 10 minutes, in addition to the five-minute schedule refresh. The highlighted row indicates the scheduled current presentation.
## Embedding on another website page

Place this line in the page body where the schedule should appear. Use a normal script tag, without async or defer.

```html
<script src="https://spaceworkshop.fi/programme/embed.js"></script>
```

The script inserts a responsive iframe and keeps its height in sync. For local testing from the website root use /programme/embed.js. A plain iframe can also use /programme/?embed=1 with a height you set yourself. The programme header is hidden in either case. Session navigation stays inside the frame and PDFs, partner links and full-size maps open in a new tab. Cross-site embeds may have separate browser storage for favourites.
Embedded mode starts in Overview. For a wrapper on this website use src="/programme/?embed=1" so localhost loads the local app and production loads the published one. Standalone mode starts in Programme.
