import { Suspense } from "react";
import { TeachGate } from "@/components/TeachGate";

// The lesson code comes from the URL, which is known only at request time.
export default function TeachPage() {
  return (
    <Suspense fallback={<p className="cv-loading">…</p>}>
      <TeachGate />
    </Suspense>
  );
}
