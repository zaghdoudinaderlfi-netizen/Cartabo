import { z } from "zod";

export const schema = z.object({}).strict();
export type PropsSeparateur = z.infer<typeof schema>;

export const defaut = (): PropsSeparateur => ({});
