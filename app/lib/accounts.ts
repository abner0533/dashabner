export type Platform = "meta" | "google";

export type ConfiguredAccount = {
  platform: Platform;
  id: string;
  label: string;
};

function runtimeEnv(key: string) {
  return process.env[key];
}

// Aceita "Bluma:act_123,Outra:act_456" ou apenas "act_123,act_456".
function parseAccountList(value: string | undefined, platform: Platform): ConfiguredAccount[] {
  if (!value) return [];
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const separator = entry.lastIndexOf(":");
      const label = separator > 0 ? entry.slice(0, separator).trim() : "";
      const rawId = (separator > 0 ? entry.slice(separator + 1) : entry).trim();
      const id =
        platform === "meta" ? rawId.replace(/^act_/, "") : rawId.replace(/-/g, "");
      return { platform, id, label: label || rawId };
    })
    .filter((account) => account.id && !/INSIRA/i.test(account.id));
}

export function metaAccounts() {
  return parseAccountList(runtimeEnv("META_AD_ACCOUNT_IDS"), "meta");
}

export function googleAccounts() {
  return parseAccountList(runtimeEnv("GOOGLE_ADS_CUSTOMER_IDS"), "google");
}

export function listAccounts() {
  return [...metaAccounts(), ...googleAccounts()];
}
