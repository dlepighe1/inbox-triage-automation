---
name: "Relay"
description: "A glassmorphic inbox for scanning mail, reviewing suggestions and correcting labels."
colors:
  accent: "#88f4dc"
  action: "#8cefd9"
  action-hover: "#acffed"
  action-ink: "#082b33"
  action-ink-hover: "#062b33"
  selected: "#b6fdf31c"
  label-ink: "#a2f9e3"
  label-fill: "#24776f5e"
  review-ink: "#ffdda1"
  review-fill: "#9a611e57"
  risk-ink: "#ffc3b7"
  risk-fill: "#973d375c"
  important-ink: "#e6e2ff"
  important-fill: "#6761d05c"
  navy: "#061526"
  glass: "#08172d9e"
  list: "#0b1f3587"
  opaque: "#10273e"
  dialog: "#10283ef7"
  control: "#122f43a8"
  field: "#05122259"
  ink: "#f6faff"
  muted: "#bfd2e3"
  message: "#e1edf7"
  line: "#dcf6ff27"
  sub: "#effaff10"
typography:
  headline:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "clamp(32px, 3vw, 43px)"
    fontWeight: 660
    lineHeight: 1.18
    letterSpacing: "-0.036em"
  title:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "clamp(22px, 2vw, 29px)"
    fontWeight: 660
    lineHeight: 1.18
    letterSpacing: "-0.036em"
  result:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 650
    lineHeight: 1.5
    letterSpacing: "-0.02em"
  message:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.7
  body:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  sender:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 650
    lineHeight: 1.5
  button:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.5
  action:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 710
    lineHeight: 1.5
  label:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 610
    lineHeight: 1.5
  filter:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.5
  secondary:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 450
    lineHeight: 1.5
  badge:
    fontFamily: "DM, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 650
    lineHeight: "21px"
rounded:
  badge: "40px"
  control: "10px"
  row: "12px"
  panel: "16px"
  avatar: "50%"
spacing:
  icon-gap: "9px"
  control-gap: "12px"
  row-gap: "13px"
  compact-gutter: "14px"
  gutter: "19px"
  section-gap: "22px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.action-ink}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    padding: "0 17px"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
    textColor: "{colors.action-ink-hover}"
  button-secondary:
    backgroundColor: "{colors.control}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 17px"
  button-secondary-hover:
    textColor: "{colors.accent}"
  button-utility:
    backgroundColor: "{colors.sub}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    width: "39px"
    padding: "0"
  button-utility-hover:
    textColor: "{colors.accent}"
  nav-current:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.accent}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 17px"
  filter:
    textColor: "{colors.muted}"
    typography: "{typography.filter}"
    rounded: "{rounded.control}"
    padding: "0 9px"
  filter-selected:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.accent}"
  field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "10px 13px"
    width: "100%"
  mail-row:
    textColor: "{colors.ink}"
    rounded: "{rounded.row}"
    padding: "17px 13px"
    width: "100%"
  mail-list:
    backgroundColor: "{colors.list}"
    rounded: "{rounded.panel}"
    padding: "16px 12px 10px"
  reader:
    rounded: "{rounded.panel}"
    padding: "clamp(24px, 2.5vw, 37px)"
  dialog:
    backgroundColor: "{colors.dialog}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "27px"
    width: "min(490px, 94vw)"
  badge-label:
    backgroundColor: "{colors.label-fill}"
    textColor: "{colors.label-ink}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "0 8px"
  badge-review:
    backgroundColor: "{colors.review-fill}"
    textColor: "{colors.review-ink}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "0 8px"
  badge-risk:
    backgroundColor: "{colors.risk-fill}"
    textColor: "{colors.risk-ink}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "0 8px"
  badge-important:
    backgroundColor: "{colors.important-fill}"
    textColor: "{colors.important-ink}"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "0 8px"
---

# Relay design system

## Overview

**Creative North Star — Relay inbox**

Relay opens on **All mail**. Senders, subjects and status badges make the inbox easy to scan. **Needs review** narrows the same list to outstanding decisions. The reading pane keeps the message, the classifier’s suggestion and the owner’s decision in that order.

The dark glass lets broad curves of light show through the workspace. A denser navy surface behind the message keeps the text legible. Teal connects the active view to the selected message, while amber and coral call attention to decisions that need a person.

**Key Characteristics**

- A single list for incoming mail, with review and labeled filters.
- A distinct reading surface with a visible path to correct the label.
- Text and icons alongside color for review and safety states.

[Desktop inbox](screens/inbox.png) · [Mobile inbox](screens/mobile-inbox.png) · [Mobile review](screens/mobile-review.png) · [Safety flag](screens/safety.png) · [Setup](screens/setup.png) · [Activity](screens/activity.png)

## Colors

### Primary

Mint teal marks the active page, selected filter, keyboard focus and model icon. The confidence bar runs from blue to mint. Solid mint with dark lettering identifies primary actions. Most applied labels use a translucent teal badge.

### Secondary

Amber identifies **Review** in the list and a clock accompanies the reason in the reader. Coral identifies **Safety flag**, the warning triangle and the explanation below the message. The peach count on Alerts reports the number of alerts.

**The Status Rule.** State the reason for review in words. Keep the safety warning visible even when the confidence bar is full.

### Tertiary

Periwinkle distinguishes an applied **Important** label. The label stays visually distinct from an amber review request, even when the model suggests Important.

### Neutral

