import {
  CalendarDays,
  ClipboardCheck,
  Handshake,
  Radio,
  ScanSearch,
  type LucideIcon,
} from "lucide-react";

export type BuildStage = {
  number: string;
  title: string;
  description: string;
  icon: LucideIcon;
  status: "Available" | "Up next" | "Planned";
};

export const buildStages: BuildStage[] = [
  {
    number: "01",
    title: "Tournament management",
    description:
      "Manage events, divisions, teams and qualification match schedules for the tournament day.",
    icon: CalendarDays,
    status: "Available",
  },
  {
    number: "02",
    title: "Match scouting",
    description: "Capture consistent observations quickly with controls designed for the stands.",
    icon: ClipboardCheck,
    status: "Available",
  },
  {
    number: "03",
    title: "Team intelligence",
    description: "Turn scouting entries into a clear, useful picture of every team at the event.",
    icon: ScanSearch,
    status: "Available",
  },
  {
    number: "04",
    title: "Alliance strategy",
    description: "Compare complementary strengths and prepare a thoughtful selection strategy.",
    icon: Handshake,
    status: "Up next",
  },
  {
    number: "05",
    title: "Live alliance selection",
    description: "Keep the selection process organized and visible when the pressure is highest.",
    icon: Radio,
    status: "Planned",
  },
];
