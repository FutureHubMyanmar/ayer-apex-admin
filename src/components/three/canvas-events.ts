import { events } from "@react-three/fiber";

export function canvasEvents(store: Parameters<typeof events>[0]) {
  const manager = events(store);
  const connect = manager.connect;

  // A queued renderer mount can run after Fast Refresh removes its DOM target.
  manager.connect = (target) => {
    if (target?.isConnected) connect?.(target);
  };

  return manager;
}
