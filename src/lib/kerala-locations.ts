export const KERALA_DISTRICTS = [
  "Alappuzha",
  "Ernakulam",
  "Idukki",
  "Kannur",
  "Kasaragod",
  "Kollam",
  "Kottayam",
  "Kozhikode",
  "Malappuram",
  "Palakkad",
  "Pathanamthitta",
  "Thiruvananthapuram",
  "Thrissur",
  "Wayanad",
] as const;

export const VENUE_CATEGORIES = [
  { value: "turf", label: "Sports turfs" },
  { value: "game_zone", label: "Game Zones" },
  { value: "gym", label: "Gyms" },
] as const;

export type VenueCategory = (typeof VENUE_CATEGORIES)[number]["value"];

export const KERALA_MAP_CENTER: [number, number] = [10.85, 76.27];

// Approximate district centers for map framing only; venue pins always use saved coordinates.
export const DISTRICT_MAP_CENTERS: Record<string, [number, number]> = {
  Alappuzha: [9.5, 76.34],
  Ernakulam: [9.98, 76.28],
  Idukki: [9.85, 76.97],
  Kannur: [11.87, 75.37],
  Kasaragod: [12.5, 74.99],
  Kollam: [8.89, 76.61],
  Kottayam: [9.59, 76.52],
  Kozhikode: [11.25, 75.78],
  Malappuram: [11.05, 76.07],
  Palakkad: [10.77, 76.65],
  Pathanamthitta: [9.26, 76.79],
  Thiruvananthapuram: [8.52, 76.94],
  Thrissur: [10.52, 76.21],
  Wayanad: [11.69, 76.13],
};