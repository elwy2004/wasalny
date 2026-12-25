"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { RouteDetail } from "@/components/explore/RouteDetail";

function FromQuery() {
  return <RouteDetail id={useSearchParams().get("id") ?? ""} />;
}

export default function RouteDetailPage() {
  return (
    <Suspense>
      <FromQuery />
    </Suspense>
  );
}
