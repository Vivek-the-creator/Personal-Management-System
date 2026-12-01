import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const FRONTEND_DIR = path.resolve(import.meta.dirname, "..");
const PUBLIC_DIR = path.join(FRONTEND_DIR, "public");

describe("PWA Manifest, Icons & Service Worker Verification", () => {
  it("provides a valid Web App Manifest with standalone display and required icons", () => {
    const manifestPath = path.join(PUBLIC_DIR, "manifest.json");
    assert.equal(fs.existsSync(manifestPath), true, "manifest.json must exist");

    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      name: string;
      short_name: string;
      start_url: string;
      display: string;
      theme_color: string;
      background_color: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
    };

    assert.equal(manifest.name, "Doodo");
    assert.equal(manifest.short_name, "Doodo");
    assert.equal(manifest.start_url, "/calendar");
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.theme_color, "#172B55");
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4);

    for (const icon of manifest.icons) {
      const iconFile = path.join(PUBLIC_DIR, icon.src.replace(/^\//, ""));
      assert.equal(fs.existsSync(iconFile), true, `Missing icon asset: ${icon.src}`);
    }
  });

  it("includes required Apple touch icon, favicon, and notification badge assets", () => {
    for (const asset of ["apple-touch-icon.png", "badge-96.png", "favicon-32x32.png"]) {
      assert.equal(fs.existsSync(path.join(PUBLIC_DIR, asset)), true, `Missing ${asset}`);
    }
  });

  it("links manifest and iOS PWA meta tags from index.html", () => {
    const html = fs.readFileSync(path.join(FRONTEND_DIR, "index.html"), "utf8");
    assert.match(html, /rel="manifest"\s+href="\/manifest\.json"/);
    assert.match(html, /rel="apple-touch-icon"/);
    assert.match(html, /name="apple-mobile-web-app-capable"\s+content="yes"/);
    assert.match(html, /name="theme-color"\s+content="#172B55"/);
  });

  it("configures Service Worker with safe update handling, API cache exclusion, and push handlers", () => {
    const sw = fs.readFileSync(path.join(PUBLIC_DIR, "sw.js"), "utf8");
    assert.match(sw, /SKIP_WAITING/);
    assert.match(sw, /pathname\.startsWith\(["']\/api\/["']\)/);
    assert.match(sw, /addEventListener\(["']push["']/);
    assert.match(sw, /addEventListener\(["']notificationclick["']/);
    assert.match(sw, /showNotification/);
  });
});
