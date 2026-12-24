import type { Metadata } from "next";
import Printout from "./printout.tsx";
import "./print.css";

export const metadata: Metadata = {
  title: "Print the table sheet and shelf sign | Sort Table",
  description: "Two pages for a food pantry: the oldest best by dates to keep this week, and a shelf sign in English and Spanish.",
};

export default function Page() {
  return <Printout />;
}
