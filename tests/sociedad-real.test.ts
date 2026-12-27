import { vi } from 'vitest';

// Lo mismo que se le pide a la sociedad en el mapa de siempre, en el mapa real.
vi.mock('./ayuda', () => import('./ayuda-real'));
await import('./sociedad.test');
