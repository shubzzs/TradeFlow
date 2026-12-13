---
name: TradeFlow
description: An inspectable educational order simulator interface.
colors:
  navy: "#142b47"
  navy-soft: "#26425f"
  signal-red: "#b5322c"
  signal-red-dark: "#8e2522"
  carbon-purple: "#5d486f"
  focus-blue: "#4777a3"
  paper: "#ffffff"
  ground: "#f2f5f8"
  line: "#d7dfe7"
  muted: "#526579"
  green: "#256b4f"
  red-pale: "#fae9e7"
  purple-pale: "#f0ebf4"
  green-pale: "#e8f3ed"
typography:
  display:
    fontFamily: '"Segoe UI", Arial, sans-serif'
    fontSize: "clamp(1.7rem, 3vw, 2.45rem)"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-.035em"
  body:
    fontFamily: '"Segoe UI", Arial, sans-serif'
    fontSize: ".9rem"
    fontWeight: 400
    lineHeight: 1.5
  copy:
    fontFamily: '"Segoe UI", Arial, sans-serif'
    fontSize: ".96rem"
  small:
    fontFamily: '"Segoe UI", Arial, sans-serif'
    fontSize: ".8125rem"
  label:
    fontFamily: '"Segoe UI", Arial, sans-serif'
    fontSize: ".75rem"
    fontWeight: 750
    letterSpacing: ".13em"
  base:
    fontFamily: '"Segoe UI", Arial, sans-serif'
    fontSize: "1rem"
  section:
    fontFamily: '"Segoe UI", Arial, sans-serif'
    fontSize: "1.25rem"
  headline:
    fontFamily: '"Segoe UI", Arial, sans-serif'
    fontSize: "1.375rem"
  balance:
    fontFamily: '"Segoe UI", Arial, sans-serif'
    fontSize: "clamp(1.8rem, 3vw, 2.55rem)"
components:
  button-primary:
    backgroundColor: "{colors.signal-red}"
    textColor: "{colors.paper}"
    padding: "11px 16px"
    height: "45px"
  button-primary-hover:
    backgroundColor: "{colors.signal-red-dark}"
    textColor: "{colors.paper}"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.navy}"
    padding: "10px 12px"
    height: "44px"
---

# Design System: TradeFlow

## Overview

**Creative North Star: "The Order-Coupon Desk"**

TradeFlow presents a simulated order as a paper coupon that can be followed through each lifecycle event. The first-visit showcase makes that lifecycle visible before sign-in; the authenticated desk keeps crisp ticket stock, ruled fields, perforated dividers, and stamped states without implying a live brokerage terminal.

The interface is optimized for a learner discovering and then operating the simulator: fixed seeded prices and a truthful lifecycle diagram introduce the workflow, while the signed-in desk keeps cash and holdings visible, the ticket actionable, and the ledger inspectable. All market and account values remain explicitly simulated.

**Key Characteristics:**
- Carrier navy anchors navigation and primary reading order.
- Signal red is reserved for the main action and cancellation language.
- Carbon purple distinguishes completed simulated execution.
- Ruled tables and ticket edges organize information instead of shadows.
- Order values remain text from the API; the UI does not calculate financial totals.

## Colors

The palette pairs cool paper neutrals with carrier navy and two restricted status colors.

