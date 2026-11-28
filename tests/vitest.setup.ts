import { vi } from 'vitest';

// Vitest runs in a Node environment without Next.js's react-server module condition.
// Keep production `server-only` boundaries intact while allowing unit tests to import server modules.
vi.mock('server-only', () => ({}));
