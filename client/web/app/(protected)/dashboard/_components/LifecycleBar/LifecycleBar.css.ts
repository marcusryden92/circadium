import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space, media, radii } from "@/lib/theme/scales";
import { text } from "@/lib/theme/typography.css";
import { themeTransition } from "@/lib/theme/transitions";
import { backdropFilters } from "@/lib/theme/effects";
import {
  AGENDA_HEADER_HEIGHT,
  AGENDA_LIST_TOP_PADDING,
} from "../AgendaCard/AgendaCard.css";

// Full width of the card, pinned flush under the Agenda header while the list
// scrolls beneath it. The warning color is the outline; the fill is a tint of
// the header's own glass, blurred like it, so rows passing under stay
// unreadable and the bar reads as part of the header. On mobile the header is
// in flow and the page scrolls, so the bar simply follows it.
export const bar = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: `${space["2"]}px ${space["3.5"]}px`,
  padding: `${space["3"]}px ${space["5"]}px`,
  position: "sticky",
  // A sticky offset is measured from the scroller's content edge, which
  // already sits below the list's top padding, so the same negative distance
  // that pulls the bar up to the header at rest keeps it there while pinned.
  top: AGENDA_HEADER_HEIGHT - AGENDA_LIST_TOP_PADDING,
  zIndex: 50,
  marginTop: AGENDA_HEADER_HEIGHT - AGENDA_LIST_TOP_PADDING,
  background: `color-mix(in srgb, ${vars.status.warning} 16%, ${vars.glass.bgDeep})`,
  backdropFilter: backdropFilters.panel,
  WebkitBackdropFilter: backdropFilters.panel,
  borderTop: `1px solid ${vars.status.warning}`,
  borderBottom: `1px solid ${vars.status.warning}`,
  color: vars.ink,
  transition: themeTransition,
  "@media": {
    [media.mobile]: {
      position: "static",
      marginTop: 0,
      padding: `${space["3"]}px ${space["4"]}px`,
    },
  },
});

export const barText = style([
  text.body,
  {
    flex: "1 1 220px",
    margin: 0,
    fontWeight: 600,
    color: "inherit",
  },
]);

export const barActions = style({
  display: "inline-flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: space["3"],
});

export const primaryButton = style({
  background: vars.status.success,
  color: vars.textOnAccent,
  borderRadius: radii.pill,
});

// The other answers stay quiet: underlined text, no fill, so the one button
// reads as the answer the bar hopes for.
export const quietLink = style([
  text.bodySm,
  {
    background: "none",
    border: "none",
    padding: `${space["1"]}px ${space["0.5"]}px`,
    cursor: "pointer",
    color: "inherit",
    fontWeight: 600,
    textDecoration: "underline",
    textUnderlineOffset: 3,
    selectors: {
      "&:hover": { textDecorationThickness: 2 },
      "&:focus-visible": {
        outline: `2px solid ${vars.ink}`,
        outlineOffset: 2,
      },
    },
  },
]);
