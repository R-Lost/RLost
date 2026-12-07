import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import SubNavBar from "../src/components/SubNavBar";
import styles from "../src/components/SubNavBar.module.css";

// Draws the sub navbar once as if the user were on the given page.
function renderOn(path: string) {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(SubNavBar)),
  );
}

// The classes on the box that holds the info text (the one that slides open/closed).
function infoTextClasses(path: string) {
  const classes = renderOn(path).match(/<div class="([^"]*)"><div><p/)![1];
  return classes.split(" ");
}

describe("SubNavBar info text", () => {
  // Guard: if the class names were empty, the open/closed checks below would pass no matter what.
  it("has real class names to check against", () => {
    expect(styles.infoText).toBeTruthy();
    expect(styles.open).toBeTruthy();
    expect(styles.open).not.toBe(styles.infoText);
  });

  it("is open on the homepage", () => {
    expect(infoTextClasses("/")).toEqual([styles.infoText, styles.open]);
  });

  it.each(["/profile", "/found/report", "/search"])("is closed on %s", (path) => {
    expect(infoTextClasses(path)).toEqual([styles.infoText]);
  });

  it("stays on every page so it can slide open and closed", () => {
    const html = renderOn("/profile");

    expect(html).toContain("University of California, Riverside&#x27;s Lost &amp; Found");
    expect(html).toContain("Did you find or lose something on campus?");
  });
});

describe("SubNavBar buttons", () => {
  it("links the report button to the found-item report page", () => {
    expect(renderOn("/")).toContain('href="/found/report"');
    expect(renderOn("/")).toContain("Report a Found Item");
  });

  it("shows the search bar", () => {
    const html = renderOn("/");

    expect(html).toContain('name="q"');
    expect(html).toContain("Search with AI");
  });
});
