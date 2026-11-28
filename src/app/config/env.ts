export type DeploymentMode = "Cloud" | "SelfHosted";

// The former build-time feature toggles (VITE_FEATURE_TABLE_MERGE, VITE_SCALE_SIMULATOR_ENABLED, VITE_SCALE_BRIDGE_ENABLED,
// VITE_PRODUCT_IMAGE_UPLOAD) are runtime feature flags now (Platform -> Features, GET /api/me/features): pos.tableMerge,
// pos.scaleSimulator, pos.scaleBridge and catalog.productImageUpload, evaluated on the server together with this host's configuration
// (the scale bridge needs a self-hosted install, image upload needs the product image store).
type AppEnv = {
  apiBaseUrl: string;
  deploymentMode: DeploymentMode;
  // A value, not a toggle -- read by scaleBridgeApi.ts only, and only while the pos.scaleBridge flag is on.
  scaleBridge: {
    // Matches ScaleBridgeOptions.Port's own default in EdgeAgentOptions.cs (Phase F.3) --
    // override with VITE_SCALE_BRIDGE_URL if a deployment's Edge Agent is configured with a
    // different port.
    baseUrl: string;
  };
};

function requireEnv(name: keyof ImportMetaEnv): string {
  const value = import.meta.env[name];

  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

// Unlike apiBaseUrl, this is optional: an unset/unrecognized value keeps every existing
// (Cloud) deployment working with zero configuration changes, matching the backend's own
// DeploymentMode default.
function readDeploymentMode(): DeploymentMode {
  const value = import.meta.env.VITE_DEPLOYMENT_MODE;
  return value?.trim() === "SelfHosted" ? "SelfHosted" : "Cloud";
}

const deploymentMode = readDeploymentMode();

export const env: AppEnv = {
  apiBaseUrl: requireEnv("VITE_API_BASE_URL").replace(/\/+$/, ""),
  deploymentMode,
  scaleBridge: {
    baseUrl: (import.meta.env.VITE_SCALE_BRIDGE_URL || "http://127.0.0.1:47811").replace(/\/+$/, ""),
  },
};
