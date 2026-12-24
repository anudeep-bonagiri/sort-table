// Shelf-life charts are data files in charts/. Each one is copied from a published food bank document.
// To add a chart: add its JSON file to charts/ and list it here. Nothing else changes.
import arkansas from "../charts/arkansas-foodbank.json" with { type: "json" };
import type { Chart } from "./verdict.ts";

export const CHARTS: Chart[] = [arkansas as Chart];
