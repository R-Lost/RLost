import { describe, it, expect, beforeAll, afterEach, afterAll } from "vitest";
import { initializeApp, deleteApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signOut,
  type Auth,
} from "firebase/auth";
import {
  getDataConnect,
  connectDataConnectEmulator,
  type DataConnect,
} from "firebase/data-connect";
import {
  connectorConfig,
  upsertUser,
  getUserSettings,
} from "@dataconnect/generated";

describe("upsertUser integration (Auth + Data Connect emulators)", () => {
  let app: FirebaseApp;
  let testAuth: Auth;
  let testDataConnect: DataConnect;

  beforeAll(() => {
    app = initializeApp(
      {
        apiKey: "demo-api-key",
        projectId: "demo-r-lost",
      },
      `upsert-user-int-${Date.now()}`
    );

    testAuth = getAuth(app);
    connectAuthEmulator(testAuth, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });

    testDataConnect = getDataConnect(app, connectorConfig);
    connectDataConnectEmulator(testDataConnect, "127.0.0.1", 9399);
  });

  afterEach(async () => {
    if (testAuth.currentUser) {
      await signOut(testAuth);
    }
  });

  afterAll(async () => {
    await deleteApp(app);
  });

  it("rejects upsertUser when no user is authenticated", async () => {
    await expect(
      upsertUser(testDataConnect, {
        username: "Unauthenticated User",
        email: "nobody@ucr.edu",
        photoUrl: "",
      })
    ).rejects.toThrow();
  });

  it("inserts a new authenticated user and updates their record on repeat upsert", async () => {
    const uniqueEmail = `test-${crypto.randomUUID()}@ucr.edu`;
    await createUserWithEmailAndPassword(testAuth, uniqueEmail, "TestPassword123!");

    // 1. Initial insert
    await expect(
      upsertUser(testDataConnect, {
        username: "Scotty Initial",
        email: uniqueEmail,
        photoUrl: "https://example.com/initial.png",
      })
    ).resolves.toBeDefined();

    // Verify the user record exists via a read query
    const initialSettings = await getUserSettings(testDataConnect, {
      timestamp: Date.now(),
    });
    expect(initialSettings.data.user).toBeTruthy();

    // 2. Second upsert for the same auth.uid should update rather than fail
    await expect(
      upsertUser(testDataConnect, {
        username: "Scotty Updated",
        email: uniqueEmail,
        photoUrl: "https://example.com/updated.png",
      })
    ).resolves.toBeDefined();

    const updatedSettings = await getUserSettings(testDataConnect, {
      timestamp: Date.now(),
    });
    expect(updatedSettings.data.user).toBeTruthy();
  });
});