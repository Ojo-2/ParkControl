# ParkControl — Accessibility Audit

> **Estado (2026-11-20):** este informe describe la implementación anterior. El panel se reimplementó sobre el Diseño B, y las dos pantallas auditadas (Registrar entrada y Cobrar salida con cotización) ya no presentan violaciones automáticas de axe-core. Se conserva como registro de los defectos que se corrigieron.

**Target:** `http://localhost:5173/` (Vite dev server, running app; backend at `localhost:3000` live)
**Date:** 2026-11-17 19:26 UTC
**Engine:** axe-core 4.11.1 + manual DOM/keyboard inspection
**Viewports:** 913 × 931 (desktop/tablet landscape) and 375 × 812 (mobile portrait)
**States covered:** *Registrar Entrada* (default, no-availability), *Cobrar Salida* (empty), *Cobrar Salida → quotation loaded* (`XYZ789` on `A-02`)
**Stack:** React 19 + Vite 8 + Tailwind CSS v4 + lucide-react

> Colour values below were read from the live DOM and verified by painting each computed colour through the browser's own colour parser. axe-core 4.11.1 mis-resolves Tailwind v4 `oklch()` values in several nodes — those false positives are called out explicitly in §4.2 so they are not "fixed" by mistake.

---

## 1. Verdict

| | |
|---|---|
| Automated result | 3 violation rules / 28 nodes (**1 critical**, 2 serious) |
| Verified by manual inspection | 20 distinct issues (9 blocker, 11 moderate/minor) |
| Estimated WCAG 2.2 AA conformance | **Not conformant** — fails 1.3.1, 1.4.3, 1.4.11, 2.2.1, 2.4.3, 2.5.8, 3.1.1, 3.3.1, 3.3.2, 4.1.2, 4.1.3 |
| Biggest operational risk | Cashier cannot tell **which** vehicle type / payment method is selected without seeing the highlight; plate fields have no real label; the payment receipt and the charge breakdown are silent to screen readers. |
| Biggest tablet risk | The refresh control is a **74 × 16 px** hit area and the invoice checkbox is **16 × 16 px**; primary buttons are 40–44 px, below the 52 px in the product spec. |

The visual design is disciplined — one accent, no shadow abuse, status never encoded by colour alone. Almost every failure here is **markup and token-level**, not layout-level, so it can be fixed without a redesign.

---

## 2. Findings index

