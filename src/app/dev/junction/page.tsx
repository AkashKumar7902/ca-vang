import { notFound } from "next/navigation";
import { JunctionBench } from "@/components/drive/JunctionBench";

// Development sheet, "not found" in a production build: every ending, with play, pause and a time slider.
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <JunctionBench />;
}
