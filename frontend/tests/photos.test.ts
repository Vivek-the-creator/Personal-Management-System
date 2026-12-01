import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  detectImageMimeFromBytes,
  formatFileSize,
  MAX_PHOTO_FILE_SIZE_BYTES,
  validatePhotoBinary,
} from "../src/utils/photo.utils";
import { StorageQuotaExceededError } from "../src/db/repositories/photoRepository";
import { buildTimelineGroups, toPhotoAttachmentItem } from "../src/utils/timeline.utils";
import { executeSearchOnDataset } from "../src/db/repositories/searchRepository";
import type { LocalCalendar, LocalNote, LocalPhotoAttachment } from "../src/db";
import { dateKey } from "../src/utils/calendar";

function makeJpegBytes(): Uint8Array {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
}

function makePngBytes(): Uint8Array {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
}

function makeWebpBytes(): Uint8Array {
  // RIFF....WEBP
  return new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
}

function makeHeicBytes(): Uint8Array {
  // ....ftypheic
  return new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]);
}

describe("PHOTO MEMORIES: Validation & Security", () => {
  it("accepts valid JPEG, PNG, and WebP magic bytes", () => {
    assert.equal(detectImageMimeFromBytes(makeJpegBytes()), "image/jpeg");
    assert.equal(detectImageMimeFromBytes(makePngBytes()), "image/png");
    assert.equal(detectImageMimeFromBytes(makeWebpBytes()), "image/webp");

    assert.equal(
      validatePhotoBinary(makeJpegBytes(), "image/jpeg", 1024, "sunset.jpg").valid,
      true
    );
    assert.equal(
      validatePhotoBinary(makePngBytes(), "image/png", 2048, "sketch.png").valid,
      true
    );
    assert.equal(
      validatePhotoBinary(makeWebpBytes(), "image/webp", 512, "trip.webp").valid,
      true
    );
  });

  it("rejects arbitrary disguised files, HEIC, empty files, and oversized files", () => {
    const fakeJpg = new TextEncoder().encode("console.log('not an image');");
    const disguised = validatePhotoBinary(fakeJpg, "image/jpeg", fakeJpg.length, "evil.jpg");
    assert.equal(disguised.valid, false);
    assert.ok(disguised.error?.includes("not a valid JPEG, PNG, or WebP"));

    const heic = validatePhotoBinary(makeHeicBytes(), "image/heic", 4096, "iphone.heic");
    assert.equal(heic.valid, false);
    assert.ok(heic.error?.includes("HEIC"));

    const empty = validatePhotoBinary(makeJpegBytes(), "image/jpeg", 0, "empty.jpg");
    assert.equal(empty.valid, false);

    const oversized = validatePhotoBinary(
      makeJpegBytes(),
      "image/jpeg",
      MAX_PHOTO_FILE_SIZE_BYTES + 1,
      "huge.jpg"
    );
    assert.equal(oversized.valid, false);
    assert.ok(oversized.error?.includes("exceeds the 20 MB"));
  });

  it("formats file sizes and provides explicit StorageQuotaExceededError", () => {
    assert.equal(formatFileSize(500), "500 B");
    assert.equal(formatFileSize(2048), "2 KB");
    assert.equal(formatFileSize(2 * 1024 * 1024), "2.0 MB");

    const err = new StorageQuotaExceededError();
    assert.equal(err.name, "StorageQuotaExceededError");
    assert.ok(err.message.toLowerCase().includes("storage"));
  });
});

