// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { FoundItemForm } from "../src/components/FoundForm";
import * as generated from "@dataconnect/generated";
import emailjs from "@emailjs/browser";

const { mockGenerateContent } = vi.hoisted(() => ({
    mockGenerateContent: vi.fn(),
}));

vi.mock("firebase/ai", () => ({
    getGenerativeModel: () => ({
        generateContent: mockGenerateContent,
    }),
}));

vi.mock("../src/firebase", () => ({
    dataConnect: {},
    ai: {},
    auth: { currentUser: { uid: "current-user-123" } },
}));

vi.mock("@dataconnect/generated", () => ({
    createItem: vi.fn(),
    listFoundItems: vi.fn(),
    listOptInLostItems: vi.fn(),
}));

vi.mock("@emailjs/browser", () => ({
    default: {
        send: vi.fn(),
    },
}));

describe("FoundItemForm & notifyMatch", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(window, "alert").mockImplementation(() => {});
        vi.mocked(generated.listFoundItems).mockResolvedValue({ data: { items: [] } } as never);
        vi.mocked(generated.createItem).mockResolvedValue({} as never);
        vi.mocked(emailjs.send).mockResolvedValue({ status: 200, text: "OK" });
    });

    afterEach(() => {
        cleanup();
    });

    it("creates a found item with an uploaded image, lostStatus: false, and resets the form", async () => {
        mockGenerateContent.mockResolvedValue({
            response: { text: () => "backpack, bag" },
        });
        vi.mocked(generated.listOptInLostItems).mockResolvedValue({ data: { items: [] } } as never);

        render(<FoundItemForm />);

        fireEvent.change(screen.getByLabelText(/Item name/i), {
            target: { value: "Black Nike Backpack" },
        });
        fireEvent.change(screen.getByLabelText(/Description/i), {
            target: { value: "Found near Rivera Library" },
        });

        const selects = screen.getAllByRole("combobox");
        fireEvent.change(selects[0], {
            target: { value: "Aberdeen-Inverness Residence Hall (AI)" },
        });
        fireEvent.change(selects[1], {
            target: { value: selects[1].querySelectorAll("option")[1].value },
        });
        fireEvent.change(selects[2], {
            target: { value: selects[2].querySelectorAll("option")[1].value },
        });

        const dateInput = document.querySelector('input[type="datetime-local"]')!;
        fireEvent.change(dateInput, { target: { value: "2026-12-06T14:30" } });

        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
        const mockFile = new File(["fake-image-bytes"], "backpack.png", { type: "image/png" });
        fireEvent.change(fileInput, { target: { files: [mockFile] } });

        const submitBtn = document.querySelector('button[type="submit"]')!;
        fireEvent.click(submitBtn);

        await waitFor(() => {
            expect(generated.createItem).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({
                    itemName: "Black Nike Backpack",
                    description: "Found near Rivera Library",
                    lostStatus: false,
                    imageLink: expect.stringContaining("data:image/png;base64,"),
                })
            );
        });
    });

    it("matches multi-word phrases, skips current user, and passes encoded possible_match_url", async () => {
        mockGenerateContent.mockResolvedValue({
            response: { text: () => "micro sd, micro sd card, memory card" },
        });

        vi.mocked(generated.listOptInLostItems).mockResolvedValue({
            data: {
                items: [
                    // Should skip (same user)
                    {
                        itemName: "Micro SD Card",
                        description: "64GB",
                        user: { id: "current-user-123", email: "me@ucr.edu" },
                    },
                    // Should match multi-word phrase
                    {
                        itemName: "SanDisk Micro SD Card",
                        description: "Lost in lab",
                        user: { id: "other-user-456", email: "teammate@ucr.edu" },
                    },
                    // Duplicate email for same user -> should only send 1 email
                    {
                        itemName: "Memory card",
                        description: "Small black chip",
                        user: { id: "other-user-456", email: "teammate@ucr.edu" },
                    },
                    // Should NOT match
                    {
                        itemName: "Hydro Flask",
                        description: "Blue bottle",
                        user: { id: "unrelated-789", email: "other@ucr.edu" },
                    },
                ],
            },
        } as never);

        render(<FoundItemForm />);

        fireEvent.change(screen.getByLabelText(/Item name/i), {
            target: { value: "Micro SD Card" },
        });
        fireEvent.change(screen.getByLabelText(/Description/i), {
            target: { value: "SanDisk 64GB" },
        });

        const selects = screen.getAllByRole("combobox");
        fireEvent.change(selects[0], {
            target: { value: selects[0].querySelectorAll("option")[1].value },
        });
        fireEvent.change(selects[1], {
            target: { value: selects[1].querySelectorAll("option")[1].value },
        });
        fireEvent.change(selects[2], {
            target: { value: selects[2].querySelectorAll("option")[1].value },
        });

        const dateInput = document.querySelector('input[type="datetime-local"]')!;
        fireEvent.change(dateInput, { target: { value: "2026-12-06T15:00" } });

        const submitBtn = document.querySelector('button[type="submit"]')!;
        fireEvent.click(submitBtn);

        await waitFor(() => {
            expect(emailjs.send).toHaveBeenCalledTimes(1);
            expect(emailjs.send).toHaveBeenCalledWith(
                "service_e6mm8k7",
                "template_dmgdmpt",
                expect.objectContaining({
                    to_email: "teammate@ucr.edu",
                    possible_match_url: expect.stringContaining(
                        "/search/results?q=Micro%20SD%20Card"
                    ),
                }),
                { publicKey: "EWJpPsIUfBVYGG6uP" }
            );
        });
    });
});