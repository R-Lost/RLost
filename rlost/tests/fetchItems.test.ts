// @vitest-environment jsdom
import { createElement } from "react";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { listFoundItems, listLostItems } from "@dataconnect/generated";
import { dataConnect } from "../src/firebase";
import FetchFoundItems from "../src/components/FetchItems";

vi.mock("../src/firebase", () => ({
  dataConnect: { name: "mock-data-connect" },
}));

vi.mock("@dataconnect/generated", () => ({
  listFoundItems: vi.fn(),
  listLostItems: vi.fn(),
}));

function makeDates() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  return {
    thisMonth: new Date(year, month, 15, 12, 0, 0).toISOString(),
    differentMonthSameYear: new Date(year, (month + 1) % 12, 15, 12, 0, 0).toISOString(),
    sameMonthLastYear: new Date(year - 1, month, 15, 12, 0, 0).toISOString(),
  };
}

function getStatValue(label: string): string | null {
  const dt = screen.getByText(label);
  const dd = dt.parentElement?.querySelector("dd");
  return dd?.textContent ?? null;
}

describe("FetchFoundItems", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows loading state and renders computed stats across date and frequency edge cases", async () => {
    const dates = makeDates();

    vi.mocked(listFoundItems).mockResolvedValueOnce({
      data: {
        items: [
          { timeFound: dates.thisMonth, category: "Keys", location: "HUB" },
          { timeFound: dates.thisMonth, category: "Electronics", location: "Library" },
          { timeFound: dates.differentMonthSameYear, category: "Electronics", location: "Library" },
          { timeFound: dates.sameMonthLastYear, category: "Keys", location: "SRC" },
          { timeFound: "not-a-valid-date", category: "Electronics", location: null },
          { timeFound: null, category: undefined, location: "Library" },
        ],
      },
    } as never);

    vi.mocked(listLostItems).mockResolvedValueOnce({
      data: {
        items: [
          { createdAt: dates.thisMonth, category: "Clothing", location: "Orbach" },
          { createdAt: dates.thisMonth, category: "Accessories", location: "Rivera" },
          { createdAt: dates.differentMonthSameYear, category: "Accessories", location: "Rivera" },
          { createdAt: dates.sameMonthLastYear, category: null, location: undefined },
          { createdAt: null, category: "Clothing", location: "Rivera" },
        ],
      },
    } as never);

    render(createElement(FetchFoundItems));

    // Initial loading state
    expect(screen.getByRole("status").textContent).toContain("Loading community stats");

    await waitFor(() => {
      expect(screen.queryByRole("status")).toBeNull();
    });

    expect(listFoundItems).toHaveBeenCalledWith(dataConnect);
    expect(listLostItems).toHaveBeenCalledWith(dataConnect);

    // 6 found + 5 lost = 11 total
    expect(getStatValue("Total reports")).toBe("11");
    expect(getStatValue("Lost this month")).toBe("2");
    expect(getStatValue("Found this month")).toBe("2");

    // Lost trends vs Found trends
    const commonCategories = screen.getAllByText("Common category");
    const commonLocations = screen.getAllByText("Common location");

    expect(commonCategories[0].parentElement?.querySelector("dd")?.textContent).toBe("Clothing (2)");
    expect(commonLocations[0].parentElement?.querySelector("dd")?.textContent).toBe("Rivera (3)");

    expect(commonCategories[1].parentElement?.querySelector("dd")?.textContent).toBe("Electronics (3)");
    expect(commonLocations[1].parentElement?.querySelector("dd")?.textContent).toBe("Library (3)");
  });

  it("renders 'Not enough data yet' when lists are empty or fields are null", async () => {
    vi.mocked(listFoundItems).mockResolvedValueOnce({
      data: { items: [] },
    } as never);
    vi.mocked(listLostItems).mockResolvedValueOnce({
      data: { items: [{ createdAt: null, category: null, location: null }] },
    } as never);

    render(createElement(FetchFoundItems));

    await waitFor(() => {
      expect(screen.queryByRole("status")).toBeNull();
    });

    expect(getStatValue("Total reports")).toBe("1");
    expect(getStatValue("Lost this month")).toBe("0");
    expect(getStatValue("Found this month")).toBe("0");

    const emptyLabels = screen.getAllByText("Not enough data yet");
    expect(emptyLabels).toHaveLength(4);
  });

  it("displays an error alert and logs when fetching fails", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchError = new Error("Network failure");

    vi.mocked(listFoundItems).mockRejectedValueOnce(fetchError);
    vi.mocked(listLostItems).mockResolvedValueOnce({ data: { items: [] } } as never);

    render(createElement(FetchFoundItems));

    await waitFor(() => {
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toBe("Community stats are temporarily unavailable.");
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith("Community stats failed to load:", fetchError);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("ignores resolved responses if the component unmounts early", async () => {
    let resolveFound!: (value: unknown) => void;
    vi.mocked(listFoundItems).mockImplementationOnce(
      () => new Promise((resolve) => { resolveFound = resolve; }) as never
    );
    vi.mocked(listLostItems).mockResolvedValueOnce({ data: { items: [] } } as never);

    const { unmount, container } = render(createElement(FetchFoundItems));
    unmount();

    resolveFound({ data: { items: [] } });
    await Promise.resolve();
    await Promise.resolve();

    expect(container.innerHTML).toBe("");
  });

  it("ignores rejected responses if the component unmounts early", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let rejectFound!: (reason?: unknown) => void;
    vi.mocked(listFoundItems).mockImplementationOnce(
      () => new Promise((_resolve, reject) => { rejectFound = reject; }) as never
    );
    vi.mocked(listLostItems).mockResolvedValueOnce({ data: { items: [] } } as never);

    const { unmount } = render(createElement(FetchFoundItems));
    unmount();

    const err = new Error("Late failure");
    rejectFound(err);

    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith("Community stats failed to load:", err);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});