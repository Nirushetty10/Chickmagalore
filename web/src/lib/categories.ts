/** Interest tags shared with the trip planner, with the labels shown in the UI. */
export const TAG_LABEL: Record<string, string> = {
  nature: "Nature & Hills",
  coffee: "Coffee Experiences",
  trekking: "Trekking",
  waterfalls: "Waterfalls",
  temples: "Temples",
  viewpoints: "Scenic Views",
  relaxation: "Relaxation",
  photography: "Photography",
  family: "Family",
  adventure: "Adventure",
};
export const tagLabel = (t: string) => TAG_LABEL[t] ?? t;

/** The category circles on the home page. */
export const HOME_CATEGORIES = ["nature", "coffee", "trekking", "waterfalls", "temples", "viewpoints"] as const;
