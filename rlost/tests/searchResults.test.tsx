// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router";
import SearchResults from "../src/pages/SearchResults";
import * as generated from "@dataconnect/generated";

const { mockOnAuthStateChanged } = vi.hoisted(() => ({
    mockOnAuthStateChanged: vi.fn(),
}));

vi.mock("firebase/auth", () => ({
    onAuthStateChanged: mockOnAuthStateChanged,
}));

vi.mock("../src/firebase", () => ({
    dataConnect: {},
    auth: {},
}));

vi.mock("@dataconnect/generated", () => ({
    searchFoundItems: vi.fn(),
}));

// A found item with every field filled in; tests override what they need.
function item(overrides: Record<string, unknown>) {
    return {
        id: "id",
        itemName: "Item",
        description: null,
        location: null,
        category: null,
        imageLink: null,
        locationTurnedIn: null,
        ...overrides,
    };
}

// Makes the database search return these items.
function databaseReturns(items: ReturnType<typeof item>[]) {
    vi.mocked(generated.searchFoundItems).mockResolvedValue({ data: { items } } as never);
}

// Pretends the user is signed in with this email (or signed out with null).
function signedInAs(email: string | null) {
    mockOnAuthStateChanged.mockImplementation((_auth, callback) => {
        callback(email ? { email } : null);
        return vi.fn();
    });
}

// Stand-in for the lost report page so we can see where the user was sent.
function LostReportPage() {
    return <p>Lost report page: {useLocation().search}</p>;
}

// Opens the results page the same way WaitingAI does: keywords in q, the user's search in original.
function openResults(keywords?: string, original?: string) {
    const params = new URLSearchParams();
    if (keywords !== undefined) params.set("q", keywords);
    if (original !== undefined) params.set("original", original);

    render(
        <MemoryRouter initialEntries={["/search/results?" + params.toString()]}>
            <Routes>
                <Route path="/search/results" element={<SearchResults />} />
                <Route path="/lost/report" element={<LostReportPage />} />
            </Routes>
        </MemoryRouter>,
    );
}

// The names of the result cards, top to bottom.
async function shownItemNames() {
    const cards = await screen.findAllByRole("article");
    return cards.map((card) => within(card).getByRole("heading").textContent);
}

