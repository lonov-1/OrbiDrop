// Planet order is always the same: smallest first, Moon to Sun,
// with real diameters for the learning effect. Colors match the demo.
// Radii are the demo radii scaled by 1.10, then +5% on 2026-12-29
// for challenge balancing without moving the danger line or giving
// up play area (18/22/28/37/46/58/69/81/97/113), so the Sun (226)
// fills 65% of the 348-wide container (walls 26/374; see the
// PlanetGame physics comment for the simulation screening).
export const PLANETS = [
  { name: "Moon", diameterKm: 3475, r: 18, c1: "#ffffff", base: "#dde4f2", c2: "#9aa7c2", accent: "#5b6b8c" },
  { name: "Mercury", diameterKm: 4879, r: 22, c1: "#c9a37e", base: "#8a6a4f", c2: "#5d4630", accent: "#3f2d1e" },
  { name: "Mars", diameterKm: 6779, r: 28, c1: "#ffb08a", base: "#e86a3d", c2: "#a63a20", accent: "#7c2d12" },
  { name: "Venus", diameterKm: 12104, r: 37, c1: "#ffe3b3", base: "#f2b25c", c2: "#c47a2e", accent: "#a86f14" },
  { name: "Earth", diameterKm: 12742, r: 46, c1: "#8fe0ff", base: "#2f9be8", c2: "#175a9e", accent: "#22c55e" },
  { name: "Neptune", diameterKm: 49244, r: 58, c1: "#5b7fff", base: "#2743c7", c2: "#16256e", accent: "#dbeafe" },
  { name: "Uranus", diameterKm: 50724, r: 69, c1: "#e0fbff", base: "#8fe3ea", c2: "#4fb3c4", accent: "#ecfeff" },
  { name: "Saturn", diameterKm: 116460, r: 81, c1: "#fbe7b8", base: "#e8c476", c2: "#b3873d", accent: "#fef3c7" },
  { name: "Jupiter", diameterKm: 139820, r: 97, c1: "#f7ddba", base: "#dfa96e", c2: "#a56a38", accent: "#dc2626" },
  { name: "Sun", diameterKm: 1392700, r: 113, c1: "#fff3a6", base: "#ffc93d", c2: "#f07d16", accent: "#fff7ed" },
] as const