| ID | Severity | Issue | WCAG | Where |
|---|---|---|---|---|
| A11Y-01 | **Critical** | Plate input, cajón `<select>` and plate-search input have no programmatic label | 1.3.1, 3.3.2, 4.1.2 | `ModuloEntrada.jsx:82-100`, `:144-171`; `ModuloSalida.jsx:148-160` |
| A11Y-02 | Serious | Document declared `lang="en"` but all content is Spanish | 3.1.1 | `frontend/index.html:2` |
| A11Y-03 | Serious | Selected vehicle type / payment method exposed by colour only, no `aria-checked` / `aria-pressed` | 4.1.2, 1.3.1 | `ModuloEntrada.jsx:120-140`; `ModuloSalida.jsx:246-268` |
| A11Y-04 | Serious | Zero live regions: receipt, quotation, payment result, connection state all appear silently | 4.1.3 | `App.jsx:84-93`, `:160-173`; `ModuloEntrada.jsx:197-217`; `ModuloSalida.jsx:88-143` |
| A11Y-05 | Serious | Touch targets below 24 px and far below the 52 px spec (refresh 74×16, checkbox 16×16, CTAs 40–44) | 2.5.8, 2.5.5 | `TableroCajones.jsx:122-131`; `ModuloSalida.jsx:272-284`; `ModuloEntrada.jsx:183-194` |
| A11Y-06 | Serious | 7 verified colour pairs below 4.5:1 (worst 2.40:1) | 1.4.3 | §4.1 |
| A11Y-07 | Serious | Input/select boundary contrast 1.49:1 — fields are hard to locate | 1.4.11 | `ModuloEntrada.jsx:95`, `:161` |
| A11Y-08 | Serious | Receipt auto-clears after 8 s, payment receipt after 12 s (and resets the form) — no user control | 2.2.1 | `ModuloEntrada.jsx:40-46`; `ModuloSalida.jsx:37-47` |
| A11Y-09 | Serious | Error messages not tied to their field, not announced, no `aria-invalid` | 3.3.1, 4.1.3 | `ModuloEntrada.jsx:174-180`; `ModuloSalida.jsx:173-179` |
| A11Y-10 | Moderate | No `h1` and no `h2`; the only heading is an `h3` inside the board widget | 1.3.1, 2.4.6 | `App.jsx:149-152`; `TableroCajones.jsx:119` |
| A11Y-11 | Moderate | The tab strip is two plain buttons — no `tablist`/`tab`/`tabpanel`, no `aria-selected` | 4.1.2 | `App.jsx:107-125` |
| A11Y-12 | Moderate | Focus falls back to `<body>` when the salida form is replaced by the receipt | 2.4.3 | `ModuloSalida.jsx:88-143` |
| A11Y-13 | Moderate | At 375 px the mobile count summary wraps *inside* the board heading ("Tablero de Ocupación 3 libres 1 ocupado en Tiempo Real") | 1.3.2, 1.4.10 | `App.jsx:148-158` |
| A11Y-14 | Moderate | "Escanear OCR" collapses to an icon-only 41×42 control whose name comes from `title` only | 4.1.2, 2.5.8 | `ModuloEntrada.jsx:101-111` |
| A11Y-15 | Moderate | Parking board is a `<div>` grid with no list/table semantics; state/category only in a `title` on a non-focusable div | 1.3.1 | `TableroCajones.jsx:152-172`, `:46` |
| A11Y-16 | Minor | Whole board gets `animate-pulse` on every refresh; no `prefers-reduced-motion` guard | 2.3.3 | `TableroCajones.jsx:99-105` |
| A11Y-17 | Minor | Focus indicator is inconsistent: UA 1 px outline on buttons, custom ring on fields | 2.4.7 | global |
| A11Y-18 | Minor | Raw enum/abbreviation copy: `AUTOMOVIL`, `Mtto.`, `FACTURADO INDIVIDUAL` | 3.1.5 (cognitive) | `ModuloEntrada.jsx:167`; `TableroCajones.jsx:22`; `ModuloSalida.jsx:130` |
| A11Y-19 | Minor | No `aria-busy` on the board during refresh; spinner is visual only | 4.1.3 | `TableroCajones.jsx:116-133` |
| A11Y-20 | Minor | The two `<section>` panels are unnamed, so landmark navigation is unhelpful | 1.3.1 | `App.jsx:103`, `:145` |

---

## 3. Blockers in detail

### A11Y-01 — Form fields have no accessible name (Critical)

axe: `select-name` — *Select element must have an accessible name* (critical). Verified: **every** form control reports `labels.length === 0`.

The three `<label>` elements exist visually but are orphaned — no `for`, and none wrap a control:

| Control | Accessible name today | Should be |
|---|---|---|
| Plate input (`ModuloEntrada.jsx:86`) | placeholder `"Ej. ABC-123"` | "Placa del vehículo" |
| Cajón `<select>` (`:158`) | **none** | "Cajón disponible" |
| Plate search input (`ModuloSalida.jsx:149`) | placeholder `"Placa del vehículo"` | "Placa del vehículo" |

Two consequences worth knowing:

- Placeholder-as-name is not a label. It disappears the moment text is typed, and NVDA/VoiceOver announce the field as *"Ej. ABC-123, edit"* — the field's actual meaning is lost (WCAG 3.3.2).
- The `<select>` is the worst: a screen-reader user tabs into a listbox announced only as *"combobox, A-01 — Planta Baja (AUTOMOVIL)"* with no statement of what is being chosen.

```jsx
// ModuloEntrada.jsx
<label htmlFor="placa-entrada" className="block text-sm font-medium text-slate-700">
  Placa del vehículo
</label>
<input id="placa-entrada" name="placa" autoComplete="off" … />

<label htmlFor="cajon-entrada" …>Cajón disponible</label>
<select id="cajon-entrada" name="cajonId" …>
```

