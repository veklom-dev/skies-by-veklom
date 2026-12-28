import {
  processSpatialCommand,
  SpatialFabricState,
  SpatialWorkerCommand,
} from '../engine/spatialFabricEngine';

interface WorkerInbound {
  requestId: number;
  state: SpatialFabricState;
  command: SpatialWorkerCommand;
}

self.onmessage = (event: MessageEvent<WorkerInbound>) => {
  const { requestId, state, command } = event.data;
  const result = processSpatialCommand(state, command);
  self.postMessage({ requestId, result });
};
