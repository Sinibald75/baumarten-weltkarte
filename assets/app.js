"use strict";

const data = window.BAUMARTEN_DATA;
const { records, sources, changes } = data;
const geometry = window.BAUMARTEN_MAP;
const get = id => document.getElementById(id);
const number = new Intl.NumberFormat("de-DE");
const fmt = value => number.format(value);
const regions = new Intl.DisplayNames(["de"], { type: "region" });
const collator = new Intl.Collator("de");
const regionName = code => regions.of(code);
const publishedCites = "https://zoek.officielebekendmakingen.nl/trb-2026-100.html";
const howCitesWorks = "https://cites.org/eng/disc/how.php";
const citesAppendices = {
  I: "Anhang I enthält Arten, für die der internationale Handel am strengsten geregelt ist. Er wird nur unter besonderen Voraussetzungen zugelassen.",
  II: "Anhang II erfasst Arten, deren internationaler Handel kontrolliert wird. Handel ist unter Auflagen möglich, üblicherweise mit einer Ausfuhrgenehmigung oder Wiederausfuhrbescheinigung.",
  III: "Ein Vertragsstaat hat die Art für Anhang III gemeldet und bittet andere Staaten um Hilfe bei der Handelskontrolle. Welches Dokument erforderlich ist, richtet sich nach dem Herkunftsland.",
};
const citesNotes = {
  P6: "Die Ausnahme betrifft lebende, künstlich vermehrte Hybriden und Kultivare von Taxus cuspidata in Töpfen oder anderen kleinen Behältern. Jede Sendung braucht ein Etikett oder Dokument mit dem Namen der betreffenden Taxa und dem Wortlaut „artificially propagated“.",
  P7: "Für kommerzielle Zwecke gilt eine Nullquote für die Ausfuhr von Exemplaren, die der Natur entnommen wurden.",
  "#2": "Erfasst Teile und Erzeugnisse. Ausgenommen sind Samen, Pollen und für den Einzelhandel fertig verpackte Produkte.",
  "#4": "Erfasst Teile und Erzeugnisse mit mehreren Ausnahmen, beispielsweise für bestimmte Samen, Pollen oder sterile Gewebekulturen. Die Details hängen teilweise von der Art und Herkunft ab.",
  "#5": "Erfasst Stammholz, Schnittholz und Furnierblätter.",
  "#6": "Erfasst Stammholz, Schnittholz, Furnierblätter und Sperrholz.",
  "#7": "Erfasst Stammholz, Holzspäne, Pulver und Extrakte.",
  "#10": "Erfasst Teile und Erzeugnisse. Eine eng gefasste Ausnahme betrifft bestimmte nicht kommerzielle Transporte fertiger Musikinstrumente, Teile und Zubehör. Für den kommerziellen Handel mit wild entnommenem Material gilt eine Nullquote.",
  "#11": "Erfasst Stammholz, Schnittholz, Furnierblätter, Sperrholz, Pulver und Extrakte. Fertigprodukte mit solchen Extrakten als Zutat, etwa Duftstoffe, sind ausgenommen.",
  "#12": "Erfasst Stammholz, Schnittholz, Furnierblätter, Sperrholz und Extrakte. Fertigprodukte mit solchen Extrakten als Zutat, etwa Duftstoffe, sind ausgenommen.",
  "#14": "Erfasst Teile und Erzeugnisse. Zu den Ausnahmen zählen Samen, Pollen, Blätter und Früchte. Die Ausnahme für Einzelhandelsware hat eigene Grenzen, etwa bei Holzspänen und Schnitzereien.",
  "#15": "Erfasst grundsätzlich Teile und Erzeugnisse. Zu den Ausnahmen zählen Blätter, Blüten, Pollen, Früchte, Samen und fertige Musikinstrumente samt fertigen Teilen und Zubehör. Die Ausnahme für Fertigwaren gilt bis zu 10 kg Holz der gelisteten Arten pro Sendung. Für Teile und Erzeugnisse von Dalbergia cochinchinensis gilt #4. Für Teile und Erzeugnisse von Dalbergia-Arten mit Ursprung in Mexiko und Ausfuhr aus Mexiko gilt #6.",
  "#17": "Erfasst Stammholz, Schnittholz, Furnierblätter, Sperrholz und weiterbearbeitetes Holz im Sinne des Anhangs.",
};

