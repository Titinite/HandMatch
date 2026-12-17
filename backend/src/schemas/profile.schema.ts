import { z } from "zod";

import { isPlausibleBirthDate } from "../domain/age.js";

/** Date de naissance : réelle, passée, au plus 100 ans. Valide aussi côté serveur ce que le formulaire annonce. */
export const dateOfBirthSchema = z.iso.date().refine((date) => isPlausibleBirthDate(date), {
  message: "Date de naissance invalide",
});
