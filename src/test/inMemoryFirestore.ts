/**
 * In-Memory Firestore Test Harness (Mocked Persistence — NOT a live Firestore Emulator).
 *
 * Provides stateful collection storage, deterministic serverTimestamp() resolution,
 * atomic runTransaction / writeBatch execution, query(where/limit) evaluation,
 * and live onSnapshot listener propagation so ELEVATE's real service modules
 * and multi-step workflows can be tested end-to-end without touching production Firebase.
 */

export class InMemoryTimestamp {
  readonly seconds: number;
  readonly nanoseconds: number;

  constructor(seconds: number, nanoseconds = 0) {
    this.seconds = seconds;
    this.nanoseconds = nanoseconds;
  }

  static fromDate(date: Date): InMemoryTimestamp {
    const ms = date.getTime();
    const seconds = Math.floor(ms / 1000);
    const nanoseconds = (ms - seconds * 1000) * 1_000_000;
    return new InMemoryTimestamp(seconds, nanoseconds);
  }

  static now(): InMemoryTimestamp {
    return InMemoryTimestamp.fromDate(new Date());
  }

  toDate(): Date {
    return new Date(this.seconds * 1000 + Math.floor(this.nanoseconds / 1_000_000));
  }

  toMillis(): number {
    return this.seconds * 1000 + Math.floor(this.nanoseconds / 1_000_000);
  }
}

const SERVER_TIMESTAMP_SENTINEL = Symbol('inMemoryServerTimestamp');

interface ServerTimestampToken {
  readonly [SERVER_TIMESTAMP_SENTINEL]: true;
}

interface CollectionRef {
  readonly kind: 'collection';
  readonly name: string;
}

interface DocRef {
  readonly kind: 'doc';
  readonly collectionName: string;
  readonly id: string;
}

interface WhereConstraint {
  readonly kind: 'where';
  readonly field: string;
  readonly op: string;
  readonly value: unknown;
}

interface LimitConstraint {
  readonly kind: 'limit';
  readonly count: number;
}

type QueryConstraint = WhereConstraint | LimitConstraint;

interface QueryRef {
  readonly kind: 'query';
  readonly collectionName: string;
  readonly constraints: QueryConstraint[];
}

function isServerTimestampToken(val: unknown): val is ServerTimestampToken {
  return (
    typeof val === 'object' &&
    val !== null &&
    SERVER_TIMESTAMP_SENTINEL in val
  );
}

function cloneAndResolveValue(val: unknown, resolvedTimestamp: InMemoryTimestamp): unknown {
  if (isServerTimestampToken(val)) {
    return resolvedTimestamp;
  }
  if (val instanceof InMemoryTimestamp) {
    return new InMemoryTimestamp(val.seconds, val.nanoseconds);
  }
  if (val instanceof Date) {
    return new Date(val.getTime());
  }
  if (Array.isArray(val)) {
    return val.map((entry) => cloneAndResolveValue(entry, resolvedTimestamp));
  }
  if (typeof val === 'object' && val !== null) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = cloneAndResolveValue(v, resolvedTimestamp);
    }
    return out;
  }
  return val;
}

function cloneSnapshotData(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v instanceof InMemoryTimestamp) {
      out[k] = new InMemoryTimestamp(v.seconds, v.nanoseconds);
    } else if (v instanceof Date) {
      out[k] = new Date(v.getTime());
    } else if (Array.isArray(v)) {
      out[k] = v.map((item) =>
        typeof item === 'object' && item !== null ? { ...item } : item,
      );
    } else if (typeof v === 'object' && v !== null) {
      out[k] = { ...v };
    } else {
      out[k] = v;
    }
  }
  return out;
}

function createDocSnapshot(
  collectionName: string,
  id: string,
  raw: Record<string, unknown> | undefined,
) {
  const ref: DocRef = { kind: 'doc', collectionName, id };
  return {
    id,
    ref,
    exists: () => raw !== undefined,
    data: () => (raw ? cloneSnapshotData(raw) : undefined),
  };
}

export interface InMemoryUser {
  uid: string;
  email: string;
}