describe("SearchResults page", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        signedInAs(null);
        databaseReturns([]);
    });

    afterEach(() => {
        cleanup();
    });

    describe("ranking results", () => {
        it("shows the item that matches the most keywords first", async () => {
            databaseReturns([
                item({ id: "1", itemName: "Blue Wallet" }),
                item({ id: "2", itemName: "SD Card", description: "Blue memory card" }),
                item({ id: "3", itemName: "Blue SD Card" }),
            ]);

            openResults("sd card,memory,blue", "sd card");

            expect(await shownItemNames()).toEqual(["SD Card", "Blue SD Card", "Blue Wallet"]);
        });

        it("hides items that match none of the keywords", async () => {
            databaseReturns([
                item({ id: "1", itemName: "SD Card" }),
                item({ id: "2", itemName: "Umbrella" }),
            ]);

            openResults("sd card", "sd card");

            expect(await shownItemNames()).toEqual(["SD Card"]);
        });

        it("matches keywords in the description, location, and category too", async () => {
            databaseReturns([
                item({ id: "1", itemName: "A", description: "black leather" }),
                item({ id: "2", itemName: "B", location: "Rivera Library" }),
                item({ id: "3", itemName: "C", category: "Electronics" }),
            ]);

            openResults("leather", "x");
            expect(await shownItemNames()).toEqual(["A"]);
            cleanup();

            openResults("library", "x");
            expect(await shownItemNames()).toEqual(["B"]);
            cleanup();

            openResults("electronics", "x");
            expect(await shownItemNames()).toEqual(["C"]);
        });

        it("ignores upper/lower case and extra spaces in keywords", async () => {
            databaseReturns([item({ id: "1", itemName: "airpods case" })]);

            openResults("  AirPods  ,  CASE ", "airpods");

            expect(await shownItemNames()).toEqual(["airpods case"]);
        });

        it("matches part of a name (\"card\" finds \"SD Card\")", async () => {
            databaseReturns([item({ id: "1", itemName: "SD Card" })]);

            openResults("card", "card");

            expect(await shownItemNames()).toEqual(["SD Card"]);
        });
    });

    describe("page states", () => {
        it("asks the user to search when there is no search", () => {
            openResults();

            expect(screen.getByText("Use the search bar above to find items reported on campus.")).toBeTruthy();
            expect(generated.searchFoundItems).not.toHaveBeenCalled();
        });

        it("shows what the user originally searched for", async () => {
            openResults("sd card,memory", "micro sd card");

            expect(await screen.findByText("micro sd card", { exact: false })).toBeTruthy();
        });

        it("shows a loading message while searching", () => {
            vi.mocked(generated.searchFoundItems).mockReturnValue(new Promise(() => {}) as never);

            openResults("wallet", "wallet");

            expect(screen.getByRole("status").textContent).toContain("Searching found items");
        });

        it("shows an empty message when nothing matches", async () => {
            databaseReturns([item({ id: "1", itemName: "Umbrella" })]);

            openResults("wallet", "wallet");

            expect(await screen.findByText("No matches just yet")).toBeTruthy();
            expect(screen.getByText("Still looking for your item?")).toBeTruthy();
        });

        it("shows an error message when the search fails", async () => {
            const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
            vi.mocked(generated.searchFoundItems).mockRejectedValue(new Error("database down"));

            openResults("wallet", "wallet");

            expect((await screen.findByRole("alert")).textContent).toBe("Unable to search for found items.");
            expect(consoleError).toHaveBeenCalled();
            consoleError.mockRestore();
        });
    });

    describe("filters", () => {
        it("searches with no filters at first", async () => {
            openResults("wallet", "wallet");

            await waitFor(() => expect(generated.searchFoundItems).toHaveBeenCalledWith({}, {}));
        });

        it("searches again with the chosen location and category", async () => {
            openResults("wallet", "wallet");

            fireEvent.change(screen.getByLabelText("Location"), { target: { value: "Academic Resource Center (ARC)" } });
            fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Electronics" } });

            await waitFor(() =>
                expect(generated.searchFoundItems).toHaveBeenLastCalledWith({}, {
                    location: "Academic Resource Center (ARC)",
                    category: "Electronics",
                }),
            );
        });
    });

    describe("sign-in protection", () => {
        beforeEach(() => {
            databaseReturns([item({ id: "1", itemName: "Wallet", locationTurnedIn: "HUB Info Desk" })]);
        });

        it("hides where the item was turned in when signed out", async () => {
            openResults("wallet", "wallet");
            await shownItemNames();

            expect(screen.queryByText("HUB Info Desk", { exact: false })).toBeNull();
            expect(screen.getByText("Please sign in with an @ucr.edu email to see turn in location.")).toBeTruthy();
        });

        it("hides it from non-UCR emails too", async () => {
            signedInAs("someone@gmail.com");

            openResults("wallet", "wallet");
            await shownItemNames();

            expect(screen.queryByText("HUB Info Desk", { exact: false })).toBeNull();
        });

        it("shows where the item was turned in to UCR users", async () => {
            signedInAs("student@ucr.edu");

            openResults("wallet", "wallet");

            expect(await screen.findByText("HUB Info Desk")).toBeTruthy();
        });
    });

    describe("buttons", () => {
        it("opens and closes the claim instructions", async () => {
            signedInAs("student@ucr.edu");
            databaseReturns([item({ id: "1", itemName: "Wallet", locationTurnedIn: "HUB Info Desk" })]);

            openResults("wallet", "wallet");
            const button = await screen.findByRole("button", { name: "How to claim" });
            const instructions = document.getElementById("claim-1")!;
            expect(instructions.hidden).toBe(true);

            fireEvent.click(button);
            expect(instructions.hidden).toBe(false);
            expect(instructions.textContent).toContain("Contact or visit HUB Info Desk");
            expect(button.textContent).toBe("Hide claim instructions");

            fireEvent.click(button);
            expect(instructions.hidden).toBe(true);
        });

        it("tells signed-out users to sign in to see claim instructions", async () => {
            databaseReturns([item({ id: "1", itemName: "Wallet" })]);

            openResults("wallet", "wallet");
            fireEvent.click(await screen.findByRole("button", { name: "How to claim" }));

            expect(document.getElementById("claim-1")!.textContent).toContain("Please sign in with an @ucr.edu email");
        });

        it("sends the user to the lost report page with their original search", async () => {
            openResults("sd card,memory", "micro sd card");

            fireEvent.click(await screen.findByRole("button", { name: "Report my lost item" }));

            expect(screen.getByText("Lost report page: ?itemName=micro+sd+card")).toBeTruthy();
        });
    });
});
