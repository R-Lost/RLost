import { beforeAll, describe, expect, it } from "vitest";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } from "firebase/auth";
import { connectDataConnectEmulator, getDataConnect } from "firebase/data-connect";
import {
  createItem,
  searchFoundItems,
  upsertUser,
  type SearchFoundItemsVariables,
} from "@dataconnect/generated";
import { connectorConfig } from "@dataconnect/generated";

const app = initializeApp({
  apiKey: "demo-api-key",
  projectId: "demo-r-lost",
  appId: "demo-app-id",
});
const auth = getAuth(app);
connectAuthEmulator(auth, "http://127.0.0.1:9099");
const dataConnect = getDataConnect(app, connectorConfig);
connectDataConnectEmulator(dataConnect, "127.0.0.1", 9399);

const testRun = Date.now().toString();
const location = `Search Test Library ${testRun}`;
const category = `Search Test Electronics ${testRun}`;
const otherCategory = `Search Test Clothing ${testRun}`;

const testItems = {
  matching: `Search test matching ${testRun}`,
  sameLocation: `Search test same location ${testRun}`,
  sameCategory: `Search test same category ${testRun}`,
  nullableFields: `Search test nullable fields ${testRun}`,
};

async function search(variables: SearchFoundItemsVariables = {}) {
  const result = await searchFoundItems(dataConnect, variables);
  return result.data.items.filter((item) => item.itemName.endsWith(testRun));
}

beforeAll(async () => {
  const email = `test-${testRun}@ucr.edu`;
  await createUserWithEmailAndPassword(auth, email, "password123");
  await upsertUser(dataConnect, { username: "Test User", email, photoUrl: null });
  await Promise.all([
    createItem(dataConnect, {
      itemName: testItems.matching,
      description: "Integration-test record",
      location,
      category,
      lostStatus: false,
    }),
    createItem(dataConnect, {
      itemName: testItems.sameLocation,
      description: "Integration-test record",
      location,
      category: otherCategory,
      lostStatus: false,
    }),
    createItem(dataConnect, {
      itemName: testItems.sameCategory,
      description: "Integration-test record",
      location: `Search Test Hub ${testRun}`,
      category,
      lostStatus: false,
    }),
    createItem(dataConnect, {
      itemName: testItems.nullableFields,
      description: "Integration-test record",
      location: null,
      category: null,
      lostStatus: false,
    }),
    createItem(dataConnect, {
      itemName: `Search test lost item ${testRun}`,
      description: "Integration-test record",
      location,
      category,
      lostStatus: true,
    }),
  ]);
  await signOut(auth);
});

describe("SearchFoundItems optional filters", () => {
  it("returns found records to an unauthenticated public search", async () => {
    const items = await search({ location, category });

    expect(items.map((item) => item.itemName)).toEqual([testItems.matching]);
  });

  it("applies both location and category filters", async () => {
    const items = await search({ location, category });

    expect(items.map((item) => item.itemName)).toEqual([testItems.matching]);
  });

  it("ignores an omitted category filter", async () => {
    const items = await search({ location });

    expect(items.map((item) => item.itemName).sort()).toEqual(
      [testItems.matching, testItems.sameLocation].sort(),
    );
  });

  it("ignores an omitted location filter", async () => {
    const items = await search({ category });

    expect(items.map((item) => item.itemName).sort()).toEqual(
      [testItems.matching, testItems.sameCategory].sort(),
    );
  });

  it("returns all found items when both filters are omitted", async () => {
    const items = await search();

    expect(items.map((item) => item.itemName).sort()).toEqual(
      Object.values(testItems).sort(),
    );
  });

  it("treats explicit null filters as null-value comparisons", async () => {
    const items = await search({ location: null, category: null });

    expect(items.map((item) => item.itemName)).toEqual([
      testItems.nullableFields,
    ]);
  });

  it("never returns lost items", async () => {
    const items = await search({ location, category });

    expect(items.map((item) => item.itemName)).toEqual([testItems.matching]);
  });
});
