import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { sitemapStaticPaths, sitemapXML } from "@/lib/sitemap";

describe("Public sitemap", () => {
  it("lists public pages and excludes administration including opted-in descendants", () => {
    const root = createRootRoute({ staticData: { sitemap: false } });
    const home = createRoute({ getParentRoute: () => root, path: "/", staticData: { sitemap: true } });
    const planner = createRoute({ getParentRoute: () => root, path: "/planejador", staticData: { sitemap: true } });
    const admin = createRoute({ getParentRoute: () => root, path: "/admin", staticData: { sitemap: "exclude-subtree" } });
    const contacts = createRoute({ getParentRoute: () => admin, path: "/contatos", staticData: { sitemap: true } });
    const sitemap = createRoute({ getParentRoute: () => root, path: "/sitemap.xml", staticData: { sitemap: false } });
    const router = createRouter({ routeTree: root.addChildren([home, planner, admin.addChildren([contacts]), sitemap]) });

    expect(sitemapStaticPaths(router)).toEqual(["/", "/planejador"]);
  });

  it("uses the public domain and omits dates without page-specific timestamps", () => {
    const xml = sitemapXML("https://jornadai.moura.app.br", [{ path: "/" }, { path: "/planejador" }]);
    expect(xml).toContain("<loc>https://jornadai.moura.app.br/</loc>");
    expect(xml).toContain("<loc>https://jornadai.moura.app.br/planejador</loc>");
    expect(xml).not.toContain("<lastmod>");
  });
});