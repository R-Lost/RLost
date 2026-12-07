// @vitest-environment jsdom
import { createElement } from "react";
import { render, screen, waitFor, act, cleanup, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { MemoryRouter } from "react-router";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from "firebase/auth";
import { upsertUser } from "@dataconnect/generated";
import { auth, dataConnect } from "../src/firebase";
import { AuthButton } from "../src/components/AuthButton";

const mockSetCustomParameters = vi.fn();
const mockUnsubscribe = vi.fn();

let authStateCallback:
  | ((user: FirebaseUser | null) => Promise<void> | void)
  | null = null;

vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: vi.fn(function (this: Record<string, unknown>) {
    this.setCustomParameters = mockSetCustomParameters;
  }),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChanged: vi.fn((_auth, callback) => {
    authStateCallback = callback;
    return mockUnsubscribe;
  }),
}));

vi.mock("../src/firebase", () => ({
  auth: { name: "mock-auth" },
  dataConnect: { name: "mock-data-connect" },
}));

vi.mock("@dataconnect/generated", () => ({
  upsertUser: vi.fn(),
}));

function renderAuthButton(className?: string) {
  return render(
    createElement(
      MemoryRouter,
      null,
      createElement(AuthButton, { className })
    )
  );
}

function createMockUser(overrides: Partial<FirebaseUser> = {}): FirebaseUser {
  return {
    uid: "user-123",
    email: "scotty@ucr.edu",
    displayName: "Scotty Highlander",
    photoURL: "https://example.com/scotty.png",
    ...overrides,
  } as FirebaseUser;
}

