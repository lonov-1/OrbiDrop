// Planet order is always the same: smallest first, Moon to Sun,
// with real diameters for the learning effect. Colors match the demo.
// Radii of the big planets are larger than the first demo so the Sun is
// a rare goal: two Jupiters (2 x 188) no longer fit the 360-wide
// container flat side by side and must meet stacked or diagonal, and
// the Sun (220) fills 61% of its width.
export const PLANETS = [
  { name: "Moon", diameterKm: 3475, r: 15, c1: "#f4f6fb", base: "#c9cedd", c2: "#8b92a8", accent: "#6f6f7a" },
  { name: "Mercury", diameterKm: 4879, r: 19, c1: "#d8c6b2", base: "#b09a82", c2: "#77634f", accent: "#5f4c3c" },
  { name: "Mars", diameterKm: 6779, r: 25, c1: "#ffb08a", base: "#e86a3d", c2: "#a63a20", accent: "#7c2d12" },
  { name: "Venus", diameterKm: 12104, r: 33, c1: "#ffe3b3", base: "#f2b25c", c2: "#c47a2e", accent: "#a86f14" },
  { name: "Earth", diameterKm: 12742, r: 44, c1: "#8fe0ff", base: "#2f9be8", c2: "#175a9e", accent: "#22c55e" },
  { name: "Neptune", diameterKm: 49244, r: 56, c1: "#7d9bff", base: "#3b5bdb", c2: "#1e2f7d", accent: "#dbeafe" },
  { name: "Uranus", diameterKm: 50724, r: 68, c1: "#c8f6f8", base: "#6fd3dd", c2: "#3593a8", accent: "#ecfeff" },
  { name: "Saturn", diameterKm: 116460, r: 80, c1: "#fbe7b8", base: "#e8c476", c2: "#b3873d", accent: "#fef3c7" },
  { name: "Jupiter", diameterKm: 139820, r: 94, c1: "#f7ddba", base: "#dfa96e", c2: "#a56a38", accent: "#dc2626" },
  { name: "Sun", diameterKm: 1392700, r: 110, c1: "#fff3a6", base: "#ffc93d", c2: "#f07d16", accent: "#fff7ed" },
] as const
