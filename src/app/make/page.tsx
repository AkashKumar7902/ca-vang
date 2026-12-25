import { Suspense } from "react";
import { MakeScreen } from "@/components/MakeScreen";

export default function MakePage() {
  return (
    <Suspense fallback={<p className="cv-loading">…</p>}>
      <MakeScreen />
    </Suspense>
  );
}