Ice white carries names, titles and actions. Pale blue carries the message. Blue grey carries preview text, definitions and supporting details. Darker insets distinguish fields from the surrounding navy glass.

## Typography

Relay embeds variable DM Sans under the family name `DM`. The fallback stack uses the system UI face and generic sans serif. The same family handles the wordmark, prose and controls.

| Role | Treatment |
| --- | --- |
| Page and subject | Balanced lines, close tracking and fluid sizing. The page title reduces to 30px at the single-pane breakpoint. |
| Mail row | A stronger sender name above a quieter single-line subject. The right edge aligns status and tabular confidence figures. |
| Reading pane | Body text preserves line breaks and wraps within 66ch. Its line spacing is more generous than the preview. |
| Decision | The suggested category carries the largest type in this section. The percentage, reason and category definition remain secondary. |

## Layout

The workspace centers within 1420px. The header aligns the brand, page navigation and environment indicator. A separate title row holds the message counts, classification mode and primary action.

| Viewport width | Inbox and editor |
| --- | --- |
| Above 1080px | The list and reader use `minmax(340px, .83fr)` and `minmax(435px, 1.27fr)` with a 19px gap. The list scrolls independently below the search field. |
| 800–1080px | The two columns narrow to `minmax(314px, .9fr)` and `minmax(398px, 1.2fr)` with a 14px gap. The reader drops the small classifier source beside the suggestion heading. |
| 541–799px | Navigation occupies a second header row. The list uses page scrolling. Opening a message replaces the list with the reader and **Back to mail**. |
| Up to 540px | The single-pane layout continues. Mode and primary action share a full row. The category field and save button stack. Message text reduces to 15px. |

The reader groups the sender and subject, the suggestion and the decision with 22px intervals. Controls sit closer together with 9–12px gaps. Activity and Alerts use one panel with divided rows. On narrow screens, event details move below the event name and time.

## Elevation & Depth

Three large curved bands of light sit behind the workspace. The header and main panels blur the background (30px, 125% saturation). A fine inner highlight defines the upper edge. A second inset line outlines the surface, and a diffuse shadow separates it from the background. The list admits more color than the reader.

Dialogs use a near-opaque fill and dim the workspace through a blurred backdrop (6px). Reduced transparency hides the decorative background and gives the main surfaces a solid navy fill.

**The Reading Rule.** Keep the message, suggestion and decision together on one surface. Separate them with spacing and fine rules.

## Shapes

Corners tighten as elements get smaller, from panels to message rows, controls and controls. Status badges use a full pill, a fine outline and text. Circular pastel initials identify senders. Thin outline icons accompany text. The confidence indicator uses a rounded track (6px high) with a left-aligned fill.

## Components

### Navigation and filters

**Inbox**, **Activity**, **Alerts** and **Guide** share the header. A tint, fine inset border and teal text mark the current destination. Inbox filters use the same selected treatment. Switching filters clears search and sort. Search and the lowest-confidence sort control share a row below the filters.

### Mail row

The initials anchor the left edge. Sender and subject truncate independently, leaving the badge and confidence visible. Hover lightens the row. Selection adds a blue-green gradient, a fine mint outline and a slight enlargement of the avatar. The first match supplies the initial desktop preview.

### Labels and review

Guests can create a label in Settings or directly in the decision form. A muted violet pill distinguishes a custom label. In Labels, let people compare a definition with a practice message before saving. Display the proposed action, confidence and classifier. On a saved meaning-based decision, expand the reasoning to see the closest alternative and original prediction. Phrase-only matches still require a human decision. Needs review shows unresolved messages. Activity preserves previous review entries and links each subject to the current decision.

### Reader and decision

The reader shows sender, status, subject and message before **Model suggestion**. The suggestion includes the category, percentage, bar, reason and an expandable JSON view. **Human decision** replaces the suggestion when no prediction exists. A safety flag leaves the initial category choice empty.

The decision form pairs a label selector with **Save label** or **Queue label**. Its definition follows the selection. A review note expands on request. **Edit label** reopens an editable decision, and **Save change** remains disabled until the choice differs.

### Actions and fields

Primary buttons brighten and rise slightly on hover. Mode and edit controls use a translucent fill with an inset border. Main actions and decision fields have a minimum height of 44px. The standard focus outline is 3px wide with a 2px offset. Mail rows draw it inside the row. Search outlines the surrounding field when the input receives focus.

### Setup and feedback

Inboxes, Labels, Sim account, Rules and Gmail share a settings dialog. Confirming an inbox switch replaces the tab’s data. Cancel preserves the previous state. Expand an alert to read its cause and next step. The Rules tab groups Automatic, Assisted and Manual as radio choices. The selected row gains a teal outline. Automatic mode shows the threshold. Manual mode hides classifier controls. A bottom notice reports saved decisions, while inline feedback stays inside an open dialog.

The workspace fades out over 140ms and in over 240ms while the header stays in place. The reader appears over 420ms, dialogs over 320ms and the confidence bar fills over 600ms. Reduced motion removes animations and transitions.

## Do's and Don'ts

- Do keep All mail first and show the review count beside the total.
- Do repeat the selected sender’s initials in the reader and show the full subject there.
- Do pair confidence with a percentage and the classifier’s reason.
- Do keep Back to mail visible above the message in the single-pane layout.

- Don’t use avatar color to communicate urgency.
- Don’t treat a high confidence score as clearance for a safety flag.
- Don’t show a prediction bar for a manual decision without a model result.
- Don’t rely on motion or transparency to identify the selected view.
