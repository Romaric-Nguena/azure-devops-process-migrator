const secrets = new Set<string>();

export function registerSecret(value: unknown): void {
    if (typeof value !== "string" || value.length === 0) return;
    secrets.add(value);
    secrets.add(Buffer.from(`PAT:${value}`).toString("base64"));
    secrets.add(Buffer.from(`:${value}`).toString("base64"));
    try { secrets.add(encodeURIComponent(value)); } catch { /* Invalid input is rejected during validation. */ }
}

export function resetLogSecrets(): void { secrets.clear(); }

export function registerCommandLineSecrets(argv: string[]): void {
    for (let index = 0; index < argv.length; index++) {
        if (["-s", "-t", "--source-token", "--target-token"].includes(argv[index])) registerSecret(argv[index + 1]);
        const match = /^(?:--source-token|--target-token)=(.*)$/.exec(argv[index]);
        if (match) registerSecret(match[1]);
    }
}

export function redactSensitiveText(message: string): string {
    let safe = message;
    for (const secret of [...secrets].sort((a, b) => b.length - a.length))
        safe = safe.split(secret).join("[REDACTED]");
    safe = safe.replace(/(authorization["']?\s*[:=]\s*["']?(?:Basic|Bearer)\s+)[A-Za-z0-9._~+\/-]+=*/gi, "$1[REDACTED]");
    safe = safe.replace(/([?&](?:access_token|token|key|pat|sig|client_secret)=)[^&#\s"']+/gi, "$1[REDACTED]");
    return safe.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,
        character => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

/** PATs are sent only to Azure DevOps Services, never arbitrary HTTPS hosts. */
export function normalizeOrganizationUrl(value: unknown): string | undefined {
    if (typeof value !== "string" || /[\\\u0000-\u0020]/.test(value)) return undefined;
    try {
        const parsed = new URL(value);
        if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash || parsed.port)
            return undefined;
        const organization = "[a-z0-9][a-z0-9-]{0,49}";
        const cloud = parsed.hostname === "dev.azure.com"
            && new RegExp(`^/${organization}/?$`, "i").test(parsed.pathname);
        const legacy = new RegExp(`^${organization}\\.visualstudio\\.com$`, "i").test(parsed.hostname)
            && (parsed.pathname === "/" || parsed.pathname === "");
        return cloud || legacy ? parsed.toString().replace(/\/$/, "") : undefined;
    } catch { return undefined; }
}
