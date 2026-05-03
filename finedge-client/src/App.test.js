import { render, screen } from '@testing-library/react';
import App from './App';
import { AuthProvider } from 'contexts/AuthContext';

test('renders application branding', () => {
  render(
    <AuthProvider>
      <App />
    </AuthProvider>
  );

  expect(
    screen.getByRole('heading', {
      name: /Welcome Back/i,
    })
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Sign In to Your Account/i })).toBeInTheDocument();
});