Also add `aria-describedby` from the plate input to the "N libres" counter — right now that useful hint (2 libres) sits inside the label text and is read as part of the field name.

### A11Y-02 — Wrong document language

`<html lang="en">` while the entire UI is Spanish. Screen readers pick a voice from `lang`; with `en`, "Placa del vehículo" is pronounced with English phonetics ("placca del vee-hickle") and mispronounced numerals/currency follow. Fix: `lang="es-MX"` (the app formats with `toLocaleString('es-MX')`, so the regional tag matches the content). Verify with a screen reader afterwards, not by eye.

### A11Y-03 — Selection state is invisible to assistive tech

Both segmented controls are plain `<button>`s whose only state indicator is a class toggle:

```jsx
// ModuloEntrada.jsx:129 — selected border only
${tipoVehiculo === value ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : '…'}
```

Measured: `role=null`, `aria-pressed=null`, `aria-checked=null` on all 5 segmented buttons ("Automóvil", "SUV / Camioneta", "Motocicleta", "Efectivo", "Tarjeta"). Two independent problems:

1. **No state exposure** — AT users hear three identical buttons and cannot know which vehicle type is active, which silently determines *which cajones are offered*. This changes what the form will submit, so it is not cosmetic.
2. **Colour-only affordance** — selection is `indigo` border + `indigo-50` fill. Under a monochrome or low-vision view this is a 1 px border change; add a checkmark glyph and/or `border-width` change.

```jsx
<div role="radiogroup" aria-labelledby="tipo-vehiculo-label" className="grid grid-cols-3 gap-2">
  {TIPOS_VEHICULO.map(({ value, label, icon: Icono }) => (
    <button
      key={value}
      type="button"
      role="radio"
      aria-checked={tipoVehiculo === value}
      onClick={() => setTipoVehiculo(value)}
      …
    >
      <Icono aria-hidden="true" size={18} />
      {label}
      {tipoVehiculo === value && <Check aria-hidden="true" size={14} className="absolute top-1.5 right-1.5" />}
    </button>
  ))}
</div>
```

(If you prefer native semantics: `<input type="radio" className="sr-only" />` inside a `<label className="peer-checked:…">` — same visual, zero ARIA.)

The same fix applies to the Efectivo/Tarjeta pair in `ModuloSalida.jsx:250-267`.

### A11Y-04 — Nothing is announced when content appears

Verified: **0** elements matching `[aria-live]`, `[role="status"]`, `[role="alert"]` anywhere in the app, in every state.

Four separate events insert or replace content with no announcement:

| Event | What appears | Screen reader result |
|---|---|---|
| Registrar Ingreso succeeds | Receipt card `ModuloEntrada.jsx:198-217` | Silence. Focus stays on the now-empty submit area. |
| Cobrar Salida search succeeds | Full quotation: time, breakdown, total, payment buttons (`:182-299`) | Silence — and it pushes the pay button ~600 px below the viewport. |
| Pago succeeds | Form is replaced by receipt (`:88-143`) | Silence **and** focus is lost to `<body>` (see A11Y-12). |
| Connection drops / returns | "Sin conexión" ↔ "En línea" (`App.jsx:84-88`) | Silence. The cashier learns of an outage only when a submit fails. |
| Board refresh | Counts change | Silence. |

```jsx
// receipt
<div role="status" aria-live="polite" className="rounded-xl border border-emerald-300 bg-emerald-50 …">

// errors
<div role="alert" className="… bg-red-50 border-red-200 text-red-700">

// connection badge
<span role="status" aria-live="polite" className="flex items-center gap-1 …">
```

For the salida receipt, do not use `aria-live` alone — that panel *replaces* the form. Move focus to its heading (`tabIndex={-1}`) and announce there.

### A11Y-05 — Touch targets

Spec calls for ≥ 52 px primary actions; WCAG 2.2 AA (2.5.8) requires ≥ 24 × 24 CSS px. Measured on the live page:

