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
// New geofence docs use their slot ("0"-"9") as the doc id
const GEOFENCE_ID = "0";
// Older docs have random ids; they must stay readable, editable and deletable
const LEGACY_ID = "legacyRandomId123";
const MAX_STORED_POINTS = 30;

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

// Slot-id geofence: doc id, docId and slot all agree
const geofenceAtSlot = (slot, overrides = {}) =>
  validGeofence({ docId: String(slot), slot, ...overrides });

// `count` valid points along a line
const points = (count) =>
  Array.from({ length: count }, (_, i) => ({ lat: 18 + i * 0.001, lng: -69.9 }));

// The square with `bad` inserted in the middle (index 2), so first and last stay valid
const withBadMiddlePoint = (bad) => [...square.slice(0, 2), bad, ...square.slice(2)];

const badMiddlePoints = {
  "an extra key": { lat: 1, lng: 1, x: 1 },
  "a string lat": { lat: "1", lng: 1 },
  "a missing lng": { lat: 1, x: 1 },
  "a nested map": { lat: 1, lng: 1, pad: { junk: "x".repeat(1000) } },
  "a string instead of a point": "x".repeat(1000),
  "a two-character string instead of a point": "ab",
};

// Shape written by the old app (main before this branch), with a random doc id
const legacyGeofence = {
  date: new Date(),
  _id: 123,
  slot: 1,
  coordinates: square,
  dbLoaded: false,
  docId: LEGACY_ID,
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
    await assertFails(setDoc(doc(db, geofencePath(OWNER, "1")), geofenceAtSlot(1)));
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
    await assertFails(setDoc(doc(db, geofencePath(OWNER, "1")), geofenceAtSlot(1)));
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

  test("can create in a middle slot (3) and in the highest slot (9)", async () => {
    const db = dbAs(OWNER);
    await assertSucceeds(setDoc(doc(db, geofencePath(OWNER, "3")), geofenceAtSlot(3)));
    await assertSucceeds(setDoc(doc(db, geofencePath(OWNER, "9")), geofenceAtSlot(9)));
  });

  // Each case: [doc id, data]. The doc id must be "0"-"9" and match the slot.
  const invalidIdCreates = {
    "a random id": ["randomId123", validGeofence({ docId: "randomId123", slot: 3 })],
    "id 10": ["10", validGeofence({ docId: "10", slot: 9 })],
    "id -1": ["-1", validGeofence({ docId: "-1", slot: 0 })],
    "id with a leading zero (03)": ["03", validGeofence({ docId: "03", slot: 3 })],
    "slot different from the id": ["3", geofenceAtSlot(3, { slot: 4 })],
  };

  for (const [name, [id, data]] of Object.entries(invalidIdCreates)) {
    test(`cannot create with ${name}`, async () => {
      await assertFails(setDoc(doc(dbAs(OWNER), geofencePath(OWNER, id)), data));
    });
  }

  test("cannot overwrite an existing slot with a full setDoc", async () => {
    await seed(geofencePath(OWNER, "3"), geofenceAtSlot(3, { date: new Date(0) }));
    await assertFails(setDoc(doc(dbAs(OWNER), geofencePath(OWNER, "3")), geofenceAtSlot(3)));
  });

  test(`can create with ${MAX_STORED_POINTS} points`, async () => {
    await assertSucceeds(
      setDoc(doc(dbAs(OWNER), geofencePath(OWNER)), validGeofence({ coordinates: points(MAX_STORED_POINTS) }))
    );
  });

  // The update rule evaluates more expressions than create (diff + affectedKeys),
  // so the 30-point cap must also fit the expression limit on update
  test(`can update a slot doc and a legacy doc to ${MAX_STORED_POINTS} points`, async () => {
    await seed(geofencePath(OWNER), validGeofence({ coordinates: points(MAX_STORED_POINTS) }));
    await seed(geofencePath(OWNER, LEGACY_ID), legacyGeofence);
    const db = dbAs(OWNER);
    const coordinates = [...points(MAX_STORED_POINTS)].reverse();
    await assertSucceeds(updateDoc(doc(db, geofencePath(OWNER)), { coordinates }));
    await assertSucceeds(updateDoc(doc(db, geofencePath(OWNER, LEGACY_ID)), { coordinates }));
  });

  test("can re-create a slot after deleting it", async () => {
    const ref = doc(dbAs(OWNER), geofencePath(OWNER, "4"));
    await assertSucceeds(setDoc(ref, geofenceAtSlot(4)));
    await assertSucceeds(deleteDoc(ref));
    await assertSucceeds(setDoc(ref, geofenceAtSlot(4)));
  });

  test("cannot create with NaN or Infinity in the first point", async () => {
    const ref = doc(dbAs(OWNER), geofencePath(OWNER));
    await assertFails(setDoc(ref, validGeofence({ coordinates: [{ lat: NaN, lng: 1 }, ...square.slice(1)] })));
    await assertFails(setDoc(ref, validGeofence({ coordinates: [{ lat: Infinity, lng: 1 }, ...square.slice(1)] })));
  });

  for (const [name, bad] of Object.entries(badMiddlePoints)) {
    test(`cannot create with a middle point with ${name}`, async () => {
      await assertFails(
        setDoc(doc(dbAs(OWNER), geofencePath(OWNER)), validGeofence({ coordinates: withBadMiddlePoint(bad) }))
      );
    });

    test(`cannot update with a middle point with ${name}`, async () => {
      await seed(geofencePath(OWNER), validGeofence());
      await assertFails(
        updateDoc(doc(dbAs(OWNER), geofencePath(OWNER)), { coordinates: withBadMiddlePoint(bad) })
      );
    });
  }

  // By design: only the first and last points are lat range-checked (the expression
  // limit leaves no room for more). A bad lat in the middle cannot pad the doc.
  test("accepts a middle point with lat out of range (shape-only check)", async () => {
    await assertSucceeds(
      setDoc(doc(dbAs(OWNER), geofencePath(OWNER)), validGeofence({ coordinates: withBadMiddlePoint({ lat: 200, lng: 1 }) }))
    );
  });

  test("cannot hide a bad point just before the last one (index 28 of 30)", async () => {
    const coordinates = [...points(MAX_STORED_POINTS - 2), { lat: "x", lng: 1 }, points(1)[0]];
    await assertFails(setDoc(doc(dbAs(OWNER), geofencePath(OWNER)), validGeofence({ coordinates })));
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
    [`more than ${MAX_STORED_POINTS} points`]: validGeofence({ coordinates: points(MAX_STORED_POINTS + 1) }),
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

  test("can read, edit the coordinates of and delete a legacy random-id geofence", async () => {
    await seed(geofencePath(OWNER, LEGACY_ID), legacyGeofence);
    const ref = doc(dbAs(OWNER), geofencePath(OWNER, LEGACY_ID));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(updateDoc(ref, { coordinates: [...square].reverse() }));
    await assertSucceeds(deleteDoc(ref));
  });

  test("cannot create a new geofence with a legacy random id", async () => {
    await assertFails(
      setDoc(doc(dbAs(OWNER), geofencePath(OWNER, LEGACY_ID)), validGeofence({ docId: LEGACY_ID }))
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
