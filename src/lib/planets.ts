// Planet order is always the same: smallest first, Moon to Sun,
// with real diameters for the learning effect.
export const PLANETS = [
  { name: "Moon", diameterKm: 3475, r: 17, c1: "#e8e8ec", c2: "#9a9aa5", accent: "#6f6f7a" },
  { name: "Mercury", diameterKm: 4879, r: 22, c1: "#cbb9a6", c2: "#8a7460", accent: "#5f4c3c" },
  { name: "Mars", diameterKm: 6779, r: 28, c1: "#ff9a66", c2: "#c1440e", accent: "#7c2d12" },
  { name: "Venus", diameterKm: 12104, r: 35, c1: "#ffe3a3", c2: "#d9a441", accent: "#a86f14" },
  { name: "Earth", diameterKm: 12742, r: 43, c1: "#7dd3fc", c2: "#1d6fb8", accent: "#22c55e" },
  { name: "Neptune", diameterKm: 49244, r: 52, c1: "#93c5fd", c2: "#1e40af", accent: "#dbeafe" },
  { name: "Uranus", diameterKm: 50724, r: 62, c1: "#a5f3fc", c2: "#0e7490", accent: "#ecfeff" },
  { name: "Saturn", diameterKm: 116460, r: 73, c1: "#fde68a", c2: "#b45309", accent: "#fef3c7" },
  { name: "Jupiter", diameterKm: 139820, r: 86, c1: "#f5d0a9", c2: "#b45309", accent: "#dc2626" },
  { name: "Sun", diameterKm: 1392700, r: 100, c1: "#fef08a", c2: "#f97316", accent: "#fff7ed" },
] as const