| Control | Measured | vs 24 px | vs 52 px spec |
|---|---|---|---|
| "Actualizar" (board refresh) | **74 × 16** | **Fail** | Fail |
| Invoice checkbox | **16 × 16** | **Fail** | Fail |
| "Registrar Ingreso" (primary) | 823 × 40 / 286 × 40 mobile | pass | Fail |
| "Confirmar Pago y Liberar Cajón" | 808 × 44 | pass | Fail |
| "Efectivo" / "Tarjeta" | 400 × 44 | pass | Fail |
| Plate input / select / "Buscar" | 42 / 43 / 42 | pass | Fail |
| "Escanear OCR" | 138 × 42 → **41 × 42** at 375 px | borderline | Fail |
| Tabs | 432 × 50 | pass | borderline |
| Vehicle type buttons | 269 × 64 | pass | pass |

The 16 px refresh control is the outlier: it is a bare text button (`text-xs`) with an icon, meant to be hit with a thumb on a tablet, and it is the only way to force a board refresh. The 16 px checkbox is a motor-control failure — the label is clickable, but the visual check box itself invites a 16 px tap.

```jsx
// TableroCajones.jsx — give it a real hit area
<button className="flex items-center gap-1.5 min-h-[44px] px-3 -mx-3 rounded-lg …">
```

```jsx
// ModuloSalida.jsx:272 — 24 px minimum, 44 px comfortable
<label className="flex items-center gap-2.5 min-h-[44px] cursor-pointer select-none">
  <input type="checkbox" className="w-5 h-5 …" />
```

Change `py-2.5` → `min-h-[52px]` on `ModuloEntrada.jsx:186` and `ModuloSalida.jsx:290`.

### A11Y-06 / A11Y-07 — Contrast

See §4. Short version: the **secondary text token is too light across the whole app** (`slate-400` at 2.63:1 on white is used for every supporting label and micro-count), the connection badge is unreadable (2.47:1), the green/red *numbers* are below AA, and the payment CTA is white on `emerald-600` at **3.65:1** — a primary action that fails AA.

### A11Y-08 — Timed removal of content

- `ModuloEntrada.jsx:40-46` — the entry receipt (plate, cajón, entry time, **estancia ID**) is destroyed after **8 s**.
- `ModuloSalida.jsx:37-47` — the payment receipt (total charged, **autofactura token**) is destroyed after **12 s**, and the same timer wipes the plate field and quotation.

These are the two screens a cashier would want to read aloud to a customer, or copy an ID/token from. WCAG 2.2.1 requires the user be able to extend, adjust or turn off a time limit where it affects content they need. Either remove the timers, add a "Cerrar" affordance and let the receipt persist, or expose a pause. The autofactura token being auto-erased is the sharpest edge here: it is a one-time value with no way to retrieve it from this UI.

### A11Y-09 — Errors are silent and unlinked

Current error markup (`ModuloEntrada.jsx:174-180`) is a styled `<div>` with an icon. Measured on the live page: no `role`, no `aria-live`, and the offending input carries no `aria-invalid` / `aria-describedby`. A screen-reader user submits, hears nothing, and cannot tell which field failed. Two of the three messages are field-specific ("Ingresa la placa del vehículo", "No hay cajones disponibles para este tipo de vehículo") — the second one is really about the select.

```jsx
<input
  id="placa-entrada"
  aria-invalid={!!error && !placa.trim()}
  aria-describedby={error ? 'entrada-error' : undefined}
  …
/>
{error && <div id="entrada-error" role="alert" className="…">{error}</div>}
```

---

## 4. Colour audit

### 4.1 Verified failures (1.4.3)