### Primary
- **Carrier Navy** (#142b47): Header, headings, selected buy control, and accepted/processing states.
- **Signal Red** (#b5322c): Primary actions and order-entry emphasis.
- **Signal Red Deep** (#8e2522): Primary hover and rejection/cancellation text.

### Secondary
- **Carbon Purple** (#5d486f): Sell-side selection, completed execution, and the simulator ticket stamp.
- **Completed Green** (#256b4f): Reserved for positive account feedback.

### Neutral
- **Paper White** (#ffffff): Forms and data sheets.
- **Cool Ground** (#f2f5f8): Main page background.
- **Rule Line** (#d7dfe7): Section and table dividers.
- **Reading Slate** (#526579): Supporting text and labels.
- **Red Pale** (#fae9e7): Rejection and cancellation states.
- **Purple Pale** (#f0ebf4): Filled state.
- **Green Pale** (#e8f3ed): Positive feedback.

### Named Rules
**The Simulation Boundary Rule.** Every surface that could be mistaken for a market view must say that prices or activity are simulated; never present live-market or real-money claims.

**The Status Ink Rule.** Red means primary action or rejection/cancellation; purple means sell-side selection or completed simulated execution. Do not repurpose status colors decoratively.

## Typography

**Display Font:** Segoe UI (with Arial, sans-serif fallbacks)  
**Body Font:** Segoe UI (with Arial, sans-serif fallbacks)  
**Label/Mono Font:** No separate label face; measured numeric values use tabular figures.

**Character:** A familiar workhorse sans keeps operational language immediate. Scale, weight, and tracked uppercase labels provide hierarchy without a decorative display face.

### Hierarchy
- **Display** (700, clamp(1.7rem, 3vw, 2.45rem), 1.12): Page title.
- **Hero** (700, clamp(2.15rem, 4vw, 3.4rem), 1.04): First-visit showcase statement.
- **Headline** (700, 1.35rem, 1.2): Major page panels.
- **Title** (700, 1.15rem, 1.2): Positions and order ledger.
- **Body** (400, .9rem, 1.5): Form and table content.
- **Copy** (.96rem): Page-level explanations.
- **Small** (.8125rem): Control and supporting text.
- **Label** (750, .75rem, tracked .13em, uppercase): Data groups and ticket headings.
- **Section** (1.25rem): Positions and order ledger.
- **Headline** (1.375rem): Primary working panels.
- **Balance** (clamp(1.8rem, 3vw, 2.55rem)): Available simulated cash.

### Named Rules
**The Legibility Rule.** Keep amounts tabular and labels small but high contrast; never use the ticket metaphor to shrink or obscure data.

## Layout

The main content uses a centered fluid container capped at 1380px. Before sign-in, a navy showcase pairs the product explanation with the simulated order lifecycle, then places account access beside the live API's fixed seeded-instrument list. After sign-in, the cash overview leads into a two-column workbench: order ticket beside seeded instruments. Positions and the order ledger follow at full width. Authenticated navigation links to these sections. At 980px the workbench and landing sections stack and balance refresh controls move to their own row; at 620px the account strip, showcase flow, and headings reflow for a narrow screen. Tables keep their own horizontal scroll region on narrow screens.

Spacing is most generous above the page title and between work areas. Fields and closely related controls remain compact. The interface does not use a fixed sidebar or hide key actions behind navigation.

## Elevation & Depth

The interface is flat by default and uses no box shadows. White sheets sit against a cool ground; 1px rules, dashed coupon perforations, and restrained color fields establish grouping and depth. The only authored entrance is the receipt-like reveal of success feedback.

### Named Rules
**The Rule-Not-Shadow Rule.** Use borders and surface contrast to separate working areas; do not add ambient shadows to paper sheets.

## Shapes

Working surfaces and controls use square corners. The circular information mark and status dot are small exceptions for their familiar informational and state meanings. The order ticket uses a dashed divider as a functional perforation cue; do not round the whole panel into a generic card.

## Components

### Buttons
- **Shape:** Square corners.
- **Primary:** Signal-red fill, white text, 11px 16px padding, 45px minimum height.
- **Hover / Focus:** Darken to signal red deep; retain a clearly visible 3px keyboard outline.
- **Secondary:** Navy text on a transparent ground with a 1px current-color border.

### Chips
- **Style:** Compact rectangular status labels with a 1px role-colored border.
- **State:** Accepted/processing use cool navy neutrals; filled uses carbon purple; rejected/cancelled use signal red.

### Cards / Containers
- **Corner Style:** Square.
- **Background:** Paper white against cool ground.
- **Shadow Strategy:** None; see Elevation & Depth.
- **Border:** 1px neutral rule. The order ticket's right/bottom divider is dashed.
- **Internal Padding:** 19–32px for work sheets; 12–24px for compact ledger sheets.

### Inputs / Fields
- **Style:** White fill, 1px slate rule, square corners, 10px 12px padding, and 44px minimum height.
- **Focus:** 3px blue outline offset by 3px.
- **Error / Disabled:** Errors use dark red copy; unavailable order entry is disabled when seeded instruments cannot load.

### Navigation
- **Style:** Compact navy top bar with the TradeFlow wordmark, persistent simulator-only label, API reference, and authenticated section links and session controls.
- **Mobile:** Preserve the simulator label and sign-out. Authenticated section links wrap to their own row; the header API link moves to the footer at the narrowest widths.

### First-Visit Showcase
The navy hero names the simulator boundary and diagrams accepted/processing outcomes without presenting a fake live order. The sign-in form sits beside the actual seeded instrument response, labeled as fixed simulated prices. This lets visitors understand the product before authentication without invented holdings, charts, or market claims.

### Order Ticket
The order form is the signature coupon: a ruled header, SIM stamp, instrument and side selectors, quantity, optional limit price, and explicit simulator note. Limit price appears only for limit orders. The form sends decimal strings to the API and leaves fees, reservations, and execution decisions to the backend.

### Order Ledger
Newest-first rows link to an inspectable event timeline. Accepted orders may expose cancellation; processing and terminal orders do not. Open timelines refresh while the worker is processing the order.

## Do's and Don'ts

- **Do** label seeded prices and simulated account values in context.
- **Do** use API values directly; do not compute financial totals in browser floating-point arithmetic.
- **Do** preserve order events as an inspectable sequence.
- **Do** keep sign-in, order submission, cancellation, loading, error, and empty states explicit.
- **Don't** add live-looking charts, streaming quotes, or real-trading language.
- **Don't** use a decorative stock-market icon set, glows, gradients, or generic rounded-card grids.
- **Don't** let the ticket visual metaphor obscure quantity precision, status, or the simulation boundary.
