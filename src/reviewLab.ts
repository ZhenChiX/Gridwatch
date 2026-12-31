export type Evidence = "F01" | "D02";
export type Decision = "hold" | "accept" | "rollback";
export type Entry = {
  decision: Decision;
  evidence: Evidence;
  at: string;
  oldHeight: number | null;
  newHeight: number | null;
};
export function revise(
  log: Entry[],
  evidence: Evidence,
  decision: Decision,
  at: string,
): Entry[] {
  const oldHeight = log.at(-1)?.newHeight ?? null;
  if (decision === "rollback" ? oldHeight === null : oldHeight !== null)
    throw Error("Invalid revision state");
  if (decision === "accept" && evidence !== "D02")
    throw Error("Missing approved reference");
  return [
    ...log,
    {
      at,
      decision,
      evidence: decision === "rollback" ? "D02" : evidence,
      oldHeight,
      newHeight: decision === "accept" ? 40 : null,
    },
  ];
}
export function labExport(log: Entry[]) {
  return {
    project: "Gridwatch synthetic training only",
    asset: "PracticePoles / P3",
    sheet: "B",
    units: "ft",
    baseline: "R01",
    height: log.at(-1)?.newHeight ?? null,
    geometryChanged: false,
    history: log,
  };
}