describe("AuthButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authStateCallback = null;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders the sign-in button initially and unsubscribes on unmount", () => {
    const { unmount } = renderAuthButton("custom-btn");

    const button = screen.getByRole("button", { name: "Sign in with Google" });
    expect(document.body.contains(button)).toBe(true);
    expect(button.className).toContain("custom-btn");
    expect(onAuthStateChanged).toHaveBeenCalledWith(auth, expect.any(Function));

    unmount();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });

  it("remains signed out when onAuthStateChanged emits null", async () => {
    renderAuthButton();

    await act(async () => {
      await authStateCallback?.(null);
    });

    const button = screen.getByRole("button", { name: "Sign in with Google" });
    expect(document.body.contains(button)).toBe(true);
    expect(upsertUser).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });

  it("signs in a valid @ucr.edu user, renders profile details, and upserts user", async () => {
    vi.mocked(upsertUser).mockResolvedValueOnce({} as never);
    renderAuthButton("nav-item");

    const ucrUser = createMockUser();
    await act(async () => {
      await authStateCallback?.(ucrUser);
    });

    const profileLink = screen.getByRole("link", { name: /Scotty Highlander/i });
    expect(profileLink.getAttribute("href")).toBe("/profile");
    expect(profileLink.className).toContain("nav-item");

    const avatar = screen.getByAltText("Profile");
    expect(avatar.getAttribute("src")).toBe("https://example.com/scotty.png");

    const signOutBtn = screen.getByRole("button", { name: "Sign Out" });
    expect(signOutBtn.className).toContain("nav-item");

    expect(upsertUser).toHaveBeenCalledWith(dataConnect, {
      username: "Scotty Highlander",
      email: "scotty@ucr.edu",
      photoUrl: "https://example.com/scotty.png",
    });
  });

  it("handles missing displayName and photoURL with empty string fallbacks and omits avatar", async () => {
    vi.mocked(upsertUser).mockResolvedValueOnce({} as never);
    renderAuthButton();

    const minimalUser = createMockUser({
      displayName: null,
      photoURL: null,
    });

    await act(async () => {
      await authStateCallback?.(minimalUser);
    });

    expect(screen.queryByAltText("Profile")).toBeNull();
    expect(upsertUser).toHaveBeenCalledWith(dataConnect, {
      username: "",
      email: "scotty@ucr.edu",
      photoUrl: "",
    });
  });

  it("logs an error but keeps the user signed in if upsertUser fails", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const dbError = new Error("DataConnect failure");
    vi.mocked(upsertUser).mockRejectedValueOnce(dbError);

    renderAuthButton();

    await act(async () => {
      await authStateCallback?.(createMockUser());
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith("Error upserting user:", dbError);
    expect(screen.getByRole("button", { name: "Sign Out" })).toBeTruthy();
  });

  it("rejects non-UCR emails, signs out, displays an alert, and allows dismissing it", async () => {
    vi.mocked(signOut).mockResolvedValueOnce();

    // Render without className first to cover `className ?? ""` fallback
    renderAuthButton();

    await act(async () => {
      await authStateCallback?.(createMockUser({ email: "student@gmail.com" }));
    });

    expect(signOut).toHaveBeenCalledWith(auth);
    expect(upsertUser).not.toHaveBeenCalled();

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Sorry, this website is only for UCR students!");

    fireEvent.click(screen.getByRole("button", { name: "×" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("rejects users with a null email and applies custom className to the alert", async () => {
    vi.mocked(signOut).mockResolvedValueOnce();
    renderAuthButton("custom-alert-class");

    await act(async () => {
      await authStateCallback?.(createMockUser({ email: null }));
    });

    const alert = screen.getByRole("alert");
    expect(alert.className).toContain("custom-alert-class");
    expect(signOut).toHaveBeenCalledWith(auth);
  });

  it("configures GoogleAuthProvider, shows loading state, and completes sign-in", async () => {
    let resolveSignIn!: () => void;
    vi.mocked(signInWithPopup).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSignIn = () => resolve({} as never);
        })
    );

    renderAuthButton();

    const signInBtn = screen.getByRole("button", { name: "Sign in with Google" });
    fireEvent.click(signInBtn);

    const loadingBtn = screen.getByRole("button", { name: "Signing in..." }) as HTMLButtonElement;
    expect(loadingBtn.disabled).toBe(true);
    expect(GoogleAuthProvider).toHaveBeenCalledTimes(1);
    expect(mockSetCustomParameters).toHaveBeenCalledWith({
      hd: "ucr.edu",
      prompt: "select_account",
    });
    expect(signInWithPopup).toHaveBeenCalledWith(auth, expect.any(Object));

    await act(async () => {
      resolveSignIn();
    });

    await waitFor(() => {
      const btn = screen.getByRole("button", { name: "Sign in with Google" }) as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });
  });

  it("clears previous error, shows loading in error view, and logs error if signInWithPopup fails", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(signOut).mockResolvedValueOnce();

    let rejectSignIn!: (reason?: unknown) => void;
    vi.mocked(signInWithPopup).mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectSignIn = reject;
        })
    );

    renderAuthButton();

    // Put component into error state first
    await act(async () => {
      await authStateCallback?.(createMockUser({ email: "outsider@yahoo.com" }));
    });
    expect(screen.getByRole("alert")).toBeTruthy();

    // Click sign-in from the error state
    fireEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));

    expect(screen.queryByRole("alert")).toBeNull();
    const loadingBtn = screen.getByRole("button", { name: "Signing in..." }) as HTMLButtonElement;
    expect(loadingBtn.disabled).toBe(true);

    const popupError = new Error("Popup closed by user");
    await act(async () => {
      rejectSignIn(popupError);
    });

    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith("Error signing in with Google:", popupError);
      const btn = screen.getByRole("button", { name: "Sign in with Google" }) as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });
  });

  it("calls signOut when the Sign Out button is clicked", async () => {
    vi.mocked(upsertUser).mockResolvedValueOnce({} as never);
    vi.mocked(signOut).mockResolvedValueOnce();

    renderAuthButton();

    await act(async () => {
      await authStateCallback?.(createMockUser());
    });

    fireEvent.click(screen.getByRole("button", { name: "Sign Out" }));
    expect(signOut).toHaveBeenCalledWith(auth);
  });
});