| Foreground | Background | Ratio | Needs | Where | Suggested token |
|---|---|---|---|---|---|
| `#90A1B9` slate-400 | `#FFFFFF` | **2.63** | 4.5 | Header subtitle, "Total cajones", "Disponibles", "Ocupados", "Actualizado 7:26 p.m." | `slate-600` `#45556C` → 7.4 |
| `#90A1B9` slate-400 | `#F1F5F9` | **2.40** | 4.5 | Footer "ParkControl v2.0 · Backend localhost:3000" | `slate-600` → 6.9 |
| `#00BC7D` emerald-500 | `#FFFFFF` | **2.47** | 4.5 | "En línea" connection badge | `emerald-700` `#007A55` → 5.4 |
| `#009966` emerald-600 | `#FFFFFF` | **3.65** | 4.5 | "3" / "Disponibles" stat, "2 libres", mobile "3 libres" | `emerald-700` `#007A55` → 5.4 |
| `#FB2C36` red-500 | `#FFFFFF` | **3.81** | 4.5 | "1" / "Ocupados" stat, mobile "1 ocupado", **"Sin conexión"** | `red-700` `#C10007` → 6.4 |
| `#FFFFFF` | `#009966` emerald-600 | **3.65** | 4.5 | **"Confirmar Pago y Liberar Cajón"** (14 px/600) | `emerald-700` bg → 5.4 |
| `#90A1B9` (placeholder) | `#FFFFFF` | **2.63** | 4.5 | Both plate inputs' placeholder | `slate-500` `#62748E` → 4.76 |

Note on the two counts in the header: 18 px bold is **not** "large text" under WCAG (large = 24 px, or 18.66 px + bold), so the 4.5:1 threshold applies — that is why `emerald-600` and `red-500` fail as numbers even though they read fine at a glance.

### 4.2 Non-text contrast (1.4.11)

Interactive field boundaries measure **1.49:1** (`#CAD5E2` slate-300 border on white), against a 3:1 minimum for controls that must be perceivable in order to be found. Affects the plate input, the cajón select, the search input and the OCR button. Card borders can stay light — they are decorative — but field borders cannot.

Fix: `border-slate-500` (`#62748E`, 4.76:1) on inputs/selects, or keep the hairline and add a filled `bg-slate-50` field background plus a 3:1 rule.

### 4.3 axe false positives — do not "fix" these

axe-core 4.11.1 reported 26 nodes under `color-contrast`. **17 of them are mis-parses** of Tailwind v4 `oklch()` values (it resolved `text-slate-700` to `#98a0ab` and `text-emerald-700` to `#7fbcaa`). Verified values:

| Element | axe claimed | Measured | Status |
|---|---|---|---|
| `h3` "MAPA DE OCUPACIÓN" (slate-500) | 1.98 | `#62748E` on white = **4.76** | Pass — false positive |
| Legend "Automóvil / Motocicleta / Libre / Ocupado" | 1.98 | `#62748E` = **4.76** | Pass — false positive |
| "Planta Baja" (slate-700) | 2.64 | `#314158` = **10.36** | Pass — false positive |
| Card code "A-01 / A-02 / M-01 / A-03" | 2.51–2.57 | `#314158` on `#ECFDF5` = **9.83** | Pass — false positive |
| Badge "Libre" (emerald-100 bg / emerald-700) | 2.02 | `#007A55` on `#D0FAE5` = **4.72** | Pass — false positive |
| Badge "Ocupado" (red-100 bg / red-700) | 2.51 | `#C10007` on `#FFE2E2` = **5.27** | Pass — false positive |
| Floor summary "3 libres" / "1 ocupado" | 2.17 / 2.78 | **5.36** / **6.42** | Pass — false positive |

The 9 remaining nodes (header subtitle, three stat labels, "En línea", timestamp, "2 libres", footer ×2) are genuine and are listed in §4.1. Also found manually but missed by the tool: the green/red **stat numbers**, the mobile summary counts, the payment CTA, and placeholder text.

Upgrade axe-core when a build fixes `oklch` resolution, otherwise this report will keep re-surfacing the same false positives.

---

## 5. Structure, keyboard and focus

**Headings.** One heading exists on the whole page — `h3 "MAPA DE OCUPACIÓN"` (`TableroCajones.jsx:119`). The board's real title, "Tablero de Ocupación en Tiempo Real" (`App.jsx:149-151`), is a `<div>` with a grid icon. So the heading outline is occupied by a *sub*-label of a widget that has no parent heading. Suggested outline:

