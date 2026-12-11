"use strict";

/**
 * Design tokens. One source of truth: the same values feed CSS custom properties (set on the app root)
 * and the chart palettes, so switching theme / accent / density updates every component consistently.
 */

export type ThemeName = "dark" | "light";
export type AccentName = "gold" | "teal" | "blue" | "violet";
export interface Tokens { [k: string]: string }

const BASE: Record<ThemeName, Tokens> = {
    dark: {
        bg: "#101516", bg2: "#0B0F10", panel: "#151B1C", panel2: "#1B2324", panel3: "#263031", line: "rgba(206,226,221,0.10)", line2: "rgba(206,226,221,0.19)",
        text: "#E9EEEC", soft: "#B3BFBC", muted: "#84928E", good: "#4FB287", warn: "#E3843F", bad: "#EA5B60", info: "#6AA6DE", teal: "#2FAE93", violet: "#A093E0",
        onAccent: "#14120B", shadow: "0 12px 32px rgba(0,0,0,0.42)", glass: "#1B2324", grid: "rgba(206,226,221,0.08)"
    },
    light: {
        bg: "#F5F7F6", bg2: "#EAEEEC", panel: "#FDFDFC", panel2: "#F0F3F2", panel3: "#E0E6E4", line: "rgba(22,38,35,0.11)", line2: "rgba(22,38,35,0.22)",
        text: "#14201E", soft: "#3E4E4B", muted: "#5F6E6A", good: "#187A4E", warn: "#AE500A", bad: "#B7262F", info: "#22649C", teal: "#0A7D68", violet: "#6A4DB4",
        onAccent: "#FFFFFF", shadow: "0 10px 28px rgba(22,38,35,0.16)", glass: "#FDFDFC", grid: "rgba(22,38,35,0.08)"
    }
};
const ACCENTS: Record<AccentName, Record<ThemeName, [string, string]>> = {
    gold: { dark: ["#D09A38", "#E0AE54"], light: ["#8C6100", "#734F00"] },
    teal: { dark: ["#2FAE93", "#4CC4AA"], light: ["#0A7D68", "#086553"] },
    blue: { dark: ["#5C9BE0", "#7FB2EA"], light: ["#2566B8", "#1C5196"] },
    violet: { dark: ["#A093E0", "#B7ACEB"], light: ["#6A4DB4", "#553B98"] }
};
/**
 * Categorical chart colours in a fixed order, checked per theme for colour-blind separation and contrast on the panel
 * colour. The first one follows the accent the user picked; the others keep their order.
 */
const SERIES: Record<ThemeName, Array<[AccentName | "", string]>> = {
    dark: [["gold", "#C9922B"], ["blue", "#3E86D6"], ["teal", "#1FA287"], ["violet", "#8B78D6"], ["", "#CF5D8A"], ["", "#7F9C3A"]],
    light: [["gold", "#946600"], ["blue", "#2566B8"], ["teal", "#0A8A72"], ["violet", "#7A55C7"], ["", "#B33F78"], ["", "#5F7D1E"]]
};

export function tokens(theme: ThemeName, accent: AccentName): Tokens {
    const [a, a2] = ACCENTS[accent][theme];
    const first = SERIES[theme].filter(x => x[0] === accent), rest = SERIES[theme].filter(x => x[0] !== accent);
    const series = [...first, ...rest].map(x => x[1]);
    return { ...BASE[theme], accent: a, accent2: a2, series: series.join(",") };
}

/** Writes the tokens as --mc-* custom properties on the root element. */
export function applyTokens(el: HTMLElement, t: Tokens, density: "comfortable" | "compact", fontScale: number): void {
    Object.keys(t).filter(k => k !== "series").forEach(k => el.style.setProperty(`--mc-${k}`, t[k]));
    const compact = density === "compact";
    el.style.setProperty("--mc-gap", compact ? "10px" : "16px");
    el.style.setProperty("--mc-pad", compact ? "10px" : "16px");
    el.style.setProperty("--mc-row", compact ? "5px" : "9px");
    el.style.setProperty("--mc-fs", `${13 * fontScale}px`);
}

/** Chart series palette derived from the accent (data colours stay distinct and readable in both themes). */
export function palette(t: Tokens): string[] {
    return [...t.series.split(","), t.muted];
}

export const SEVERITY_COLOR = (t: Tokens, s: string): string => ({ "Critique": t.bad, "Élevée": t.warn, "Avertissement": t.warn, "Moyenne": t.info, "Faible": t.muted, Info: t.muted } as Record<string, string>)[s] ?? t.muted;
export const STATUS_TONE: Record<string, "good" | "warn" | "bad" | "info" | "muted"> = {
    "Terminé": "good", "Résolu": "good", "Clôturé": "muted", "Approuvé": "good", "Mis en œuvre": "good", "Atteint": "good", "Payé": "good", "Actif": "good", Healthy: "good", "Examiné": "good", "Corrigé": "good", "Connecté (démo)": "good",
    "En cours": "info", "En traitement": "info", "En investigation": "info", "En mesure": "info", "En atténuation": "info", "Planifié": "info", "En bonne voie": "info", "En revue": "info", "Pris en compte": "info", "Reprogrammé": "info",
    "En attente": "warn", "Informations requises": "warn", "Proposé": "warn", "Non démarré": "muted", "À planifier": "muted", "À faire": "muted", "Nouveau": "warn", "Ouvert": "warn", Watch: "warn", "En attente de revue": "warn", "Partiel": "warn", "En pause": "warn", "Non examiné": "warn", "Accepté": "muted",
    "Bloqué": "bad", "À risque": "bad", "Annulé": "bad", "Rejeté": "bad", "En retard": "bad", "Critique": "bad", "Hors trajectoire": "bad", "Retourné": "bad", "Perdu": "bad", "Signalé": "bad", "Escaladé": "bad", "Remboursé": "muted"
};
