import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Homescreen from "../src/pages/Homescreen";

// The homepage stats load from live Firebase, so swap them for an empty stand-in.
vi.mock("../src/components/FetchItems", () => ({ default: () => null }));

// Draws the homescreen once and pulls out each <img> tag's attributes.
function renderImages() {
  const html = renderToStaticMarkup(createElement(Homescreen));
  return [...html.matchAll(/<img ([^>]*?)\/?>/g)].map(([, attrs]) => ({
    src: attrs.match(/src="([^"]*)"/)?.[1],
    alt: attrs.match(/alt="([^"]*)"/)?.[1]?.replace(/&#x27;/g, "'"),
    style: attrs.match(/style="([^"]*)"/)?.[1],
  }));
}

describe("Homescreen instructions", () => {
  it("shows all 5 instruction images", () => {
    expect(renderImages()).toHaveLength(5);
  });

  it("shows the images in order, step 1 to 5", () => {
    const sources = renderImages().map((img) => img.src);

    sources.forEach((src, i) => expect(src).toContain(`instructions${i + 1}`));
  });

  it("gives only the first image alt text", () => {
    const alts = renderImages().map((img) => img.alt);

    expect(alts).toEqual(["How to use R'Lost", "", "", "", ""]);
  });

  it("makes each image grow from its own spot, left to right", () => {
    const origins = renderImages().map((img) =>
      parseFloat(img.style!.match(/transform-origin:\s*([\d.]+)%/)![1]),
    );

    [1, 2, 3, 4, 5].forEach((step, i) => expect(origins[i]).toBeCloseTo((step * 100) / 6));
  });
});
