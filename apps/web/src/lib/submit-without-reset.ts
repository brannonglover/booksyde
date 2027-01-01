import { startTransition } from "react";

/**
 * An onSubmit that runs a form's action without React's reset afterwards. The
 * reset puts selects, radios and checkboxes back to how they first rendered,
 * even controlled ones, so the next save would send the old choice.
 */
export function submitWithoutReset(action: (form: FormData) => void) {
  return (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    // The button counts too: some forms have several, each with its own value.
    const form = new FormData(e.currentTarget, e.nativeEvent.submitter);
    startTransition(() => action(form));
  };
}
