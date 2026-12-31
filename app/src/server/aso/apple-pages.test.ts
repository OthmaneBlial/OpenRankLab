import { expect, it } from "vitest";
import { pageData, product } from "./apple-pages.mjs";

it("maps a storefront page when Apple limits the public lookup endpoint", () => {
  const page = {
    lockup: {
      adamId: "284882215",
      title: "Facebook",
      icon: { template: "https://image.mzstatic.com/{w}x{h}{c}.{f}" },
      offerDisplayProperties: { isFree: true },
    },
    developerAction: { title: "Example" },
    shelfMapping: {
      description: { items: [{ paragraph: { text: "Store description" } }] },
      productRatings: {
        items: [
          {
            ratingAverage: 4.5,
            totalNumberOfRatings: 10,
            ratingCounts: [7, 1, 1, 1, 0],
          },
        ],
      },
      similarItems: {
        items: [
          {
            adamId: "12",
            title: "Related",
            ratingCount: "10K",
            icon: { template: "https://example.com/image" },
          },
        ],
      },
      product_media_phone_: {
        items: [
          {
            screenshot: {
              width: 100,
              height: 200,
              template: "https://image.mzstatic.com/{w}x{h}{c}.{f}",
            },
          },
        ],
      },
    },
  };
  const html = `<script type="application/json" id="serialized-server-data">${JSON.stringify({ data: [{ data: page }] })}</script>`;
  const app = product(pageData(html), "284882215", "us");
  expect(app).toMatchObject({
    title: "Facebook",
    description: "Store description",
    score: 4.5,
    reviews: 10,
    histogram: { 5: 7, 1: 0 },
    free: true,
    developer: "Example",
    icon: "https://image.mzstatic.com/256x256bb.webp",
    screenshots: ["https://image.mzstatic.com/640x1280bb.webp"],
    similar: [{ id: "12", icon: null, reviews: 10000 }],
  });
  expect(() => product(page, "12", "us")).toThrow("not found");
  expect(() => {
    pageData("unrelated page");
  }).toThrow("Missing");
});
