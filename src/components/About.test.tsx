import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import About from './About';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: React.ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock('../hooks/useFocusTrap', () => ({
  useFocusTrap: vi.fn(),
}));

describe('About wears the kit', () => {
  it('is the kit\'s dialog panel with its close button on the close box', () => {
    render(<About isOpen onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'About The Matrix Arcade' })).toHaveClass('skin-panel-dialog');
    expect(screen.getByRole('button', { name: 'Close about page' })).toHaveClass('kit-dialog__close');
  });
});
