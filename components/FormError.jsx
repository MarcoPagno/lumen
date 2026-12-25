import { Alert, AlertDescription, AlertTitle } from "src/components/ui/alert";

export default function FormError({ error }) {
  if (!error) return null;

  return (
    <Alert variant="destructive">
      <AlertTitle>{error.message}</AlertTitle>
      <AlertDescription>{error.action}</AlertDescription>
    </Alert>
  );
}
