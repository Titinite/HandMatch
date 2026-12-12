import { computed, ref } from "vue";

import { ApiError } from "@/services/api";

interface FieldIssue {
  field: string;
  message: string;
}

function isFieldIssue(value: unknown): value is FieldIssue {
  return (
    typeof value === "object" &&
    value !== null &&
    "field" in value &&
    "message" in value &&
    typeof value.field === "string" &&
    typeof value.message === "string"
  );
}

/** Gère les erreurs d'un formulaire : par champ et globale, y compris celles renvoyées par l'API. */
export function useFormErrors() {
  const fieldErrors = ref<Record<string, string>>({});
  const formError = ref("");
  const hasFieldErrors = computed(() => Object.keys(fieldErrors.value).length > 0);

  function reset(): void {
    fieldErrors.value = {};
    formError.value = "";
  }

  function setFieldError(field: string, message: string): void {
    fieldErrors.value = { ...fieldErrors.value, [field]: message };
  }

  function handleApiError(error: unknown): void {
    if (!(error instanceof ApiError)) {
      formError.value = "Une erreur inattendue est survenue.";
      return;
    }

    if (error.code === "VALIDATION_ERROR" && Array.isArray(error.details)) {
      const issues = (error.details as unknown[]).filter(isFieldIssue);
      issues.forEach((issue) => setFieldError(issue.field, issue.message));
      if (issues.length === 0) {
        formError.value = error.message;
      }
      return;
    }

    if (error.code === "EMAIL_ALREADY_USED") {
      setFieldError("email", error.message);
      return;
    }

    if (error.code === "FFHB_ALREADY_USED") {
      setFieldError("ffhbNumber", error.message);
      return;
    }

    formError.value =
      error.status === 0
        ? "Impossible de joindre le serveur. Vérifie ta connexion et réessaie."
        : error.message;
  }

  return { fieldErrors, formError, hasFieldErrors, reset, setFieldError, handleApiError };
}