```
h1  ParkControl — Panel de Operación de Caja
 h2  Registrar Entrada / Cobrar Salida      (the active tab panel's label)
 h2  Tablero de Ocupación
  h3  Planta Baja
```

**Landmarks.** `header` / `main` / `footer` are present and top-level — good. But both `<section>`s (`App.jsx:103`, `:145`) are unnamed, so the landmark list reads as generic "section". Add `aria-labelledby` pointing at each panel's heading. No skip link; low impact with this little chrome, but it costs nothing.

**Tab strip (A11Y-11).** Visually it is a tab bar (underline, selected state, side-by-side); semantically it is two unrelated buttons with `aria-selected=null` and no `role`. Users of AT get no sense that these are alternative views of the same panel, and screen readers cannot jump between them.

```jsx
<div role="tablist" aria-label="Operaciones de caja">
  <button role="tab" id={`tab-${id}`} aria-selected={tabActiva === id}
          aria-controls={`panel-${id}`} tabIndex={tabActiva === id ? 0 : -1} …>
</div>
<div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} tabIndex={0}>…</div>
```

Add Left/Right arrow key handling — the WAI-ARIA tabs pattern expects it once you declare the roles.

**Focus.** Tab order follows DOM and there are 10 stops on the entrada view; no trap, no unreachable control. Indicators: buttons fall back to the UA 1 px `outline: auto` (visible but inconsistent, and in a slightly different colour per element); inputs/selects use a 2 px indigo ring via `focus:outline-none` + `focus:ring-2`. So 2.4.7 is technically met but reads as unfinished. Unify:

```jsx
focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2
```

One specific trap: on the selected vehicle button, the focus ring sits directly on the `indigo-500` selection border — focus and selection look the same. An offset ring fixes it.

**Focus loss (A11Y-12).** `ModuloSalida` returns the receipt *instead of* the form (`:88`), unmounting the button that had focus. Focus lands on `<body>`, so the next Tab restarts at the header. Same pattern after "Nueva consulta". Move focus deliberately.

---

## 6. Semantics of the board (A11Y-15)

Each cajón is:

```jsx
<div title="A-01 · AUTOMOVIL · DISPONIBLE">   {/* not focusable, not interactive */}
  <Car />                                     {/* aria-hidden */}
  <span>A-01</span>
  <span>Libre</span>
</div>
```

Good news: state is **not** colour-only — every card carries a "Libre / Ocupado / Mtto." word, and the legend pairs each dot with its label. 1.4.1 passes.

Weak spots:

- No list or table semantics, so a screen reader reads "A-01 Libre A-02 Ocupado M-01 Libre A-03 Libre" as undifferentiated text. A `<ul>`/`<li>` per floor (with `<h3>` floor names) or a real `<table>` with `cajón / categoría / estado` columns would make "how many are free on Planta Baja?" answerable.
- The `title` attribute carries the only explicit category/status pair (`A-01 · AUTOMOVIL · DISPONIBLE`), and it is on a non-focusable element — effectively invisible to keyboard and touch users, and to touch AT. The car/bike icon conveys category visually only; add visually-hidden text instead of the `title`.
- Category and state vocabularies differ (`AUTOMOVIL` vs "Automóvil", `DISPONIBLE` vs "Libre", `MANTENIMIENTO` vs "Mtto.") — pick one word per concept (see A11Y-18).

---

## 7. Layout issue at 375 px (A11Y-13)

The board header is `flex items-center justify-between` containing the title and an `md:hidden` count summary (`App.jsx:148-158`). At 375 px the title wraps around the counts, rendering as:

> **Tablero de Ocupación** 3 libres 1 ocupado **en Tiempo Real**

Reading order jumbles and the heading looks broken. Stack the two rows under `sm`, or move the counts into the board body. Related: this mobile summary duplicates the header stats but uses *different* colour tokens (`emerald-600` / `red-500` — both failing contrast) than the floor summary (`emerald-700` / `red-700`), so two visually different greens mean "available" on the same screen.

