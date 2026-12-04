import type { FeatureVignetteKind } from "@/components/landing/FeatureVignettes";

type Line = { text: string; emphasis?: boolean };

type ShotKey = "calendar" | "mindmap" | "graph";

type Shot = { src: string; alt: string; caption: string };

export const SHOTS: Record<ShotKey, Shot> = {
  calendar: {
    src: "/images/landing_page/landing_page_calendar.png",
    alt: "The Circadium calendar: a generated week of goals, fixed plans, and travel blocks, with the engine console open beside it.",
    caption:
      "A generated week — deadlines, windows, the school run, and the travel between them, placed in one pass. The engine explains itself in the console on the right.",
  },
  mindmap: {
    src: "/images/landing_page/landing_page_mindmap.png",
    alt: "The Circadium mindmap: roles radiating from the center into categories, goals, and tasks.",
    caption:
      "Roles at the center; everything you're working on grows outward from them.",
  },
  graph: {
    src: "/images/landing_page/landing_page_graph.png",
    alt: "The Circadium graph view: queues and dependency connectors between goals laid out on a time axis.",
    caption:
      "Queues and dependencies across goals, resolved on a time axis. You never have to look at this — it just has to be true.",
  },
};

type Section = {
  heading: string;
  kicker: string;
  body: Line[];
  dark?: boolean;
  demo?: boolean;
  shot?: ShotKey;
};

type Feature = {
  kind: FeatureVignetteKind;
  name: string;
  body: string;
};

export const FEATURES: Feature[] = [
  {
    kind: "engine",
    name: "A scheduling engine",
    body: "Tell Circadium what matters — type it in, or talk it through with the built-in assistant. It returns a week that respects your goals, your deadlines, and the constraints around them, without you arranging a single block.",
  },
  {
    kind: "travel",
    name: "Locations & travel",
    body: "Every place you work from, every commute between them. The engine knows what's reachable and routes time across driving, transit, cycling, and walking.",
  },
  {
    kind: "windows",
    name: "Time-aware categories",
    body: "Define when each part of life is allowed to happen. Strict windows that block everything else, soft ones that only suggest. Deep work mornings, errands after five.",
  },
  {
    kind: "goals",
    name: "Goals with subtasks",
    body: "Break large goals into ordered steps — and let goals depend on each other. Buying a car waits on the license, the savings, the job that pays for it. The engine schedules the whole chain knowing it, woven around everything else in your week.",
  },
];

export const EXTRAS: { name: string; body: string }[] = [
  {
    name: "AI assistant",
    body: "Set up goals, weeks, and categories in conversation. Runs on your own key, stored only on your device.",
  },
  {
    name: "External calendars",
    body: "Google, Outlook, or any calendar feed — the engine schedules around what's already booked.",
  },
  {
    name: "Repeating items",
    body: "Flexible repeats that find their own spot each period. Twenty minutes of French, every day, wherever it fits.",
  },
  {
    name: "Habit tracking",
    body: "A month grid over your repeating items: streaks, rates, and the days that count.",
  },
  {
    name: "Capture inbox",
    body: "Jot things down the moment they surface, triage later. Nothing untriaged clutters the calendar.",
  },
  {
    name: "Split tasks",
    body: "Big tasks placed as chunks — set minimum and maximum sizes, daily caps, and breathing room between them.",
  },
  {
    name: "Queues",
    body: "Ordered streams of work: each item scheduled after the one before it finishes.",
  },
  {
    name: "Daily limits & allowed times",
    body: "Cap a goal's minutes per day, or confine an item to the hours you allow.",
  },
  {
    name: "Manual control",
    body: "Drag anything anywhere — the rest of the week recomputes around your call.",
  },
  {
    name: "Your data",
    body: "Export everything you own as a single file, any time. Import it right back.",
  },
];

export const SECTIONS: Section[] = [
  {
    kicker: "The problem",
    heading: "Planning is two jobs.",
    shot: "calendar",
    body: [
      {
        text: "Deciding what matters — and re-deciding when it all happens, every time something moves.",
        emphasis: true,
      },
      {
        text: "The first job is yours alone. It takes judgment: your goals, your values, your call.",
      },
      {
        text: "The second is logistics. Durations, deadlines, locations, travel, open slots — a constraint problem with a thousand moving pieces, and it reopens every time the day shifts.",
      },
      { text: "You were never meant to solve that one by hand." },
      {
        text: "Circadium takes the second job off your hands entirely. You set the direction, and it builds the week.",
        emphasis: true,
      },
    ],
  },
  {
    kicker: "The friction",
    dark: true,
    demo: true,
    heading: "When the plan breaks, the deciding begins.",
    body: [
      {
        text: "A meeting runs over. The gym is now impossible, and there are ninety orphaned minutes where the plan used to be.",
      },
      {
        text: "The language, the instrument, the training, the side project — any of them would count. But choosing between them costs more energy than doing them, so too often the gap goes to nothing.",
      },
      {
        text: "That deciding is the work Circadium takes over.",
        emphasis: true,
      },
      {
        text: "When something moves, the whole week is recomputed around what matters most right now. The gap arrives with its answer already in it.",
      },
      {
        text: "And it's yours to overrule — drop anything in by hand, and the week flows around it.",
      },
      {
        text: "No end-of-day re-planning session, no willpower spent on triage.",
      },
      { text: "You decide what matters." },
      { text: "The engine decides what's next.", emphasis: true },
    ],
  },
  {
    kicker: "The point",
    heading: "A productive day can still be a wasted day.",
    shot: "mindmap",
    body: [
      {
        text: "You can clear your inbox, finish a dozen tasks, sit through every meeting — and make no real progress on anything that matters.",
      },
      {
        text: "Doing more isn't the same as moving forward.",
        emphasis: true,
      },
      {
        text: "Productivity is a means. Its point is what it buys — the language learned, the strength kept, the people you show up for.",
      },
      {
        text: "That's why Circadium doesn't start with a task list. It starts with the roles you play in life — parent, friend, professional — and builds the week outward from them.",
      },
      {
        text: "A schedule is a claim about what your life is for. Circadium's job is to make your weeks match it.",
        emphasis: true,
      },
    ],
  },
  {
    kicker: "Under the hood",
    heading: "The part you never think about.",
    shot: "graph",
    body: [
      {
        text: "Your goals aren't independent. The campaign feeds the quarterly review; the training plan leads to the race. Order lives between them.",
      },
      {
        text: "Circadium holds that web — queues, dependencies, sequences across goals — and every placement, every re-sort, respects it.",
      },
      {
        text: "You see a calm week. This is what's holding it up.",
        emphasis: true,
      },
    ],
  },
];