function escaped(text) {
  return String(text).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

const recordByRow = new Map(records.map(record => [record.row, record]));
const counts = new Map();
for (const record of records) {
  record.searchText = [record.species, record.accepted, record.common || ""].join(" ").toLocaleLowerCase("de");
  for (const field of ["native", "introduced"]) {
    for (const [code] of record[field]) {
      if (!counts.has(code)) counts.set(code, { code, native: 0, introduced: 0 });
      counts.get(code)[field]++;
    }
  }
}

get("row-total").textContent = fmt(records.length);
get("identity-summary").textContent = fmt(records.filter(record => record.identity).length) + " Artzuordnungen offen";
for (const field of ["native", "introduced"]) {
  get(field + "-total").textContent = fmt(changes[field].result);
  get(field + "-rows").textContent = "In " + fmt(records.filter(record => record[field].length).length) + " Originalzeilen";
}

const allCountries = new Set(counts.keys());
for (const area of [...geometry.areas, ...geometry.markers]) {
  if (area.code) allCountries.add(area.code);
}
for (const code of [...allCountries].sort((a, b) => collator.compare(regionName(a), regionName(b)))) {
  const name = regionName(code) + " (" + code + ")";
  get("country").add(new Option(name, code));
  get("map-country").add(new Option(name, code));
}

function segment(cssClass, value, total) {
  return `<i class="${cssClass}" style="width:${100 * value / Math.max(1, total)}%"></i>`;
}

function renderRanking() {
  const mode = get("rank-mode").value;
  const rank = [...counts.values()].map(item => {
    const native = mode === "introduced" ? 0 : item.native;
    const introduced = mode === "native" ? 0 : item.introduced;
    return { ...item, native, introduced, total: native + introduced };
  }).filter(item => item.total)
    .sort((a, b) => b.total - a.total || collator.compare(regionName(a.code), regionName(b.code)))
    .slice(0, 8);
  get("rank-legend").children[0].hidden = mode === "introduced";
  get("rank-legend").children[1].hidden = mode === "native";
  if (!rank.length) {
    get("country-rank").innerHTML = '<p class="subtle">Keine belegten Zuordnungen in dieser Ansicht.</p>';
    return;
  }
  const ceiling = rank[0].total;
  get("country-rank").innerHTML = rank.map(item => {
    const label = regionName(item.code);
    const breakdown = mode === "both"
      ? `${fmt(item.native)} heimisch, ${fmt(item.introduced)} eingeführt`
      : `${fmt(item.total)} ${mode === "native" ? "heimisch" : "eingeführt"}`;
    const explanation = `${label}: ${breakdown}. Artenliste filtern.`;
    return `<button class="rank-row" type="button" data-country="${item.code}" aria-label="${escaped(explanation)}" title="${escaped(breakdown)}">
      <span class="rank-label">${escaped(label)}</span>
      <span class="rail" aria-hidden="true">${segment("native", item.native, ceiling)}${segment("introduced", item.introduced, ceiling)}</span>
      <span class="rank-num" aria-hidden="true">${fmt(item.total)}</span>
    </button>`;
  }).join("");
}

function renderComparison() {
  const mode = get("compare-mode").value;
  const { original, removed, retained, added, result } = changes[mode];
  const ceiling = Math.max(original, result);
  get("compare-bars").innerHTML = `
    <div class="compare-line" role="img" aria-label="Original: ${fmt(original)}, davon ${fmt(retained)} übernommen.">
      <div class="compare-name" aria-hidden="true"><span>Original</span><strong>${fmt(original)}</strong></div>
      <div class="rail" aria-hidden="true">${segment("retained", retained, ceiling)}${segment("removed", removed, ceiling)}</div>
    </div>
    <div class="compare-line" role="img" aria-label="Ergebnis: ${fmt(result)}, davon ${fmt(added)} neu belegt.">
      <div class="compare-name" aria-hidden="true"><span>Ergebnis</span><strong>${fmt(result)}</strong></div>
      <div class="rail" aria-hidden="true">${segment("retained", retained, ceiling)}${segment("added", added, ceiling)}</div>
    </div>`;
  get("change-values").innerHTML = `
    <p><strong>${fmt(retained)}</strong>übernommen</p>
    <p><strong>− ${fmt(removed)}</strong>weggelassen</p>
    <p><strong>+ ${fmt(added)}</strong>neu belegt</p>`;
  get("change-note").textContent = fmt(retained) + " übernommen + " + fmt(added) + " neu belegt = " + fmt(result) + " im Ergebnis.";
}

function citesLabel(value) {
  if (value === "No listing found") return "Keine Listung gefunden";
  if (value === "Not verified") return "Offen";
  return value.replace("Party: ", "Meldende Vertragspartei · ")
    .replace("Genus: ", "Gattung · ")
    .replace("African populations only", "nur afrikanische Populationen")
    .replace("Madagascar populations only", "nur Populationen auf Madagaskar")
    .replace("Neotropical populations only", "nur neotropische Populationen")
    .replace("Russian Federation", "Russland")
    .replace("South Africa", "Südafrika")
    .replace("Seychelles", "Seychellen");
}

function citesButton(record) {
  const label = citesLabel(record.cites);
  return `<button class="cites-code" type="button" data-cites-row="${record.row}" aria-label="CITES für ${escaped(record.species)} erklären (${escaped(label)})">${escaped(label)}</button>`;
}

function showCites(record) {
  const [appendix, ...rest] = record.cites.split(" · ");
  const notes = rest.filter(part => /^(#|P)\d+$/.test(part));
  const genus = rest.find(part => part.startsWith("Genus: "))?.slice(7);
  const legacyParty = appendix === "III" && rest.find(part => ["Russian Federation", "Nepal", "Seychelles", "South Africa"].includes(part));
  const party = rest.find(part => part.startsWith("Party: "))?.slice(7) || legacyParty;
  const scope = rest.filter(part => !notes.includes(part) && !part.startsWith("Genus: ")
    && !part.startsWith("Party: ") && part !== legacyParty).join(" · ");
  const title = citesAppendices[appendix] ? "Anhang " + appendix : citesLabel(appendix);
  const intro = citesAppendices[appendix] || (appendix === "No listing found"
    ? "Beim Abgleich mit der geprüften Fassung wurde kein passender CITES-Eintrag gefunden. CITES betrifft den internationalen Handel. Nationale Schutzvorschriften werden gesondert beurteilt."
    : "Für diese Zeile blieb die Zuordnung zur geprüften CITES-Liste offen.");
  get("detail-row").textContent = "CITES · Excel-Zeile " + record.row;
  get("detail-title").textContent = record.species;
  get("detail-body").innerHTML = `<div class="cites-explanation">
    <section><h3>${escaped(title)}</h3><p>${escaped(intro)}</p></section>
    ${party ? `<section><h3>Meldende Vertragspartei</h3><p>${escaped(citesLabel(party))}. Der Staat hat die Listung beantragt. Daraus allein folgt keine Beschränkung auf Populationen dieses Landes.</p></section>` : ""}
    ${genus ? `<section><h3>Regel für die Gattung ${escaped(genus)}</h3><p>Ob die konkrete Art und Herkunft unter diese Regel fallen, muss gesondert geprüft werden.</p></section>` : ""}
    ${scope ? `<section><h3>Geografischer Geltungsbereich</h3><p>${escaped(citesLabel(scope))}. Für die Anwendung ist die Herkunft maßgeblich.</p></section>` : ""}
    ${notes.map(note => `<section><h3>Anmerkung ${escaped(note)}</h3><p>${escaped(citesNotes[note] || "Die Bedingungen dieser Anmerkung stehen in den geprüften Anhängen.")}</p></section>`).join("")}
    <p class="cites-sources"><a href="${publishedCites}" target="_blank" rel="noopener noreferrer">Geprüfte Anhänge und Anmerkungen (5. März 2026)</a> · <a href="${howCitesWorks}" target="_blank" rel="noopener noreferrer">CITES erklärt die Anhänge</a></p>
  </div>`;
  if (!get("detail").open) get("detail").showModal();
  get("dialog-close").focus();
}

const pageSize = 12;
let page = 0;
let showAllMatches = false;
const occurrenceLabels = {
  native: "Heimische Länder",
  introduced: "Länder mit etablierter Einführung",
};

function occurrenceMatches(record, filter, country) {
  return record[filter].some(([code]) => !country || code === country);
}

function countButton(record, key) {
  const total = record[key].length;
  if (!total) return "–";
  const label = `${occurrenceLabels[key]} für ${record.species} anzeigen (${fmt(total)})`;
  return `<button class="country-count" type="button" data-row="${record.row}" data-occurrence="${key}" aria-label="${escaped(label)}">${fmt(total)}</button>`;
}

function showRows() {
  const query = get("search").value.trim().toLocaleLowerCase("de");
  const country = get("country").value;
  const mode = get("origin").value;
  const asRow = /^[0-9]+$/.test(query) ? Number(query) : null;
  const matches = records.filter(record => {
    const nameMatches = asRow === null ? record.searchText.includes(query) : record.row === asRow;
    if (!nameMatches) return false;
    if (mode === "notes") return record.statusNotes?.some(note => !country || note.code === country);
    if (!country && mode === "both") return true;
    const isNative = occurrenceMatches(record, "native", country);
    const isIntroduced = occurrenceMatches(record, "introduced", country);
    if (mode === "native") return isNative;
    if (mode === "introduced") return isIntroduced;
    return isNative || isIntroduced;
  });

  const pages = Math.ceil(matches.length / pageSize);
  page = Math.min(page, Math.max(pages - 1, 0));
  const shown = showAllMatches ? matches : matches.slice(page * pageSize, (page + 1) * pageSize);
  get("result-count").textContent = fmt(matches.length) + " " + (matches.length === 1 ? "Zeile" : "Zeilen")
    + (country ? " für " + regionName(country) : "");
  get("results").innerHTML = shown.length ? shown.map(record => `
    <tr>
      <td>${record.row}</td>
      <td><button class="table-name" type="button" data-row="${record.row}">${escaped(record.species)}</button>
        ${record.statusNotes?.length ? '<span class="alias">Prüfhinweis im Artprofil</span>' : ""}
        ${record.accepted !== record.species ? `<span class="alias">${record.identity ? "Artzuordnung offen" : escaped(record.accepted)}</span>` : ""}</td>
      <td class="count">${countButton(record, "native")}</td>
      <td class="count">${countButton(record, "introduced")}</td>
      <td>${citesButton(record)}</td>
    </tr>`).join("") : '<tr><td class="empty" colspan="5">Für diese Filterkombination gibt es keine Treffer.</td></tr>';
  get("current-page").textContent = pages ? `Seite ${fmt(page + 1)} von ${fmt(pages)}` : "";
  get("page-controls").hidden = showAllMatches;
  get("previous").disabled = page === 0;
  get("next").disabled = page + 1 >= pages;
}

function sourceLink(index, label) {
  return `<a href="${escaped(sources[index])}" target="_blank" rel="noopener noreferrer">${escaped(label)}</a>`;
}

function introducedEvidence(record, code, source) {
  const country = `${regionName(code)} (${code})`;
  const detail = record.introducedDetails?.[code];
  if (!detail) return `<li><span>${escaped(country)}</span>${sourceLink(source, "Beleg")}</li>`;
  const glonaf = Boolean(detail.status);
  const citation = glonaf && data.glonafReferences[detail.reference];
  const limitedCitation = glonaf && (!citation || /communication|unpublished/i.test(citation));
  const content = glonaf ? `
    <p><b>GloNAF-Status</b> · ${detail.status === "Naturalized" ? "Eingebürgert" : "Invasiv und eingebürgert"}</p>
    <p><b>Fundstelle</b> · CSV-Datensatz-ID ${escaped(detail.record)}, Gebiet ${escaped(detail.region)}, Liste ${escaped(detail.list)}, Quellen-ID ${escaped(detail.reference)}</p>
    <p><b>Originalquelle laut GloNAF</b> · ${escaped(citation || "Für diese Quellen-ID fehlt eine bibliografische Angabe.")}</p>
    <p>${limitedCitation ? "Die Originalquelle ist anhand der Angabe nur eingeschränkt nachprüfbar. " : ""}Für diese Einstufung wurde der GloNAF-Datensatz ausgewertet. Eine Einzelprüfung der Originalquelle steht aus.</p>
    <p>${sourceLink(source, "GloNAF-Vorkommen als CSV öffnen")} · ${escaped(detail.version)}</p>`
    : `<p><b>Fundstelle</b> · ${escaped(detail.record || detail.version)}</p>
       <p lang="en">${escaped(detail.reason)}</p>
       <p>${sourceLink(source, "Zum Quellenbeleg")} · ${escaped(detail.version)}</p>`;
  const mapping = detail.mappingUrl?.startsWith("https://")
    ? `<p><a href="${escaped(detail.mappingUrl)}" target="_blank" rel="noopener noreferrer">Beleg zur Gebietszuordnung</a> · ${escaped(detail.mapping)}</p>`
    : "";
  return `<li><details class="establishment-evidence">
    <summary><span>${escaped(country)}</span><span class="evidence-link">Beleg</span></summary>
    <div class="evidence-content">
      <p><b>Nachweisgebiet</b> · ${escaped(detail.area)}</p>
      ${detail.taxonMapping ? `<p><b>Abgleich des Artnamens</b> · ${escaped(detail.taxonMapping)}</p>` : ""}
      ${content}${mapping}
    </div>
  </details></li>`;
}

function disputedSources(note) {
  if (!note.records) return `<p>${escaped(note.record)}</p>`;
  const refs = new Set(note.records.map(r => r.reference));
  const rows = note.records.map(r => `<li>${escaped(r.area)} · CSV-ID ${escaped(r.id)} · Gebiet ${escaped(r.region)} · Liste ${escaped(r.list)} · Quelle ${escaped(r.reference)}</li>`);
  const citations = [...refs].map(id => `<p>Quelle ${escaped(id)} · ${escaped(data.glonafReferences[id] || "Literaturangabe fehlt")}</p>`);
  return `<details class="note-sources"><summary>GloNAF-Fundstellen (${rows.length})</summary>
    <ul>${rows.join("")}</ul>${citations.join("")}</details>`;
}

function statusNotes(record) {
  if (!record.statusNotes?.length) return "";
  const filter = get("country").value;
  return `<section class="review-notes"><h3>Prüfhinweise zur Einführung</h3>${record.statusNotes.map(note => {
    const included = occurrenceMatches(record, "introduced", note.code);
    const verdict = included ? "Regional belegt und mitgezählt" : "Offen und nicht mitgezählt";
    const explanation = {
      national: included
        ? "Die regionale Flora bestätigt die Einbürgerung in Nordrhein-Westfalen. Die nationale Liste stuft das Vorkommen als unbeständig ein."
        : (note.code === "NZ" ? "Die Landesliste von 2026 beschreibt ein gelegentliches Vorkommen. Der ältere Einbürgerungsbeleg bleibt im Prüfprotokoll erhalten."
          : "Die neuere Landesquelle bestätigt keine dauerhafte Einbürgerung. Der ältere Beleg reicht deshalb nicht aus."),
      native: "Die Art ist in diesem Land möglicherweise heimisch. Für eine zusätzliche Einführung müssen getrennte Populationen nachgewiesen sein.",
      uncertain: "Die Quelle unterscheidet hier nur unzureichend zwischen Kultur, gelegentlichen Funden und dauerhaft wildlebenden Beständen.",
      taxon: "Die gemeldeten Pflanzennamen lassen sich dieser Art nicht zweifelsfrei zuordnen.",
      region: "Artname und Gebiet widersprechen sich in der Quelle. Die Meldung bleibt bis zur Klärung offen.",
    }[note.kind];
    return `<details data-note-country="${escaped(note.code)}" class="establishment-evidence" ${note.code === filter ? "open" : ""}>
      <summary>${escaped(regionName(note.code))} · ${verdict}</summary>
      <div class="evidence-content">
        <p>${escaped(explanation)}</p>
        ${disputedSources(note)}
        <p lang="en">${escaped(note.reason)}</p>
        <p>${sourceLink(note.source, "Quellenbeleg")} · ${escaped(note.version)}</p>
        ${note.prior ? `<p>Abweichender älterer Beleg · ${escaped(note.prior)}</p>` : ""}
      </div></details>`;
  }).join("")}</section>`;
}

function countryList(record, key, heading) {
  const items = record[key];
  const list = items.length ? `<ul class="dialog-list">${items.map(([code, source]) => key === "introduced"
    ? introducedEvidence(record, code, source)
    : `<li><span>${escaped(regionName(code))} (${code})</span>${sourceLink(source, "Beleg")}</li>`
  ).join("")}</ul>` : `<p class="subtle">${record.identity ? "Artzuordnung offen." : "Kein Land mit ausreichendem Beleg."}</p>`;
  return `<section><h3>${heading} ${items.length ? "· " + fmt(items.length) : ""}</h3>${list}</section>`;
}

function showDetail(record, occurrence) {
  get("detail-row").textContent = "Excel-Zeile " + record.row;
  get("detail-title").textContent = record.species;
  if (occurrence) {
    get("detail-body").innerHTML = countryList(record, occurrence, occurrenceLabels[occurrence])
      + (occurrence === "introduced" ? statusNotes(record) : "");
    get("detail").showModal();
    return;
  }
  const verified = record.identity
    ? `<p><b>Artzuordnung offen.</b> ${sourceLink(record.identity[1], "Quellenhinweis")}</p>
       <p lang="en">${escaped(record.identity[0])}</p>`
    : `<p><b>Wissenschaftlicher Name</b> · <i>${escaped(record.accepted)}</i></p>`;
  const tree = {Yes: "Ja", No: "Nein", "Not verified": "Offen"}[record.tree];
  get("detail-body").innerHTML = `<div class="dialog-facts">
    ${verified}
    <p><b>Englischer Name</b> · ${escaped(record.common || "Offen")}</p>
    <p><b>Baumform</b> · ${tree}</p>
    <p><b>CITES</b> · ${citesButton(record)}</p>
    <p><b>IUCN</b> · ${escaped(record.iucn)}</p>
  </div>
  ${record.native.length || record.introduced.length
    ? `<button class="flat-button profile-map" type="button" data-record-map="${record.row}">Verbreitung auf der Karte zeigen</button>` : ""}
  ${statusNotes(record)}
  <div class="dialog-countries">
    ${countryList(record, "native", "Heimisch")}
    ${countryList(record, "introduced", "Etabliert eingeführt")}
  </div>`;
  get("detail").showModal();
}

function resetPageAndShow(all = false) {
  page = 0;
  showAllMatches = all === true;
  showRows();
}

get("rank-mode").addEventListener("change", renderRanking);
get("compare-mode").addEventListener("change", renderComparison);
get("search").addEventListener("input", resetPageAndShow);
for (const field of ["country", "origin"]) get(field).addEventListener("change", resetPageAndShow);
get("previous").addEventListener("click", () => { page--; showRows(); });
get("next").addEventListener("click", () => { page++; showRows(); });
get("reset").addEventListener("click", () => {
  get("search").value = "";
  get("country").value = "";
  get("origin").value = "both";
  mapState.taxon = null;
  get("map-focus").hidden = true;
  selectMapCountry("", false);
  activateLayer("both");
  resetPageAndShow();
});
get("country-rank").addEventListener("click", event => {
  const button = event.target.closest("button[data-country]");
  if (!button) return;
  get("country").value = button.dataset.country;
  get("origin").value = get("rank-mode").value;
  get("search").value = "";
  mapState.taxon = null;
  get("map-focus").hidden = true;
  activateLayer(get("rank-mode").value);
  selectMapCountry(button.dataset.country);
  get("artenliste").scrollIntoView();
  get("search").focus({preventScroll: true});
});
get("results").addEventListener("click", event => {
  const button = event.target.closest("button[data-row], button[data-cites-row]");
  if (!button) return;
  button.focus({preventScroll: true});
  if (button.dataset.citesRow) showCites(recordByRow.get(Number(button.dataset.citesRow)));
  else showDetail(recordByRow.get(Number(button.dataset.row)), button.dataset.occurrence);
});
get("dialog-close").addEventListener("click", () => get("detail").close());

const worldMap = get("world-map");
const mapState = {mode: "both", code: "", taxon: null, x: 0, y: 0, scale: 1};
const mapWidth = 1000;
const mapHeight = 500;
const colorRanges = {
  both: ["#cddfd6", "#a0c6b6", "#73ad97", "#4b8b73", "#215e4e"],
  native: ["#cbe2d8", "#a0c8b7", "#6eaa93", "#45866f", "#205b4a"],
  introduced: ["#efe0c6", "#e7cda4", "#dbae74", "#c5843f", "#8d501c"],
};
const noOccurrence = "#e0e7dc";
const legendNames = ["1–5", "6–20", "21–50", "51–100", "über 100"];
const mapNodes = new Map();

function mountGeometry() {
  for (const shape of worldMap.querySelectorAll(".map-land[data-code], .map-marker[data-code]")) {
    const code = shape.dataset.code;
    if (!mapNodes.has(code)) mapNodes.set(code, []);
    mapNodes.get(code).push(shape);
  }
}

function mapOccurrences(code) {
  if (mapState.taxon) {
    return {
      native: Number(occurrenceMatches(mapState.taxon, "native", code)),
      introduced: Number(occurrenceMatches(mapState.taxon, "introduced", code)),
    };
  }
  return counts.get(code) || {native: 0, introduced: 0};
}

function visibleTotal(occurrences) {
  return mapState.mode === "both"
    ? occurrences.native + occurrences.introduced
    : occurrences[mapState.mode];
}

function bucket(value) {
  if (value <= 5) return 0;
  if (value <= 20) return 1;
  if (value <= 50) return 2;
  if (value <= 100) return 3;
  return 4;
}

function paintMap() {
  const palette = colorRanges[mapState.mode];
  for (const [code, shapes] of mapNodes) {
    const occurrences = mapOccurrences(code);
    const total = visibleTotal(occurrences);
    let fill = noOccurrence;
    if (total && mapState.taxon) {
      const both = mapState.mode === "both" && occurrences.native && occurrences.introduced;
      if (both) fill = "url(#both-origins)";
      else if (mapState.mode === "introduced" || (mapState.mode === "both" && !occurrences.native)) fill = "#b57420";
      else fill = "#287761";
    } else if (total) {
      fill = palette[bucket(total)];
    }
    for (const shape of shapes) shape.style.fill = fill;
  }
  const marker = get("map-outline");
  marker.replaceChildren();
  for (const shape of mapNodes.get(mapState.code) || []) {
    const outline = shape.cloneNode();
    outline.removeAttribute("style");
    outline.removeAttribute("data-code");
    outline.setAttribute("class", "map-selection");
    marker.append(outline);
  }
  const symbol = (color, label) => `<span><i class="swatch" style="background:${color}"></i>${label}</span>`;
  if (mapState.taxon) {
    const native = mapState.mode !== "introduced" ? symbol("#287761", "Heimisch") : "";
    const introduced = mapState.mode !== "native" ? symbol("#b57420", "Etabliert eingeführt") : "";
    const both = mapState.mode === "both" ? symbol("linear-gradient(135deg,#287761 50%,#b57420 50%)", "Beides") : "";
    get("map-legend").innerHTML = native + introduced + both + symbol(noOccurrence, "Ohne Beleg");
  } else {
    get("map-legend").innerHTML = symbol(noOccurrence, "Ohne Beleg")
      + palette.map((color, index) => symbol(color, legendNames[index])).join("")
      + "<span>Zuordnungen je Land</span>";
  }
}

function matchingMapRows(code) {
  const rows = mapState.taxon ? [mapState.taxon] : records;
  return rows.filter(record => {
    const orig = occurrenceMatches(record, "native", code);
    const intro = occurrenceMatches(record, "introduced", code);
    if (mapState.mode === "native") return orig;
    if (mapState.mode === "introduced") return intro;
    return orig || intro;
  });
}

function updateMapInfo() {
  const info = get("map-info");
  const code = mapState.code;
  const headline = mapState.taxon ? mapState.taxon.species : "Kartenübersicht";
  if (!code) {
    const active = [...mapNodes.keys()].map(key => ({
      code: key, name: regionName(key), total: visibleTotal(mapOccurrences(key)),
    })).filter(item => item.total > 0);
    const top = active.sort((a, b) => b.total - a.total || collator.compare(a.name, b.name)).slice(0, 10);
    const list = top.map(item => `<li><button type="button" data-map-country="${item.code}"><span>${escaped(item.name)}</span><strong>${fmt(item.total)}</strong></button></li>`).join("");
    const rankingTitle = top.length === 10 ? "Top 10 nach belegten Zuordnungen" : "Belegte Länder und Gebiete";
    info.innerHTML = `<div class="initial-map">
      <h3>${escaped(headline)}</h3>
      <p class="subtle">${fmt(active.length)} Länder und Gebiete mit Belegen in dieser Ansicht.</p>
      ${list ? `<h4 class="map-ranking-title" id="map-ranking-heading">${rankingTitle}</h4>
        <ol class="map-previews" aria-labelledby="map-ranking-heading">${list}</ol>` : ""}
    </div>`;
    return;
  }
  const region = regionName(code);
  const hits = matchingMapRows(code);
  const {native, introduced} = mapOccurrences(code);
  const resultsLabel = hits.length === 1 ? "Treffer in der Artenliste anzeigen"
    : `Alle ${fmt(hits.length)} Treffer anzeigen`;
  info.innerHTML = `<h3>${escaped(region)}</h3>
    <button class="clear-map-country" type="button" data-clear-country>Land abwählen</button>
    <dl class="field-counts">
      <div><dt>Heimisch</dt><dd>${fmt(native)}</dd></div>
      <div><dt>Etabliert eingeführt</dt><dd>${fmt(introduced)}</dd></div>
    </dl>
    ${hits.length ? "" : '<p class="subtle">Für diese Auswahl gibt es keine belegten Zuordnungen.</p>'}
    <div class="country-actions">
      ${hits.length ? `<a class="map-action" href="#artenliste" data-show-results>${resultsLabel}</a>` : ""}
      <button class="map-action zoom-region" type="button" data-zoom-region>Land heranzoomen</button>
    </div>`;
}

function syncExplorerFromMap(all = false) {
  get("country").value = mapState.code;
  get("origin").value = mapState.mode;
  get("search").value = mapState.taxon ? String(mapState.taxon.row) : "";
  resetPageAndShow(all);
}

function selectMapCountry(code, sync = true) {
  mapState.code = code;
  get("map-country").value = code;
  paintMap();
  updateMapInfo();
  if (sync) syncExplorerFromMap();
}

function clearMapCountry() {
  selectMapCountry("", false);
  get("country").value = "";
  resetPageAndShow();
}

function updateLayerButtons() {
  for (const button of document.querySelectorAll("button[data-layer]")) {
    button.setAttribute("aria-pressed", String(button.dataset.layer === mapState.mode));
  }
}

function activateLayer(mode) {
  mapState.mode = mode;
  updateLayerButtons();
  paintMap();
  updateMapInfo();
  if (mapState.code || mapState.taxon) syncExplorerFromMap();
  if (!mapState.taxon) {
    get("rank-mode").value = mode;
    renderRanking();
  }
}

function showTaxonOnMap(record) {
  mapState.taxon = record;
  get("map-focus").hidden = false;
  get("map-focus-name").textContent = "Auf der Karte · " + record.species;
  mapState.mode = "both";
  updateLayerButtons();
  selectMapCountry("");
  zoomTo(1);
  get("weltkarte").scrollIntoView();
  get("map-all-taxa").focus({preventScroll: true});
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
function updateView() {
  const {scale} = mapState;
  const width = mapWidth / scale;
  const height = mapHeight / scale;
  mapState.x = clamp(mapState.x, 0, mapWidth - width);
  mapState.y = clamp(mapState.y, 0, mapHeight - height);
  worldMap.setAttribute("viewBox", [mapState.x, mapState.y, width, height].join(" "));
  worldMap.classList.toggle("zoomed", scale > 1);
  get("map-zoom-out").disabled = scale === 1;
  get("map-reset-view").disabled = scale === 1;
  get("map-zoom-in").disabled = scale >= 7;
}

function zoomTo(value, offsetX = 0.5, offsetY = 0.5) {
  const newScale = clamp(value, 1, 7);
  const difference = (1 / mapState.scale) - (1 / newScale);
  mapState.x += difference * mapWidth * offsetX;
  mapState.y += difference * mapHeight * offsetY;
  mapState.scale = newScale;
  updateView();
  clearMapHover();
}

function zoomToCountry(code) {
  const regions = geometry.areas.filter(area => area.code === code).map(area => area.bounds);
  if (!regions.length) {
    for (const point of geometry.markers.filter(marker => marker.code === code)) {
      regions.push([point.x, point.y, point.x, point.y]);
    }
  }
  if (!regions.length) return;
  const left = Math.min(...regions.map(bounds => bounds[0]));
  const top = Math.min(...regions.map(bounds => bounds[1]));
  const right = Math.max(...regions.map(bounds => bounds[2]));
  const bottom = Math.max(...regions.map(bounds => bounds[3]));
  mapState.scale = clamp(Math.min(
    .8 * mapWidth / Math.max(1, right - left),
    .8 * mapHeight / Math.max(1, bottom - top)
  ), 1, 7);
  mapState.x = (left + right) / 2 - mapWidth / (2 * mapState.scale);
  mapState.y = (top + bottom) / 2 - mapHeight / (2 * mapState.scale);
  updateView();
  clearMapHover();
}

const tooltip = get("map-tooltip");
let highlighted = "";
let drag = null;
let suppressClick = false;

function highlightMap(code) {
  if (code === highlighted) return;
  for (const shape of mapNodes.get(highlighted) || []) shape.classList.remove("hovered");
  for (const shape of mapNodes.get(code) || []) shape.classList.add("hovered");
  highlighted = code;
}

function clearMapHover() {
  tooltip.hidden = true;
  highlightMap("");
}

function showMapHover(event, code) {
  if (!code) { clearMapHover(); return; }
  highlightMap(code);
  const {native, introduced} = mapOccurrences(code);
  const values = {native: fmt(native) + " heimisch", introduced: fmt(introduced) + " eingeführt"};
  const description = mapState.mode === "both" ? values.native + " · " + values.introduced : values[mapState.mode];
  tooltip.textContent = regionName(code) + " · " + description;
  tooltip.hidden = false;
  const bounds = get("map-shell").getBoundingClientRect();
  tooltip.style.left = clamp(event.clientX - bounds.left + 12, 4, bounds.width - tooltip.offsetWidth - 5) + "px";
  tooltip.style.top = clamp(event.clientY - bounds.top - 38, 4, bounds.height - tooltip.offsetHeight - 4) + "px";
}

worldMap.addEventListener("pointerdown", event => {
  if (event.button !== 0 || mapState.scale === 1) return;
  drag = {id: event.pointerId, x: event.clientX, y: event.clientY, anchorX: mapState.x, anchorY: mapState.y, moved: false};
});

worldMap.addEventListener("pointermove", event => {
  if (drag && drag.id === event.pointerId) {
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
      worldMap.setPointerCapture(event.pointerId);
      worldMap.classList.add("is-dragging");
      clearMapHover();
    }
    if (drag.moved) {
      const bounds = worldMap.getBoundingClientRect();
      mapState.x = drag.anchorX - dx * (mapWidth / mapState.scale / bounds.width);
      mapState.y = drag.anchorY - dy * (mapHeight / mapState.scale / bounds.height);
      updateView();
      return;
    }
  }
  if (event.pointerType === "mouse") showMapHover(event, event.target.dataset.code);
});

function stopDrag() {
  if (!drag) return;
  suppressClick = drag.moved;
  if (suppressClick) window.setTimeout(() => { suppressClick = false; }, 0);
  drag = null;
  worldMap.classList.remove("is-dragging");
}

worldMap.addEventListener("pointerup", stopDrag);
worldMap.addEventListener("pointercancel", stopDrag);
worldMap.addEventListener("lostpointercapture", stopDrag);
worldMap.addEventListener("pointerleave", clearMapHover);
function toggleCountry(code) {
  if (mapState.code === code) clearMapCountry();
  else selectMapCountry(code);
}

worldMap.addEventListener("click", event => {
  const code = event.target.dataset.code;
  if (suppressClick || !code) return;
  // Small islands may share the same screen pixels, especially on a phone.
  // Show the real intersecting territories rather than taking SVG paint order.
  if (event.detail && event.target.matches(".map-marker")) {
    const hits = new Set([code]);
    // WebKit can truncate a fractional pointer location to the top left
    // of its CSS pixel. Include markers touching that pixel, even at 390 px.
    for (const shape of document.elementsFromPoint(event.clientX, event.clientY)) {
      if (shape.matches("#world-map [data-code]")) hits.add(shape.dataset.code);
    }
    for (const marker of worldMap.querySelectorAll(".map-marker[data-code]")) {
      const box = marker.getBoundingClientRect();
      const dx = Math.max(0, Math.abs(box.x + box.width / 2 - event.clientX - 0.5) - 0.5);
      const dy = Math.max(0, Math.abs(box.y + box.height / 2 - event.clientY - 0.5) - 0.5);
      if (Math.hypot(dx, dy) <= box.width / 2) hits.add(marker.dataset.code);
    }
    if (hits.size > 1) {
      clearMapHover();
      get("detail-row").textContent = "Weltkarte · überlappende Gebiete";
      get("detail-title").textContent = "Welches Gebiet meinst du?";
      get("detail-body").innerHTML = `<ul class="dialog-list">${[...hits]
        .sort((a,b) => collator.compare(regionName(a), regionName(b)))
        .map(key => `<li><button type="button" class="flat-button" data-choose-country="${escaped(key)}">
          ${escaped(regionName(key))} (${key})${mapState.code === key ? " abwählen" : ""}
        </button></li>`).join("")}</ul>`;
      get("detail").showModal();
      return;
    }
  }
  toggleCountry(code);
});
worldMap.addEventListener("wheel", event => {
  if (!event.ctrlKey && !event.metaKey) return;
  event.preventDefault();
  const bounds = worldMap.getBoundingClientRect();
  zoomTo(mapState.scale * Math.exp(-event.deltaY * .006),
    (event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
}, {passive: false});

get("map-zoom-in").addEventListener("click", () => zoomTo(mapState.scale * 1.6));
get("map-zoom-out").addEventListener("click", () => zoomTo(mapState.scale / 1.6));
get("map-reset-view").addEventListener("click", () => zoomTo(1));
get("map-country").addEventListener("change", event => {
  if (event.target.value) selectMapCountry(event.target.value);
  else clearMapCountry();
});
for (const button of document.querySelectorAll("button[data-layer]")) {
  button.addEventListener("click", () => activateLayer(button.dataset.layer));
}
get("map-info").addEventListener("click", event => {
  const control = event.target.closest("button, a[data-show-results]");
  if (!control) return;
  if (control.dataset.mapCountry) selectMapCountry(control.dataset.mapCountry);
  if (control.hasAttribute("data-clear-country")) {
    clearMapCountry();
    get("map-country").focus({preventScroll: true});
  }
  if (control.hasAttribute("data-zoom-region")) zoomToCountry(mapState.code);
  if (control.hasAttribute("data-show-results")) {
    event.preventDefault();
    syncExplorerFromMap(true);
    get("artenliste").scrollIntoView();
    get("explorer-heading").focus({preventScroll: true});
  }
});
get("map-all-taxa").addEventListener("click", () => {
  mapState.taxon = null;
  get("map-focus").hidden = true;
  get("search").value = "";
  activateLayer("both");
  selectMapCountry("");
  get("map-country").focus({preventScroll: true});
});
get("detail-body").addEventListener("click", event => {
  const choice = event.target.closest("button[data-choose-country]");
  if (choice) {
    get("detail").close();
    toggleCountry(choice.dataset.chooseCountry);
    get("map-country").focus({preventScroll: true});
    return;
  }
  const button = event.target.closest("button[data-record-map], button[data-cites-row]");
  if (!button) return;
  if (button.dataset.citesRow) {
    showCites(recordByRow.get(Number(button.dataset.citesRow)));
    return;
  }
  get("detail").close();
  showTaxonOnMap(recordByRow.get(Number(button.dataset.recordMap)));
});

mountGeometry();
updateView();
paintMap();
updateMapInfo();

get("country").addEventListener("change", event => selectMapCountry(event.target.value, false));

renderRanking();
renderComparison();
showRows();
document.body.classList.remove("reading-view");
