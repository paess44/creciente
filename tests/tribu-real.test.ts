import { vi } from 'vitest';

// La vida de la tribu, en el mapa real.
vi.mock('./ayuda', () => import('./ayuda-real'));
await import('./tribu.test');
