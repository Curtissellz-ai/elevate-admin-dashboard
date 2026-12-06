import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createMockClient } from '@/src/test/factories';

function SmokeProbe() {
  const client = createMockClient({ fullName: 'Smoke Client' });
  const [count, setCount] = useState(0);

  return (
    <div>
      <h1>{client.fullName}</h1>
      <button type="button" onClick={() => setCount((c) => c + 1)}>
        Clicks: {count}
      </button>
    </div>
  );
}

describe('Stage 1 testing infrastructure (components jsdom environment)', () => {
  it('renders React components, handles user-event, and exposes browser API mocks', async () => {
    const user = userEvent.setup();
    render(<SmokeProbe />);

    expect(
      screen.getByRole('heading', { name: 'Smoke Client' }),
    ).toBeInTheDocument();

    const button = screen.getByRole('button', { name: 'Clicks: 0' });
    await user.click(button);
    expect(
      screen.getByRole('button', { name: 'Clicks: 1' }),
    ).toBeInTheDocument();

    expect(typeof ResizeObserver).toBe('function');
    expect(window.matchMedia('(min-width: 768px)').matches).toBe(false);
  });
});
