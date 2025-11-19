// fixtures/ts-express-mid/services.ts
import { router } from './controllers'; // <-- Cyclic dependency

export function getServiceA() {
  // some logic
  return { service: 'A' };
}

export function getServiceB() {
  // some logic
  return { service: 'B' };
}

// This is just to make the cycle real
if (process.env.NODE_ENV === 'test') {
  console.log(router);
}
