import { Suspense } from "react";
import { BoardScreen } from "@/components/BoardScreen";

// The lesson code and the teacher key come from the URL, known only at request time.
export default function BoardPage() {
  return (
    <Suspense fallback={<p className="cv-loading">…</p>}>
      <BoardScreen />
    </Suspense>
  );
}
