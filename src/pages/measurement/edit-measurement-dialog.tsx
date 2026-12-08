import type { Infant } from "@/types";
import { MeasurementFormDialog } from "./measurement-form-dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  measurementId: number;
  infant: Infant;
  onSuccess?: () => void;
}

export function EditMeasurementDialog(props: Props) {
  return <MeasurementFormDialog {...props} />;
}
