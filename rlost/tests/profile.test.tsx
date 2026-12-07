// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import type { User } from "firebase/auth";
import Profile from "../src/pages/Profile";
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
    listUserFoundItems: vi.fn(),
    getUserSettings: vi.fn(),
    updateEmailNotification: vi.fn(),
}));

describe("Profile page", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(generated.listUserFoundItems).mockResolvedValue({ data: { items: [] } } as never);
        vi.mocked(generated.getUserSettings).mockResolvedValue({
            data: { user: { emailNotification: true } },
        } as never);
        vi.mocked(generated.updateEmailNotification).mockResolvedValue({
            data: { user_update: { emailNotification: false } },
        } as never);
    });

    afterEach(() => {
        cleanup();
    });

    it("shows loading state initially and signed-out message when user is null", async () => {
        let authCallback: ((user: User | null) => void) | undefined;
        mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
            authCallback = cb;
            return vi.fn();
        });

        render(<Profile />);
        expect(screen.getByRole("status").textContent).toContain("Loading your profile");

        authCallback!(null);

        await waitFor(() => {
            expect(screen.getByText("Please sign in to view your profile.")).toBeTruthy();
        });
    });

    it("renders signed-in user info, fallback avatar, and empty items state", async () => {
        mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
            cb({
                uid: "user-1",
                displayName: "Max Student",
                email: "max@ucr.edu",
                photoURL: null,
            });
            return vi.fn();
        });

        render(<Profile />);

        await waitFor(() => {
            expect(screen.getByText("My Profile")).toBeTruthy();
            expect(screen.getByText("Max Student")).toBeTruthy();
            expect(screen.getByText("M")).toBeTruthy();
            expect(screen.getByText("You haven’t reported any items yet.")).toBeTruthy();
        });
    });

    it("renders user avatar image and email fallback when displayName is missing", async () => {
        mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
            cb({
                uid: "user-2",
                displayName: null,
                email: "student@ucr.edu",
                photoURL: "https://example.com/avatar.png",
            });
            return vi.fn();
        });

        render(<Profile />);

        await waitFor(() => {
            expect(screen.getByText("student@ucr.edu")).toBeTruthy();
            const img = document.querySelector("img")!;
            expect(img.getAttribute("src")).toBe("https://example.com/avatar.png");
        });
    });

    it("toggles email notifications off and reverts on API error", async () => {
        mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
            cb({ uid: "user-1", displayName: "Max", email: "max@ucr.edu", photoURL: null });
            return vi.fn();
        });
        vi.mocked(generated.getUserSettings).mockResolvedValue({
            data: { user: { emailNotification: true } },
        } as never);

        render(<Profile />);

        const checkbox = (await screen.findByLabelText(/Enable email notifications/i)) as HTMLInputElement;
        expect(checkbox.checked).toBe(true);

        // 1. Successful toggle OFF
        fireEvent.click(checkbox);
        await waitFor(() => {
            expect(checkbox.checked).toBe(false);
            expect(generated.updateEmailNotification).toHaveBeenCalledWith(expect.anything(), {
                enabled: false,
            });
        });

        // 2. Failed toggle ON -> should revert back to false
        vi.mocked(generated.updateEmailNotification).mockRejectedValueOnce(new Error("Network error"));
        fireEvent.click(checkbox);
        await waitFor(() => {
            expect(checkbox.checked).toBe(false);
        });
    });

    it("renders found and lost item cards with details, images, and formatted dates", async () => {
        mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
            cb({ uid: "user-1", displayName: "Max", email: "max@ucr.edu", photoURL: null });
            return vi.fn();
        });

        vi.mocked(generated.listUserFoundItems).mockResolvedValue({
            data: {
                items: [
                    {
                        id: "item-1",
                        itemName: "AirPods Pro",
                        description: "White case with sticker",
                        location: "Rivera Library",
                        locationTurnedIn: "The HUB",
                        category: "Electronics",
                        timeFound: "2026-12-06T14:30",
                        lostStatus: false,
                        imageLink: "data:image/png;base64,abc",
                    },
                    {
                        id: "item-2",
                        itemName: "Hydro Flask",
                        description: null,
                        location: null,
                        locationTurnedIn: null,
                        category: null,
                        timeFound: "not-a-valid-date",
                        lostStatus: true,
                        imageLink: null,
                    },
                ],
            },
        } as never);

        render(<Profile />);

        await waitFor(() => {
            expect(screen.getByText("AirPods Pro")).toBeTruthy();
            expect(screen.getByText("Found item")).toBeTruthy();
            expect(screen.getByText("White case with sticker")).toBeTruthy();
            expect(screen.getByText("Rivera Library")).toBeTruthy();
            expect(screen.getByText("The HUB")).toBeTruthy();
            expect(screen.getByText("Electronics")).toBeTruthy();
            expect(screen.getByAltText("AirPods Pro").getAttribute("src")).toBe(
                "data:image/png;base64,abc"
            );

            expect(screen.getByText("Hydro Flask")).toBeTruthy();
            expect(screen.getByText("Lost item")).toBeTruthy();
            expect(screen.getByText("No photo available")).toBeTruthy();
            expect(screen.getByText("not-a-valid-date")).toBeTruthy();
        });
    });

    it("handles fetch errors gracefully without crashing", async () => {
        mockOnAuthStateChanged.mockImplementation((_auth, cb) => {
            cb({ uid: "user-1", displayName: "Max", email: "max@ucr.edu", photoURL: null });
            return vi.fn();
        });
        vi.mocked(generated.listUserFoundItems).mockRejectedValueOnce(new Error("DB error"));

        render(<Profile />);

        await waitFor(() => {
            expect(screen.getByText("My Profile")).toBeTruthy();
            expect(screen.getByText("You haven’t reported any items yet.")).toBeTruthy();
        });
    });
});