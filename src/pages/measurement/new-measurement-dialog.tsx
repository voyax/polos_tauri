import type { Infant } from "@/types";
import { MeasurementFormDialog } from "./measurement-form-dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  infant: Infant;
  onSuccess?: () => void;
}

export function NewMeasurementDialog(props: Props) {
  return <MeasurementFormDialog {...props} />;
}