describe("PHOTO MEMORIES: Timeline, Calendar Grouping & Search Integration", () => {
  const calPersonal: LocalCalendar = {
    id: "cal-1",
    userId: "user-1",
    name: "Personal",
    emoji: "🏠",
    color: "#7C3AED",
    isDefault: true,
    isVisible: true,
    isArchived: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    localUpdatedAt: "2026-01-01T00:00:00.000Z",
    serverUpdatedAt: null,
    syncStatus: "synced",
    deletedAt: null,
  };

  const noteWithPhotos: LocalNote = {
    id: "note-1",
    userId: "user-1",
    calendarId: "cal-1",
    title: "Beach Walk",
    content: "<p>Evening walk along Marina beach.</p>",
    date: "2026-11-26T12:00:00.000Z",
    createdAt: "2026-11-26T12:00:00.000Z",
    localUpdatedAt: "2026-11-26T12:05:00.000Z",
    serverUpdatedAt: null,
    syncStatus: "pending",
    deletedAt: null,
  };

  const photoOnlyNote: LocalNote = {
    id: "note-2",
    userId: "user-1",
    calendarId: "cal-1",
    title: undefined,
    content: "",
    date: "2026-11-26T12:00:00.000Z",
    createdAt: "2026-11-26T14:00:00.000Z",
    localUpdatedAt: "2026-11-26T14:00:00.000Z",
    serverUpdatedAt: null,
    syncStatus: "synced",
    deletedAt: null,
  };

  const textOnlyNote: LocalNote = {
    id: "note-3",
    userId: "user-1",
    calendarId: "cal-1",
    title: "Grocery List",
    content: "<p>Milk and coffee beans</p>",
    date: "2026-11-25T12:00:00.000Z",
    createdAt: "2026-11-25T12:00:00.000Z",
    localUpdatedAt: "2026-11-25T12:00:00.000Z",
    serverUpdatedAt: null,
    syncStatus: "synced",
    deletedAt: null,
  };

  const photos: LocalPhotoAttachment[] = [
    {
      id: "photo-2",
      userId: "user-1",
      noteId: "note-1",
      date: "2026-11-26T12:00:00.000Z",
      originalFileName: "waves.jpg",
      mimeType: "image/jpeg",
      fileSize: 120000,
      width: 1600,
      height: 1200,
      caption: "Golden hour waves",
      sortOrder: 1,
      remoteStorageKey: null,
      uploadStatus: "pending",
      createdAt: "2026-11-26T12:02:00.000Z",
      localUpdatedAt: "2026-11-26T12:02:00.000Z",
      serverUpdatedAt: null,
      syncStatus: "pending",
      deletedAt: null,
    },
    {
      id: "photo-1",
      userId: "user-1",
      noteId: "note-1",
      date: "2026-11-26T12:00:00.000Z",
      originalFileName: "sunset.jpg",
      mimeType: "image/jpeg",
      fileSize: 140000,
      width: 1600,
      height: 1200,
      caption: "Sunset sky",
      sortOrder: 0,
      remoteStorageKey: "user-1/photo-1/original.jpg",
      uploadStatus: "synced",
      createdAt: "2026-11-26T12:01:00.000Z",
      localUpdatedAt: "2026-11-26T12:01:00.000Z",
      serverUpdatedAt: "2026-11-26T12:01:30.000Z",
      syncStatus: "synced",
      deletedAt: null,
    },
    {
      id: "photo-3",
      userId: "user-1",
      noteId: "note-2",
      date: "2026-11-26T12:00:00.000Z",
      originalFileName: "coffee.webp",
      mimeType: "image/webp",
      fileSize: 85000,
      width: 1200,
      height: 1200,
      sortOrder: 0,
      remoteStorageKey: null,
      uploadStatus: "local-only",
      createdAt: "2026-11-26T14:00:00.000Z",
      localUpdatedAt: "2026-11-26T14:00:00.000Z",
      serverUpdatedAt: null,
      syncStatus: "pending",
      deletedAt: null,
    },
    {
      id: "photo-deleted",
      userId: "user-1",
      noteId: "note-1",
      date: "2026-11-26T12:00:00.000Z",
      originalFileName: "deleted.jpg",
      mimeType: "image/jpeg",
      fileSize: 50000,
      width: 800,
      height: 600,
      sortOrder: 2,
      remoteStorageKey: null,
      uploadStatus: "synced",
      createdAt: "2026-11-26T12:03:00.000Z",
      localUpdatedAt: "2026-11-26T12:04:00.000Z",
      serverUpdatedAt: null,
      syncStatus: "pending",
      deletedAt: "2026-11-26T12:04:00.000Z",
    },
  ];

  it("attaches sorted non-deleted photos to timeline note entries without duplicating notes", () => {
    const sortedInput = [...photos].sort((a, b) => a.sortOrder - b.sortOrder);
    const groups = buildTimelineGroups({
      events: [],
      notes: [noteWithPhotos, photoOnlyNote],
      photos: sortedInput,
      calendars: [calPersonal],
      typeFilter: "notes",
      timeHorizon: "all",
    });

    assert.equal(groups.length, 1);
    const nov26 = groups[0].monthGroups[0].dateGroups[0];
    assert.equal(nov26.dateKey, "2026-11-26");
    assert.equal(nov26.entries.length, 2);

    const beachEntry = nov26.entries.find((e) => e.id === "note-1");
    assert.ok(beachEntry && beachEntry.type === "note");
    assert.equal(beachEntry.photos?.length, 2);
    assert.equal(beachEntry.photos?.[0].id, "photo-1");
    assert.equal(beachEntry.photos?.[1].id, "photo-2");

    const photoOnlyEntry = nov26.entries.find((e) => e.id === "note-2");
    assert.ok(photoOnlyEntry && photoOnlyEntry.type === "note");
    assert.equal(photoOnlyEntry.photos?.length, 1);
    assert.equal(photoOnlyEntry.photos?.[0].id, "photo-3");
  });

  it("supports Global Search photo filtering and caption matching", () => {
    const dataset = {
      events: [],
      notes: [noteWithPhotos, photoOnlyNote, textOnlyNote],
      photos,
      calendars: [calPersonal],
      festivals: [],
    };

    const withPhotosRes = executeSearchOnDataset(dataset, {
      query: "",
      category: "all",
      timeHorizon: "all",
      calendarId: null,
      hasPhotosOnly: true,
    });

    assert.equal(withPhotosRes.totalNotes, 2);
    assert.ok(withPhotosRes.notes.every((n) => (n.photoCount ?? 0) > 0));
    assert.equal(withPhotosRes.notes.some((n) => n.id === "note-3"), false);

    const captionMatch = executeSearchOnDataset(dataset, {
      query: "Golden hour waves",
      category: "notes",
      timeHorizon: "all",
      calendarId: null,
    });
    assert.equal(captionMatch.totalNotes, 1);
    assert.equal(captionMatch.notes[0].id, "note-1");
    assert.equal(captionMatch.notes[0].photoCount, 2);
  });

  it("maps LocalPhotoAttachment to PhotoAttachmentItem and groups by calendar dateKey", () => {
    const items = photos.filter((p) => !p.deletedAt).map(toPhotoAttachmentItem);
    const byDate: Record<string, typeof items> = {};
    for (const item of items) {
      const k = dateKey(new Date(item.date));
      if (!byDate[k]) byDate[k] = [];
      byDate[k].push(item);
    }

    assert.equal(byDate["2026-11-26"].length, 3);
    assert.equal(byDate["2026-11-26"][0].uploadStatus, "pending");
  });
});
