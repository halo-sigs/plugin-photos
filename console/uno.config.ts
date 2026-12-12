import presetHaloDesignTokens from "@halo-dev/design-tokens/unocss";
import { defineConfig, presetWind4, transformerCompileClass } from "unocss";

const haloDesignTokens = {
  ...presetHaloDesignTokens({ preset: "wind4" }),
  preflights: [],
};

const wind4 = presetWind4({
  dark: {
    dark: '[data-theme="dark"]',
  },
  preflights: {
    reset: false,
  },
  variablePrefix: "plugin-photos-",
});

// Vue scoped mode also scopes theme preflights, which breaks their :root
// selector. Scope the variables to the component subtree instead.
for (const preflight of wind4.preflights ?? []) {
  if (preflight.layer !== "theme" || !preflight.getCSS) {
    continue;
  }

  const getCSS = preflight.getCSS;
  preflight.getCSS = (context) => getCSS(context)?.replaceAll(":root, :host", "*");
}

export default defineConfig({
  presets: [wind4, haloDesignTokens],
  outputToCssLayers: {
    cssLayerName: (layer) =>
      layer === "default" ? "halo-plugins.plugin-photos.utilities" : `halo-plugins.plugin-photos.${layer}`,
  },
  transformers: [transformerCompileClass()],
});