---

## 8. What already works

Worth keeping when you refactor — these were checked and pass:

- `header` / `main` / `footer` landmarks, single `main`, no duplicates, content inside landmarks.
- `<title>` present and descriptive ("ParkControl – Panel de Caja").
- Zoom not blocked: no `user-scalable=no`, no `maximum-scale`, `meta-viewport-large` passes — 200 % resize is possible.
- No horizontal overflow: `scrollWidth === clientWidth` at 375 px.
- All 10 buttons have discernible text (no unnamed buttons in the rendered states).
- All 17 icons render `aria-hidden="true"` — no icon-name noise.
- No duplicate `id`s, no nested interactive controls, no `aria-hidden` on focusable content.
- Status is encoded by **word + colour**, never colour alone (1.4.1).
- Primary CTA text `#FFFFFF` on `#4F39F6` = **6.46:1** — comfortably passing; the button token is right, it is only the emerald CTA that fails.
- Typed plate input auto-uppercases and caps at 10 chars — matches plate formats, helps motor users.
- Body text (`slate-700`, 10.36:1) and labels (`slate-700`, 10.36:1) are strong; the palette is only too light in its *secondary* tier.

---

## 9. Remediation order

**Ship-blocking, ~half a day**

1. `index.html`: `lang="es-MX"`. *(A11Y-02 — one line, whole-app benefit)*
2. Associate all three labels; add `aria-describedby` for the "N libres" hint. *(A11Y-01)*
3. `role="radiogroup"` + `radio`/`aria-checked` on vehicle type and payment method; add a check glyph to the selected state. *(A11Y-03)*
4. Add `role="status"` to receipts and the connection badge, `role="alert"` to error banners. *(A11Y-04, A11Y-09)*
5. Swap the failing colour tokens per §4.1; darken field borders per §4.2. *(A11Y-06, A11Y-07)*
6. Hit areas: refresh button ≥ 44 px, checkbox 20–24 px box in a 44 px label, primaries `min-h-[52px]`. *(A11Y-05)*
7. Remove or extend the 8 s / 12 s timers; stop wiping the autofactura token. *(A11Y-08)*

**Next pass, ~half a day**

8. Real heading outline + named sections. *(A11Y-10, A11Y-20)*
9. `tablist` / `tab` / `tabpanel` + arrow keys. *(A11Y-11)*
10. Focus management on panel swap; unified `focus-visible` ring. *(A11Y-12, A11Y-17)*
11. Board as list/table with a heading per floor; replace `title` with visible + sr-only text. *(A11Y-15)*
12. Fix the 375 px header wrap; one green/red token per meaning. *(A11Y-13)*

**Opportunistic**

13. `aria-busy` on refresh, `motion-safe:` on the pulse, plain-language state labels, `autoComplete`/`inputMode` on plate fields. *(A11Y-14, 16, 18, 19)*

---

## 10. How to retest

1. Re-run the automated audit on **each** state — entrada, entrada with no availability, salida empty, salida with quotation, salida receipt, error banner. The first audit you ran only sees the initially-rendered tab; the salida panel contains half the app.
2. Keyboard only, no mouse: Tab from load to the board. Every stop must be visible, in reading order, and every segmented control must announce its state.
3. Screen reader spot-check (NVDA on Windows, or VoiceOver on macOS/iPadOS): submit an entry and confirm the receipt is read; search a plate and confirm the total is read; toggle connection loss and confirm it is announced.
4. 375 × 812 and 913 × 931, plus browser zoom at 200 %.
5. Contrast: re-check with axe-core ≥ 4.12 (or a tool that resolves `oklch`) and confirm the §4.3 false positives are gone rather than re-fixed.

**Not covered by this audit:** real screen-reader output (all announcements inferred from markup), Voice Control / switch access, high-contrast and forced-colours modes, iOS Safari and Android Chrome differences, and WCAG AAA or EN 301 549 clause-level mapping beyond AA. Those are worth a follow-up pass before shipping to a kiosk fleet.
