import type { DirectCreation } from "./lib/direct-creation";
import type { TaskScope } from "./lib/task-contract";

export interface DirectCreationStore {
  start(scope: TaskScope, requestId: string, command: string, initial: DirectCreation): Promise<{ created: boolean; state: DirectCreation }>;
  read(scope: TaskScope, requestId: string): Promise<DirectCreation | null>;
  /** Locks this one request. The business writer and the resulting state must
   * share its transaction; a lost response must never produce a second row. */
  change(scope: TaskScope, requestId: string, revision: number, work: (state: DirectCreation) => Promise<DirectCreation>): Promise<DirectCreation>;
}
