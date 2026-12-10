/**
 * Ready-made club ideas for the Clubs page when there are no clubs to join.
 * Each one opens the new-club form filled in (/clubs/new?idea=<id>), so the
 * reader only has to press "Start the club", or change what they like first.
 */

export type ClubStarter = {
  id: string;
  /** What the card is called on the Clubs page. */
  label: string;
  /** One line on the Clubs page saying who it's for. */
  pitch: string;
  /** Filled into the form. */
  name: string;
  description: string;
  ink: string;
  isPrivate: boolean;
};

export const clubStarters: ClubStarter[] = [
  {
    id: "buddy-read",
    label: "A buddy read",
    pitch: "You and a friend, one book, side by side. Private, so it’s just the two of you.",
    name: "Our buddy read",
    description: "Two readers, one book, and a running commentary at our own pace.",
    ink: "#5B3A5E",
    isPrivate: true,
  },
  {
    id: "romantasy",
    label: "A monthly romantasy",
    pitch: "An open circle for dragons, fae courts and slow burns. One book a month.",
    name: "Monthly Romantasy Circle",
    description: "One romantasy a month: dragons, fae courts, enemies to lovers and plenty of yearning.",
    ink: "#8B3A2B",
    isPrivate: false,
  },
  {
    id: "cozy-mystery",
    label: "A cozy mystery night",
    pitch: "Small towns, warm kitchens and a body in the library. Anyone can join.",
    name: "The Cozy Mystery Club",
    description: "Small towns, warm kitchens and a body in the library. One cozy mystery a month.",
    ink: "#2D4A3E",
    isPrivate: false,
  },
];

export const clubStarter = (id: string | undefined) => clubStarters.find((s) => s.id === id);
