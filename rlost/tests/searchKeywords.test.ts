import { describe, expect, it } from "vitest";
import { buildResultsUrl, buildSearchPrompt, parseKeywords } from "../src/utils/searchKeywords";

describe("buildSearchPrompt", () => {
  it("includes the user's search", () => {
    expect(buildSearchPrompt("blue water bottle")).toContain("The item is a blue water bottle.");
  });

  it("asks Gemini for comma-separated keywords only", () => {
    expect(buildSearchPrompt("wallet")).toContain(
      "Reply with only the keywords, separated by commas.",
    );
  });
});

describe("parseKeywords (Gemini's reply -> keyword list)", () => {
  it("splits on commas and trims spaces", () => {
    expect(parseKeywords("wallet, leather ,  brown")).toEqual(["wallet", "leather", "brown"]);
  });

  it("keeps multi-word keywords together", () => {
    expect(parseKeywords("sd card, memory card")).toEqual(["sd card", "memory card"]);
  }); 

  it("drops empty entries and a trailing newline", () => {
    expect(parseKeywords("wallet,, ,leather,\n")).toEqual(["wallet", "leather"]);
  });

  it("returns an empty list when the reply has no keywords", () => {
    expect(parseKeywords("")).toEqual([]);
    expect(parseKeywords("  ,  ")).toEqual([]);
  });

  it("keeps duplicate keywords (current behavior)", () => {
    expect(parseKeywords("wallet, wallet")).toEqual(["wallet", "wallet"]);
  });
});

describe("buildResultsUrl", () => {
  it("goes to the results page with the keywords and the original search", () => {
    const url = new URL(buildResultsUrl(["wallet", "leather"], "brown wallet"), "http://test");

    expect(url.pathname).toBe("/search/results");
    expect(url.searchParams.get("q")).toBe("wallet,leather");
    expect(url.searchParams.get("original")).toBe("brown wallet");
  });

  it("safely encodes special characters", () => {
    const url = new URL(buildResultsUrl(["airpods & case"], "AirPods? #2"), "http://test");

    expect(url.searchParams.get("q")).toBe("airpods & case");
    expect(url.searchParams.get("original")).toBe("AirPods? #2");
  });

  it("uses an empty original search when there is none", () => {
    const url = new URL(buildResultsUrl(["wallet"], null), "http://test");

    expect(url.searchParams.get("original")).toBe("");
  });
});