export function createInMemoryFirestore(options?: {
  adminUid?: string;
  initialNow?: Date;
}) {
  const adminUid = options?.adminUid ?? 'QdOepojzpPV8cTB8jSqgU003lGL2';
  let currentNowMs = (options?.initialNow ?? new Date('2026-11-29T10:00:00.000Z')).getTime();
  let autoIdSeq = 0;

  const store = new Map<string, Map<string, Record<string, unknown>>>();
  const listeners = new Map<string, Set<() => void>>();

  const authState: { currentUser: InMemoryUser | null } = {
    currentUser: null,
  };

  function getCollectionMap(name: string): Map<string, Record<string, unknown>> {
    let col = store.get(name);
    if (!col) {
      col = new Map();
      store.set(name, col);
    }
    return col;
  }

  function nextTimestamp(): InMemoryTimestamp {
    currentNowMs += 1000;
    return InMemoryTimestamp.fromDate(new Date(currentNowMs));
  }

  function notifyCollection(name: string): void {
    const subs = listeners.get(name);
    if (!subs) return;
    for (const emit of Array.from(subs)) {
      emit();
    }
  }

  function buildQuerySnapshot(target: CollectionRef | QueryRef) {
    const collectionName = target.kind === 'query' ? target.collectionName : target.name;
    const col = getCollectionMap(collectionName);
    let entries = Array.from(col.entries());

    if (target.kind === 'query') {
      for (const constraint of target.constraints) {
        if (constraint.kind === 'where' && constraint.op === '==') {
          entries = entries.filter(
            ([, docData]) => docData[constraint.field] === constraint.value,
          );
        } else if (constraint.kind === 'limit') {
          entries = entries.slice(0, constraint.count);
        }
      }
    }

    const docs = entries.map(([id, data]) => ({
      id,
      ref: { kind: 'doc', collectionName, id } as DocRef,
      exists: () => true,
      data: () => cloneSnapshotData(data),
    }));

    return {
      empty: docs.length === 0,
      size: docs.length,
      docs,
    };
  }

  function seedPublicInquiry(input: {
    id?: string;
    name: string;
    email: string;
    business?: string;
    message: string;
    createdAt?: Date;
  }): string {
    const id = input.id?.trim() || `pub_inq_${++autoIdSeq}`;
    const createdTs = input.createdAt
      ? InMemoryTimestamp.fromDate(input.createdAt)
      : nextTimestamp();

    // Enforce exact 6-field public inquiry schema from firestore.rules
    const payload: Record<string, unknown> = {
      name: input.name,
      email: input.email,
      business: input.business ?? '',
      message: input.message,
      status: 'Pending',
      createdAt: createdTs,
    };
    getCollectionMap('inquiries').set(id, payload);
    notifyCollection('inquiries');
    return id;
  }

  const firestoreModule = {
    Timestamp: InMemoryTimestamp,
    getFirestore: () => ({ __inMemoryDb: true }),
    collection: (_db: unknown, name: string): CollectionRef => ({
      kind: 'collection',
      name,
    }),
    doc: (_db: unknown, collectionName: string, id: string): DocRef => ({
      kind: 'doc',
      collectionName,
      id,
    }),
    query: (
      target: CollectionRef | QueryRef,
      ...constraints: QueryConstraint[]
    ): QueryRef => ({
      kind: 'query',
      collectionName:
        target.kind === 'collection' ? target.name : target.collectionName,
      constraints:
        target.kind === 'query'
          ? [...target.constraints, ...constraints]
          : constraints,
    }),
    where: (field: string, op: string, value: unknown): WhereConstraint => ({
      kind: 'where',
      field,
      op,
      value,
    }),
    limit: (count: number): LimitConstraint => ({
      kind: 'limit',
      count,
    }),
    serverTimestamp: (): ServerTimestampToken => ({
      [SERVER_TIMESTAMP_SENTINEL]: true,
    }),
    async addDoc(colRef: CollectionRef, data: Record<string, unknown>) {
      const id = `${colRef.name}_${++autoIdSeq}`;
      const ts = nextTimestamp();
      const resolved = cloneAndResolveValue(data, ts) as Record<string, unknown>;
      getCollectionMap(colRef.name).set(id, resolved);
      notifyCollection(colRef.name);
      return { kind: 'doc', collectionName: colRef.name, id };
    },
    async setDoc(docRef: DocRef, data: Record<string, unknown>) {
      const ts = nextTimestamp();
      const resolved = cloneAndResolveValue(data, ts) as Record<string, unknown>;
      getCollectionMap(docRef.collectionName).set(docRef.id, resolved);
      notifyCollection(docRef.collectionName);
    },
    async getDoc(docRef: DocRef) {
      const existing = getCollectionMap(docRef.collectionName).get(docRef.id);
      return createDocSnapshot(docRef.collectionName, docRef.id, existing);
    },
    async getDocs(target: CollectionRef | QueryRef) {
      return buildQuerySnapshot(target);
    },
    async getDocsFromServer(target: CollectionRef | QueryRef) {
      return buildQuerySnapshot(target);
    },
    async updateDoc(docRef: DocRef, patch: Record<string, unknown>) {
      const col = getCollectionMap(docRef.collectionName);
      const existing = col.get(docRef.id);
      if (!existing) {
        const err = new Error(`Document ${docRef.collectionName}/${docRef.id} not found`) as Error & {
          code: string;
        };
        err.code = 'not-found';
        throw err;
      }
      const ts = nextTimestamp();
      const resolvedPatch = cloneAndResolveValue(patch, ts) as Record<string, unknown>;
      col.set(docRef.id, { ...existing, ...resolvedPatch });
      notifyCollection(docRef.collectionName);
    },
    async deleteDoc(docRef: DocRef) {
      getCollectionMap(docRef.collectionName).delete(docRef.id);
      notifyCollection(docRef.collectionName);
    },
    onSnapshot(
      target: CollectionRef | QueryRef,
      onNext: (snap: ReturnType<typeof buildQuerySnapshot>) => void,
      _onError?: (err: unknown) => void,
    ) {
      const collectionName =
        target.kind === 'collection' ? target.name : target.collectionName;
      let subs = listeners.get(collectionName);
      if (!subs) {
        subs = new Set();
        listeners.set(collectionName, subs);
      }
      const emit = () => {
        onNext(buildQuerySnapshot(target));
      };
      subs.add(emit);
      emit();
      return () => {
        subs?.delete(emit);
      };
    },
    async runTransaction<T>(
      _db: unknown,
      updateFunction: (tx: {
        get: (docRef: DocRef) => Promise<ReturnType<typeof createDocSnapshot>>;
        set: (docRef: DocRef, data: Record<string, unknown>) => void;
        update: (docRef: DocRef, patch: Record<string, unknown>) => void;
        delete: (docRef: DocRef) => void;
      }) => Promise<T>,
    ): Promise<T> {
      const stagedOps: Array<() => void> = [];
      const touchedCollections = new Set<string>();

      const tx = {
        async get(docRef: DocRef) {
          const existing = getCollectionMap(docRef.collectionName).get(docRef.id);
          return createDocSnapshot(docRef.collectionName, docRef.id, existing);
        },
        set(docRef: DocRef, data: Record<string, unknown>) {
          touchedCollections.add(docRef.collectionName);
          stagedOps.push(() => {
            const ts = nextTimestamp();
            const resolved = cloneAndResolveValue(data, ts) as Record<string, unknown>;
            getCollectionMap(docRef.collectionName).set(docRef.id, resolved);
          });
        },
        update(docRef: DocRef, patch: Record<string, unknown>) {
          touchedCollections.add(docRef.collectionName);
          stagedOps.push(() => {
            const col = getCollectionMap(docRef.collectionName);
            const existing = col.get(docRef.id);
            if (!existing) {
              const err = new Error(
                `Document ${docRef.collectionName}/${docRef.id} not found`,
              ) as Error & { code: string };
              err.code = 'not-found';
              throw err;
            }
            const ts = nextTimestamp();
            const resolvedPatch = cloneAndResolveValue(patch, ts) as Record<string, unknown>;
            col.set(docRef.id, { ...existing, ...resolvedPatch });
          });
        },
        delete(docRef: DocRef) {
          touchedCollections.add(docRef.collectionName);
          stagedOps.push(() => {
            getCollectionMap(docRef.collectionName).delete(docRef.id);
          });
        },
      };

      const result = await updateFunction(tx);
      for (const apply of stagedOps) {
        apply();
      }
      for (const colName of touchedCollections) {
        notifyCollection(colName);
      }
      return result;
    },
    writeBatch(_db: unknown) {
      const ops: Array<() => void> = [];
      const touchedCollections = new Set<string>();
      return {
        set(docRef: DocRef, data: Record<string, unknown>) {
          touchedCollections.add(docRef.collectionName);
          ops.push(() => {
            const ts = nextTimestamp();
            const resolved = cloneAndResolveValue(data, ts) as Record<string, unknown>;
            getCollectionMap(docRef.collectionName).set(docRef.id, resolved);
          });
        },
        update(docRef: DocRef, patch: Record<string, unknown>) {
          touchedCollections.add(docRef.collectionName);
          ops.push(() => {
            const col = getCollectionMap(docRef.collectionName);
            const existing = col.get(docRef.id);
            if (!existing) return;
            const ts = nextTimestamp();
            const resolvedPatch = cloneAndResolveValue(patch, ts) as Record<string, unknown>;
            col.set(docRef.id, { ...existing, ...resolvedPatch });
          });
        },
        delete(docRef: DocRef) {
          touchedCollections.add(docRef.collectionName);
          ops.push(() => {
            getCollectionMap(docRef.collectionName).delete(docRef.id);
          });
        },
        async commit() {
          for (const apply of ops) {
            apply();
          }
          for (const colName of touchedCollections) {
            notifyCollection(colName);
          }
        },
      };
    },
  };

  return {
    authState,
    setAuthUser(user: InMemoryUser | null) {
      authState.currentUser = user;
    },
    signInAsAdmin() {
      authState.currentUser = {
        uid: adminUid,
        email: 'admin@elevate.co.ug',
      };
    },
    signOutUser() {
      authState.currentUser = null;
    },
    seedPublicInquiry,
    getRawDoc(collectionName: string, id: string): Record<string, unknown> | null {
      const existing = getCollectionMap(collectionName).get(id);
      return existing ? cloneSnapshotData(existing) : null;
    },
    getCollectionDocs(collectionName: string): Array<{ id: string; data: Record<string, unknown> }> {
      return Array.from(getCollectionMap(collectionName).entries()).map(([id, data]) => ({
        id,
        data: cloneSnapshotData(data),
      }));
    },
    advanceTimeMs(ms: number) {
      currentNowMs += ms;
    },
    reset(newNow?: Date) {
      store.clear();
      listeners.clear();
      authState.currentUser = null;
      autoIdSeq = 0;
      currentNowMs = (newNow ?? new Date('2026-11-29T10:00:00.000Z')).getTime();
    },
    firestoreModule,
  };
}
