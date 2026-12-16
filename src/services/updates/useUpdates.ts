import { useEffect, useState } from "react";
import { updateService } from "./service";
import type { UpdateSnapshot } from "./types";

export function useUpdates(): UpdateSnapshot & {
  checkForUpdate: () => Promise<void>;
  downloadAndInstall: () => Promise<void>;
  cancelAvailable: () => Promise<void>;
  dismissNotice: () => Promise<void>;
} {
  const [snapshot, setSnapshot] = useState<UpdateSnapshot>(updateService.getState());

  useEffect(() => {
    void updateService.bootstrap();
    return updateService.subscribe(setSnapshot);
  }, []);

  return {
    ...snapshot,
    checkForUpdate: () => updateService.checkForUpdate(),
    downloadAndInstall: () => updateService.downloadAndInstall(),
    cancelAvailable: () => updateService.cancelAvailable(),
    dismissNotice: () => updateService.dismissNotice(),
  };
}