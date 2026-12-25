/** Small builders shared by the registry files. Everything they make starts `unverified`. */
import type { FieldDef, FieldKind, ParentLink } from "./types.js";

/** Field taken from the official spec, not yet observed live. */
export const spec = (kind: FieldKind, extra: Partial<FieldDef> = {}): FieldDef => ({
  kind,
  status: "unverified",
  source: "spec",
  ...extra,
});

/** Field known from project notes (CLAUDE.md quirks or the owner's reads), not yet observed by the harness. */
export const notes = (kind: FieldKind, note: string, extra: Partial<FieldDef> = {}): FieldDef => ({
  kind,
  status: "unverified",
  source: "notes",
  note,
  ...extra,
});

/** Field name seen in a live response (stage B write run) whose kind is not confirmed by a value. */
export const probe = (kind: FieldKind, extra: Partial<FieldDef> = {}): FieldDef => ({
  kind,
  status: "unverified",
  source: "probe",
  kindConfirmed: false,
  ...extra,
});

export const bb = (extra: Partial<FieldDef> = {}) => spec("string", { bbcode: true, ...extra });

/**
 * A field World Anvil returns but ignores when it is sent (seen in live use):
 * read-only, never set by a create default, and a write that gives it is
 * refused with the reason instead of being dropped silently.
 */
export const ignoredWhenSent = (kind: FieldKind, where: string): FieldDef =>
  spec(kind, {
    writable: false,
    writeRefusal: `World Anvil returns it but does not store the value sent (${where}); change it on the site.`,
    note: `Read only: World Anvil returns it but ignores the value sent (${where}).`,
  });

/**
 * A field that comes back empty on every real element read so far, and that
 * no live write has shown to be stored: read-only like ignoredWhenSent, with a
 * reason that says only what is known.
 */
export const neverConfirmedStored = (kind: FieldKind, what: string): FieldDef =>
  spec(kind, {
    writable: false,
    writeRefusal: `it comes back empty on every real ${what} read so far, and no live write has shown that World Anvil stores it; change it on the site.`,
    note: `Read only: empty on every real ${what} read so far (E1 coverage run), never confirmed by a write.`,
  });

/** Why a field seen only in read responses is refused on write. */
export const NOT_YET_WRITABLE =
  "it has only been seen in read responses (live runs); it becomes writable only on a real need, once a live write test confirms that World Anvil stores it.";

/**
 * Field name seen in a real read response (E1 live runs), not in the spec:
 * kind inferred from the name, unverified, and read-only (a write that gives
 * it is refused). Making one writable is done field by field, on a real need,
 * with a live write test each time.
 */
export const seen = (kind: FieldKind, extra: Partial<FieldDef> = {}): FieldDef =>
  probe(kind, {
    writable: false,
    writeRefusal: NOT_YET_WRITABLE,
    note: "Seen in a real response (E1 live runs); kind inferred from the name. Read-only until a live write confirms it.",
    ...extra,
  });

/** An author that can be changed (stage K live runs); write/author.ts checks who it may be. */
export const settableAuthor = (): FieldDef =>
  spec("ref", {
    refType: "user",
    note: "The world's owner or one of its co-authors, by username or user ID. World Anvil accepts any user, so this server checks it.",
  });

/** An author this server does not change, with the reason (stage K). */
const lockedAuthor = (reason: string): FieldDef =>
  spec("ref", {
    refType: "user",
    writable: false,
    writeRefusal: `${reason} Change it on the site.`,
    note: `Read only: ${reason}`,
  });

/** Types that World Anvil closes to the world's owner once they have another author. */
export const lockingAuthor = (what: string): FieldDef =>
  lockedAuthor(
    `once a ${what} has another author, World Anvil's API refuses the world's owner any access to it: it can no longer be read, changed, given back or deleted (seen live, stage K).`,
  );

export const untestedAuthor = (): FieldDef =>
  lockedAuthor(
    "no live test has changed this type's author, and some types lock the world's owner out once they have another author.",
  );

/** Computed by World Anvil: never sent. */
export const ro = (kind: FieldKind, extra: Partial<FieldDef> = {}) =>
  spec(kind, { writable: false, ...extra });

export const ref = (refType: string | undefined, extra: Partial<FieldDef> = {}) =>
  spec("ref", { ...(refType ? { refType } : {}), ...extra });

export const refs = (refType: string | undefined, extra: Partial<FieldDef> = {}) =>
  spec("refs", { ...(refType ? { refType } : {}), ...extra });

/** Fields every element shares (spec "Ref" schemas). */
export const COMMON: Record<string, FieldDef> = {
  id: spec("string", { writable: false }),
  title: spec("string"),
  slug: spec("string", { writable: false }),
  state: spec("string", { note: "public or private" }),
  isWip: spec("boolean"),
  isDraft: spec("boolean"),
  entityClass: spec("string", { writable: false }),
  icon: spec("string"),
  url: spec("string", { writable: false }),
  subscribergroups: spec("refs", { refType: "subscribergroup" }),
  folderId: spec("string"),
  tags: spec("string", { note: "comma-separated" }),
  updateDate: spec("date", { writable: false }),
  creationDate: spec("date", { writable: false }),
  isEditable: spec("boolean", { writable: false }),
};

/** Common fields minus some that a type does not really have (observed live). */
export const without = (
  fields: Record<string, FieldDef>,
  ...names: string[]
): Record<string, FieldDef> =>
  Object.fromEntries(Object.entries(fields).filter(([k]) => !names.includes(k)));

export const worldRef = (granularity: string) =>
  ({ field: "world", granularity, status: "unverified" }) as const;

export const parent = (field: string, type: string, granularity: string): ParentLink => ({
  field,
  type,
  granularity,
  status: "unverified",
});
