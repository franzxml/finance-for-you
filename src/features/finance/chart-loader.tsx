"use client";
import dynamic from "next/dynamic";
import { ChartLoading } from "./loading";
export const FlowChart = dynamic(
  () => import("./charts").then((m) => m.FlowChart),
  {
    ssr: false,
    loading: () => <ChartLoading kind="flow" />,
  },
);
export const DistributionChart = dynamic(
  () => import("./charts").then((m) => m.DistributionChart),
  {
    ssr: false,
    loading: () => <ChartLoading kind="distribution" />,
  },
);
