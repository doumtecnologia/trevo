export const ABAS_VALIDAS = ["rotear", "aprovar", "historico", "consumo", "ajustes"] as const;
export type Aba = (typeof ABAS_VALIDAS)[number];
