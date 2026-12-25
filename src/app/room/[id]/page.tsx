import { Suspense } from "react";
import { RoomGate } from "@/components/RoomScreen";

// The lesson code, the teacher's key and the trial id come from the URL, which
// is known only at request time.
export default function RoomPage() {
  return (
    <Suspense fallback={<p className="cv-loading">…</p>}>
      <RoomGate />
    </Suspense>
  );
}
