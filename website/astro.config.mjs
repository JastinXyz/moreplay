// @ts-check
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLlmsTxt from "starlight-llms-txt";

// GitHub Pages serves it on the custom domain in public/CNAME (change both together). Links inside
// pages are relative, so a base path (a plain github.io/moreplay site) would work too.
export default defineConfig({
  site: "https://moreplay.jstnlt.id",
  integrations: [
    starlight({
      title: "moreplay",
      description:
        "Let an AI assistant use your Android phone, then replay what it did without the AI.",
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/JastinXyz/moreplay" }],
      editLink: { baseUrl: "https://github.com/JastinXyz/moreplay/edit/main/website/" },
      customCss: ["./src/styles/theme.css"],
      components: { Hero: "./src/components/Hero.astro" },
      head: [
        { tag: "link", attrs: { rel: "preconnect", href: "https://fonts.googleapis.com" } },
        { tag: "link", attrs: { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: true } },
        {
          tag: "link",
          attrs: {
            rel: "stylesheet",
            href: "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap",
          },
        },
      ],
      expressiveCode: {
        themes: ["github-dark-default", "github-light-default"],
        defaultProps: { frame: "none" },
        styleOverrides: {
          borderRadius: "10px",
          borderColor: "var(--sl-color-hairline-light)",
          codeFontFamily: "var(--sl-font-mono)",
          codeFontSize: "0.85rem",
          codeBackground: "var(--sl-color-gray-6)",
          frames: { frameBoxShadowCssValue: "none" },
        },
      },
      lastUpdated: true,
      plugins: [
        starlightLlmsTxt({
          projectName: "moreplay",
          description:
            "moreplay is an MCP server that lets AI assistants drive an Android phone over adb, and replays recorded flows without a model.",
        }),
      ],
      sidebar: [
        {
          label: "Get started",
          items: [
            { label: "Overview", link: "/" },
            "install",
            "connect",
            "how-fast",
          ],
        },
        { label: "Guides", items: [{ autogenerate: { directory: "guides" } }] },
        {
          label: "Reference",
          items: ["reference/steps", "reference/selectors", "reference/flows", "reference/cli"],
        },
      ],
    }),
  ],
});
