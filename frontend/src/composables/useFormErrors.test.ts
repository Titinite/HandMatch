import { describe, expect, it } from "vitest";

import { ApiError } from "@/services/api";

import { useFormErrors } from "./useFormErrors";

describe("useFormErrors", () => {
  it("répartit les erreurs de validation de l'API par champ", () => {
    const { fieldErrors, handleApiError } = useFormErrors();

    handleApiError(
      new ApiError(400, "VALIDATION_ERROR", "Données invalides", [
        { field: "password", message: "Trop court" },
      ]),
    );

    expect(fieldErrors.value).toEqual({ password: "Trop court" });
  });

  it("rattache un email déjà utilisé au champ email", () => {
    const { fieldErrors, handleApiError } = useFormErrors();

    handleApiError(new ApiError(409, "EMAIL_ALREADY_USED", "Un compte existe déjà avec cet email"));

    expect(fieldErrors.value.email).toBe("Un compte existe déjà avec cet email");
  });

  it("affiche un message dédié quand le serveur est injoignable", () => {
    const { formError, handleApiError } = useFormErrors();

    handleApiError(new ApiError(0, "NETWORK_ERROR", "Injoignable"));

    expect(formError.value).toContain("Impossible de joindre le serveur");
  });

  it("réinitialise les erreurs", () => {
    const { fieldErrors, formError, reset, setFieldError } = useFormErrors();
    setFieldError("email", "Erreur");
    formError.value = "Erreur";

    reset();

    expect(fieldErrors.value).toEqual({});
    expect(formError.value).toBe("");
  });
});
