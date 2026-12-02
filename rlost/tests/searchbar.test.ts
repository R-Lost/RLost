import { describe, expect, it } from "vitest";
import { getSearchUrl } from "../src/utils/searchbar";

// Builds the form data the search bar submits, then returns the page it would go to.
function search(text: string) {
  const formData = new FormData();
  formData.set("q", text);
  return getSearchUrl(formData);
}

function searchQuery(url: string | undefined) {
  return new URL(url!, "http://test").searchParams.get("q");
}

describe("search bar", () => {
  it("goes to the AI loading page with the search", () => {
    const url = search("black backpack");

    expect(new URL(url!, "http://test").pathname).toBe("/loading");
    expect(searchQuery(url)).toBe("black backpack");
  });

  it("trims spaces around the search", () => {
    expect(searchQuery(search("   wallet  "))).toBe("wallet");
  });

  it("does nothing for an empty search", () => {
    expect(search("")).toBeUndefined();
  });

  it("does nothing for a search of only spaces", () => {
    expect(search("    ")).toBeUndefined();
  });

  it("does nothing when the form has no search field", () => {
    expect(getSearchUrl(new FormData())).toBeUndefined();
  });

  it("safely encodes special characters", () => {
    expect(searchQuery(search("AirPods & case? #2"))).toBe("AirPods & case? #2");
  });
});
