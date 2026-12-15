// Firestore security rules tests. Run with `pnpm test:rules` (starts the Firestore emulator).
// Payloads mirror what src/actions/geofencesActions.js and centerPointSetterAction.js write.
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  setLogLevel,
  updateDoc,
} from "firebase/firestore";

// Denied writes are expected here; keep the SDK from logging each one
setLogLevel("silent");

const OWNER = "alice";
const OTHER = "bob";
const GEOFENCE_ID = "geo1";

const square = [
  { lat: 18.48, lng: -69.93 },
  { lat: 18.49, lng: -69.93 },
  { lat: 18.49, lng: -69.92 },
  { lat: 18.48, lng: -69.92 },
];

const validGeofence = (overrides = {}) => ({
  date: new Date(),
  docId: GEOFENCE_ID,
  slot: 0,
  coordinates: square,
  ...overrides,
});

// Shape written by the old app (main before this branch)
const legacyGeofence = {
  date: new Date(),
  _id: 123,
  slot: 1,
  coordinates: square,
  dbLoaded: false,
  docId: GEOFENCE_ID,
};

const validCenterPoint = { coordinates: { lat: 18.48, lng: -69.93 }, zoom: 12 };

const geofencePath = (uid, id = GEOFENCE_ID) => `users/${uid}/geofences/${id}`;
const centerPointPath = (uid, id = "default") => `users/${uid}/centerPoint/${id}`;

let testEnv;

const dbAs = (uid) =>
  uid ? testEnv.authenticatedContext(uid).firestore() : testEnv.unauthenticatedContext().firestore();

// Writes seed data bypassing the rules
const seed = (path, data) =>
  testEnv.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), path), data));

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "jt701-gcg",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});

beforeEach(() => testEnv.clearFirestore());

after(() => testEnv?.cleanup());

describe("unauthenticated users", () => {
  test("cannot read or write geofences", async () => {
    await seed(geofencePath(OWNER), validGeofence());
    const db = dbAs(null);
    await assertFails(getDoc(doc(db, geofencePath(OWNER))));
    await assertFails(getDocs(collection(db, `users/${OWNER}/geofences`)));
    await assertFails(setDoc(doc(db, geofencePath(OWNER, "geo2")), validGeofence({ docId: "geo2" })));
    await assertFails(updateDoc(doc(db, geofencePath(OWNER)), { coordinates: square }));
    await assertFails(deleteDoc(doc(db, geofencePath(OWNER))));
  });

  test("cannot read or write the center point or the user doc", async () => {
    await seed(centerPointPath(OWNER), validCenterPoint);
    const db = dbAs(null);
    await assertFails(getDoc(doc(db, centerPointPath(OWNER))));
    await assertFails(setDoc(doc(db, centerPointPath(OWNER)), validCenterPoint));
    await assertFails(getDoc(doc(db, `users/${OWNER}`)));
  });
});

describe("other users", () => {
  test("cannot touch the owner's geofences", async () => {
    await seed(geofencePath(OWNER), validGeofence());
    const db = dbAs(OTHER);
    await assertFails(getDoc(doc(db, geofencePath(OWNER))));
    await assertFails(getDocs(collection(db, `users/${OWNER}/geofences`)));
    await assertFails(setDoc(doc(db, geofencePath(OWNER, "geo2")), validGeofence({ docId: "geo2" })));
    await assertFails(updateDoc(doc(db, geofencePath(OWNER)), { coordinates: square }));
    await assertFails(deleteDoc(doc(db, geofencePath(OWNER))));
  });

  test("cannot touch the owner's center point", async () => {
    await seed(centerPointPath(OWNER), validCenterPoint);
    const db = dbAs(OTHER);
    await assertFails(getDoc(doc(db, centerPointPath(OWNER))));
    await assertFails(setDoc(doc(db, centerPointPath(OWNER)), validCenterPoint));
    await assertFails(deleteDoc(doc(db, centerPointPath(OWNER))));
  });

  test("cannot list users or query geofences across users", async () => {
    const db = dbAs(OTHER);
    await assertFails(getDocs(collection(db, "users")));
    await assertFails(getDocs(collectionGroup(db, "geofences")));
  });
});

