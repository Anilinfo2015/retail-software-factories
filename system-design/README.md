# System design

Architecture studies for retail systems, organized with one folder per topic.
These are design proposals, not implemented services.

| Topic | Focus |
| --- | --- |
| [Flash sale](flash-sale/01-requirements.md) | A limited-stock reservation and checkout system, from the waiting room to the final charge |

The [architecture deck](flash-sale/04-high-level-design.md) diagrams the four
layers: CDN and admission, Redis stock selection with a durable SQL hold,
Kafka-backed order processing, and expiry and repair. The
[deep dives](flash-sale/05-deep-dives.md) work through the last-unit race, the
hold deadline, the admission budget, and a lost payment response.

## Read or teach the flash-sale slides

The five numbered Markdown files are both the reading material and the Marp
slide sources. Explanations in HTML comments become presenter notes. GitHub
renders the Mermaid blocks directly. The local Marp build embeds those same
diagrams as SVG, so the exported slides don't need an online drawing service.
Build all five from the repository root:

```bash
cd system-design/flash-sale
npm ci
npm run build
```

Open `dist/html/01-requirements.html`, then continue through files 02 to 05.
The HTML decks have presentation controls and a presenter view with notes.
For local live preview, run `npm run preview` and open the address it prints;
stop it with Ctrl+C when finished.

`npm run build:pdf` exports to `dist/pdf/` and needs Chrome, Edge, or Firefox
installed. PDF slides do not include the presenter notes. Generated exports and
dependencies are ignored by Git; commit the Markdown, configuration, and lockfile.

For new topics, use a descriptive kebab-case folder with numbered files (`01-requirements.md` to `05-deep-dives.md`).
Follow the Hello Interview delivery sequence used by the flash-sale article:
requirements, core entities, API or system interface, high-level design, and deep
dives. Include sizing where it informs a decision, and address failure handling
and tradeoffs in the deep dives. Cite references and keep supporting files
alongside the topic when needed.
