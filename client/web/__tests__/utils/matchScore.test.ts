import { matchScore, rankByMatch } from "@/utils/matchScore";

describe("matchScore", () => {
  it("ranks exact over prefix over substring and ignores case", () => {
    expect(matchScore("Report", "report")).toBe(100);
    expect(matchScore("Report draft", "report")).toBe(80);
    expect(matchScore("Annual report", "report")).toBe(60 - 7);
    expect(matchScore("Annual", "report")).toBe(0);
  });

  it("scores nothing for an empty needle", () => {
    expect(matchScore("anything", "")).toBe(0);
  });
});

describe("rankByMatch", () => {
  const titleScore = (row: { title: string }, q: string) =>
    matchScore(row.title, q);

  it("orders by score, drops non-matches and keeps ties in input order", () => {
    const rows = [
      { id: "sub", title: "My plan" },
      { id: "none", title: "Unrelated" },
      { id: "prefix-1", title: "Plan A" },
      { id: "exact", title: "plan" },
      { id: "prefix-2", title: "Plan B" },
    ];
    expect(rankByMatch(rows, "plan", titleScore, 10).map((r) => r.id)).toEqual([
      "exact",
      "prefix-1",
      "prefix-2",
      "sub",
    ]);
  });

  it("caps the result at the limit after ranking", () => {
    const rows = [
      { title: "x plan" },
      { title: "plan" },
      { title: "plan b" },
    ];
    expect(rankByMatch(rows, "plan", titleScore, 2)).toEqual([
      { title: "plan" },
      { title: "plan b" },
    ]);
  });

  it("uses the best of several scorers when the caller combines them", () => {
    const rows = [
      { title: "zzz", crumbs: "Goal > plan" },
      { title: "other", crumbs: "" },
    ];
    const ranked = rankByMatch(
      rows,
      "plan",
      (r, q) => Math.max(matchScore(r.title, q), matchScore(r.crumbs, q) - 10),
      5,
    );
    expect(ranked).toEqual([rows[0]]);
  });
});