describe("geofences (owner)", () => {
  test("can create, read, update and delete a valid geofence", async () => {
    const db = dbAs(OWNER);
    const ref = doc(db, geofencePath(OWNER));
    await assertSucceeds(setDoc(ref, validGeofence()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(getDocs(collection(db, `users/${OWNER}/geofences`)));
    await assertSucceeds(updateDoc(ref, { coordinates: [...square].reverse() }));
    await assertSucceeds(deleteDoc(ref));
  });

  test("can create with the highest slot (9)", async () => {
    await assertSucceeds(setDoc(doc(dbAs(OWNER), geofencePath(OWNER)), validGeofence({ slot: 9 })));
  });

  const invalidCreates = {
    "slot out of range": validGeofence({ slot: 50 }),
    "negative slot": validGeofence({ slot: -1 }),
    "non-integer slot": validGeofence({ slot: 1.5 }),
    "extra field": validGeofence({ extra: "x" }),
    "legacy fields (_id, dbLoaded)": { ...validGeofence(), _id: 1, dbLoaded: false },
    "missing docId": (({ docId, ...rest }) => rest)(validGeofence()),
    "docId different from the doc id": validGeofence({ docId: "other" }),
    "date as string": validGeofence({ date: "2026-01-01" }),
    "only 2 points": validGeofence({ coordinates: square.slice(0, 2) }),
    "more than 100 points": validGeofence({ coordinates: Array(101).fill(square[0]) }),
    "first point with lat out of range": validGeofence({
      coordinates: [{ lat: 200, lng: 0 }, ...square.slice(1)],
    }),
    "last point with an extra key": validGeofence({
      coordinates: [...square.slice(0, 3), { lat: 1, lng: 1, x: 1 }],
    }),
  };

  for (const [name, data] of Object.entries(invalidCreates)) {
    test(`cannot create: ${name}`, async () => {
      await assertFails(setDoc(doc(dbAs(OWNER), geofencePath(OWNER)), data));
    });
  }

  test("can edit the coordinates of a legacy geofence", async () => {
    await seed(geofencePath(OWNER), legacyGeofence);
    await assertSucceeds(
      updateDoc(doc(dbAs(OWNER), geofencePath(OWNER)), { coordinates: [...square].reverse() })
    );
  });

  test("cannot change slot, date or docId on update", async () => {
    await seed(geofencePath(OWNER), validGeofence());
    const ref = doc(dbAs(OWNER), geofencePath(OWNER));
    await assertFails(updateDoc(ref, { slot: 3 }));
    await assertFails(updateDoc(ref, { date: new Date(0) }));
    await assertFails(updateDoc(ref, { docId: "other" }));
    await assertFails(updateDoc(ref, { coordinates: square, extra: 1 }));
  });

  test("cannot update with invalid coordinates", async () => {
    await seed(geofencePath(OWNER), validGeofence());
    await assertFails(
      updateDoc(doc(dbAs(OWNER), geofencePath(OWNER)), { coordinates: square.slice(0, 2) })
    );
  });
});

describe("center point (owner)", () => {
  test("can set, merge, read and reset the default doc", async () => {
    const db = dbAs(OWNER);
    const ref = doc(db, centerPointPath(OWNER));
    await assertSucceeds(setDoc(ref, validCenterPoint));
    await assertSucceeds(setDoc(ref, { coordinates: { lat: 10, lng: 290.5 }, zoom: 5 }, { merge: true }));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(setDoc(ref, { coordinates: { lat: 26.75, lng: -18.96 }, zoom: 2 }));
  });

  test("accepts a null zoom", async () => {
    await assertSucceeds(
      setDoc(doc(dbAs(OWNER), centerPointPath(OWNER)), { ...validCenterPoint, zoom: null })
    );
  });

  test("cannot write a doc id other than default", async () => {
    await assertFails(setDoc(doc(dbAs(OWNER), centerPointPath(OWNER, "random")), validCenterPoint));
  });

  test("cannot write invalid coordinates or zoom", async () => {
    const ref = doc(dbAs(OWNER), centerPointPath(OWNER));
    await assertFails(setDoc(ref, { coordinates: { lat: 200, lng: 0 }, zoom: 2 }));
    await assertFails(setDoc(ref, { coordinates: { lat: 1, lng: 1, x: 1 }, zoom: 2 }));
    await assertFails(setDoc(ref, { coordinates: { lat: 1, lng: 1 }, zoom: "12" }));
  });

  test("cannot write extra fields", async () => {
    const ref = doc(dbAs(OWNER), centerPointPath(OWNER));
    await assertFails(setDoc(ref, { ...validCenterPoint, junk: "x".repeat(1000) }));
    await seed(centerPointPath(OWNER), validCenterPoint);
    await assertFails(setDoc(ref, { junk: "x" }, { merge: true }));
  });

  test("can read and delete a legacy random-id center point", async () => {
    await seed(centerPointPath(OWNER, "legacy123"), validCenterPoint);
    const ref = doc(dbAs(OWNER), centerPointPath(OWNER, "legacy123"));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(deleteDoc(ref));
  });
});

describe("everything else", () => {
  test("the owner cannot write the parent user doc", async () => {
    await assertFails(setDoc(doc(dbAs(OWNER), `users/${OWNER}`), { name: "x" }));
  });

  test("the owner cannot write another user's space", async () => {
    await assertFails(setDoc(doc(dbAs(OWNER), geofencePath(OTHER)), validGeofence()));
  });

  test("nobody can write a new root collection", async () => {
    await assertFails(setDoc(doc(dbAs(OWNER), "anything/doc1"), { a: 1 }));
  });
});
